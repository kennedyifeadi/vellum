import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import manifest from '@/app/manifest';

const ROOT = path.join(__dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file));

describe('the web manifest', () => {
  it('names the app, its start page and its colours', () => {
    expect(manifest()).toMatchObject({
      name: 'Vellum',
      short_name: 'Vellum',
      start_url: '/',
      display: 'standalone',
      theme_color: '#3858fb',
      background_color: '#ffffff',
    });
  });

  it('lists the 192 and 512 px icons, which are PNGs of those sizes', async () => {
    const icons = manifest().icons ?? [];

    expect(icons.map(({ src, sizes, type, purpose }) => ({ src, sizes, type, purpose }))).toEqual([
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ]);
    for (const icon of icons) {
      const { format, width, height } = await sharp(read(path.join('public', icon.src))).metadata();
      expect({ format, size: `${width}x${height}` }).toEqual({ format: 'png', size: icon.sizes });
    }
  });
});

describe('the app icons', () => {
  const brandBlue = /--color-brand-strong:\s*(#[0-9a-f]{6});/.exec(read('app/globals.css').toString())?.[1];

  it('are the brand blue, like the site and the browser bar', () => {
    expect(manifest().theme_color).toBe(brandBlue);
    expect(read('public/brand/favicon.svg').toString()).toContain(`fill="${brandBlue}"`);
  });

  it.each(['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'])('%s is the same blue', async (file) => {
    const { data, info } = await sharp(read(`public/brand/${file}`)).raw().toBuffer({ resolveWithObject: true });
    const besideTheMark = (Math.floor(info.height / 2) * info.width + Math.floor(info.width * 0.06)) * info.channels;
    expect(`#${data.subarray(besideTheMark, besideTheMark + 3).toString('hex')}`).toBe(brandBlue);
  });

  it('are the brand files, unchanged', () => {
    expect(read('app/icon.svg').equals(read('public/brand/favicon.svg'))).toBe(true);
    expect(read('app/apple-icon.png').equals(read('public/brand/apple-touch-icon.png'))).toBe(true);
  });

  it('include a favicon.ico holding favicon-32.png byte for byte', () => {
    const ico = read('app/favicon.ico');
    const png = read('public/brand/favicon-32.png');

    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 1]);
    expect([ico.readUInt8(6), ico.readUInt8(7)]).toEqual([32, 32]);
    const offset = ico.readUInt32LE(18);
    const length = ico.readUInt32LE(14);
    expect(ico.subarray(offset, offset + length).equals(png)).toBe(true);
    expect(ico.length).toBe(offset + length);
  });
});
