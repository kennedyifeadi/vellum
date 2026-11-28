import sharp from 'sharp';
import OpenGraphImage, { alt, contentType, size } from '@/app/opengraph-image';

describe('the link-preview image', () => {
  it('is declared as a 1200 by 630 PNG named Vellum', () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe('image/png');
    expect(alt).toBe('Vellum');
  });

  it('renders a PNG of that size', async () => {
    const response = await OpenGraphImage();
    const image = Buffer.from(await response.arrayBuffer());
    const { format, width, height } = await sharp(image).metadata();

    expect({ format, width, height }).toEqual({ format: 'png', width: 1200, height: 630 });
  }, 30_000);
});
