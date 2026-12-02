import { NextRequest } from 'next/server';
import sharp, { type Sharp } from 'sharp';

jest.mock('@/lib/db/mongoose', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/lib/auth/jwt', () => ({ getAuthUserId: jest.fn() }));

import { getAuthUserId } from '@/lib/auth/jwt';
import User from '@/models/user';
import { POST } from '../app/api/user/avatar/route';

jest.setTimeout(60_000);

const USER_ID = '6730a1b2c3d4e5f6a7b8c9d0';
const PREVIOUS_IMAGE = 'https://lh3.googleusercontent.com/a/photo';

type Format = 'png' | 'jpeg' | 'webp';

let stored: Record<string, unknown>;

beforeEach(() => {
  stored = { _id: USER_ID, email: 'ada@account.test', image: PREVIOUS_IMAGE };
  jest.mocked(getAuthUserId).mockResolvedValue(USER_ID);
  jest.spyOn(User, 'findById').mockImplementation((async () => ({
    ...stored,
    save: async function save(this: object) {
      Object.assign(stored, this);
    },
  })) as never);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

function upload(base64Image: unknown) {
  return POST(
    new NextRequest('http://localhost:3000/api/user/avatar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ base64Image }),
    }),
  );
}

const MB = 1024 * 1024;
const AVATAR_FILE_LIMIT = 3 * MB;

// A JPEG of exactly `size` bytes: `jpeg` with comment segments after its start marker.
function paddedJpeg(jpeg: Buffer, size: number): Buffer {
  const MAX_SEGMENT = 4 + 65533;
  const segments: Buffer[] = [];
  let missing = size - jpeg.length;
  while (missing > 0) {
    // A segment is at least 4 bytes, so never leave fewer than that for the last one.
    let length = Math.min(missing, MAX_SEGMENT);
    if (missing - length > 0 && missing - length < 4) length -= 4;
    const segment = Buffer.alloc(length);
    segment.writeUInt16BE(0xfffe, 0);
    segment.writeUInt16BE(length - 2, 2);
    segments.push(segment);
    missing -= length;
  }
  return Buffer.concat([jpeg.subarray(0, 2), ...segments, jpeg.subarray(2)]);
}

const dataUrl = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString('base64')}`;

function encode(image: Sharp, format: Format): Promise<Buffer> {
  return image.toFormat(format).toBuffer();
}

function photo(format: Format, width = 640, height = 480): Promise<Buffer> {
  return encode(sharp({ create: { width, height, channels: 3, background: '#000', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }), format);
}

const RED = { r: 255, g: 0, b: 0 };
const BLUE = { r: 0, g: 0, b: 255 };

// The stored pixels: red on the left half, blue on the right.
function redLeftBlueRight(width: number, height: number): Sharp {
  const half = (background: typeof RED) => ({
    input: { create: { width: width / 2, height, channels: 3 as const, background } },
  });
  return sharp({ create: { width, height, channels: 3, background: RED } }).composite([
    { ...half(BLUE), left: width / 2, top: 0 },
  ]);
}

function storedAvatar(): Buffer {
  const image = stored.image as string;
  expect(image).toMatch(/^data:image\/webp;base64,/);
  return Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
}

async function colourAt(bytes: Buffer, x: number, y: number): Promise<'red' | 'blue'> {
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  const offset = (y * info.width + x) * info.channels;
  return data[offset] > data[offset + 2] ? 'red' : 'blue';
}

describe('POST /api/user/avatar', () => {
  it.each(['png', 'jpeg', 'webp'] as const)('stores a %s as a 256×256 WebP and answers with it', async (format) => {
    const res = await upload(dataUrl(`image/${format}`, await photo(format)));

    expect(res.status).toBe(200);
    expect((await res.json()).image).toBe(stored.image);
    expect(await sharp(storedAvatar()).metadata()).toMatchObject({ format: 'webp', width: 256, height: 256 });
  });

  it('stores far less than it was sent', async () => {
    const sent = dataUrl('image/png', await photo('png', 2000, 1500));

    await upload(sent);

    expect((stored.image as string).length).toBeLessThan(64 * 1024);
    expect((stored.image as string).length).toBeLessThan(sent.length / 10);
  });

  it('crops a wide picture to fill the square rather than letterboxing it', async () => {
    const wide = await encode(sharp({ create: { width: 1024, height: 256, channels: 3, background: RED } }), 'png');

    await upload(dataUrl('image/png', wide));

    const avatar = storedAvatar();
    for (const [x, y] of [[0, 0], [255, 0], [0, 255], [255, 255]]) {
      expect(await colourAt(avatar, x, y)).toBe('red');
    }
  });

  it('turns a JPEG upright from its EXIF orientation', async () => {
    // Orientation 6 shows the stored pixels turned a quarter clockwise: red on top, blue below.
    const sideways = await redLeftBlueRight(512, 256).jpeg().withMetadata({ orientation: 6 }).toBuffer();

    await upload(dataUrl('image/jpeg', sideways));

    const avatar = storedAvatar();
    expect(await colourAt(avatar, 250, 10)).toBe('red');
    expect(await colourAt(avatar, 10, 250)).toBe('blue');
  });

  describe('the 3 MB file limit', () => {
    it('stores a JPEG of exactly 3 MB', async () => {
      const jpeg = paddedJpeg(await photo('jpeg'), AVATAR_FILE_LIMIT);
      expect(jpeg.length).toBe(AVATAR_FILE_LIMIT);

      const res = await upload(dataUrl('image/jpeg', jpeg));

      expect(res.status).toBe(200);
      expect(stored.image).not.toBe(PREVIOUS_IMAGE);
    });

    it.each(['png', 'jpeg'] as const)('refuses a %s one byte over 3 MB with a 400', async (format) => {
      const image = format === 'jpeg' ? paddedJpeg(await photo('jpeg'), AVATAR_FILE_LIMIT + 1) : Buffer.alloc(AVATAR_FILE_LIMIT + 1);

      const res = await upload(dataUrl(`image/${format}`, image));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('Image is too large (max 3 MB)');
      expect(stored.image).toBe(PREVIOUS_IMAGE);
    });
  });

  describe('refusals', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');

    it.each<[string, () => Promise<unknown>, RegExp]>([
      ['plain text', async () => 'not an image', /PNG, JPEG or WebP/],
      ['a number', async () => 42, /PNG, JPEG or WebP/],
      ['a non-image data URL', async () => dataUrl('text/plain', Buffer.from('hello')), /PNG, JPEG or WebP/],
      ['an SVG', async () => dataUrl('image/svg+xml', svg), /PNG, JPEG or WebP/],
      ['an SVG labelled as a PNG', async () => dataUrl('image/png', svg), /PNG, JPEG or WebP/],
      ['a GIF', async () => dataUrl('image/gif', await photo('png').then((png) => sharp(png).gif().toBuffer())), /PNG, JPEG or WebP/],
      ['a PNG labelled as a JPEG', async () => dataUrl('image/jpeg', await photo('png')), /does not match/],
      ['a WebP labelled as a PNG', async () => dataUrl('image/png', await photo('webp')), /does not match/],
      ['a data URL that is not base64', async () => 'data:image/png;base64,not*base64!', /PNG, JPEG or WebP/],
      ['a truncated PNG', async () => dataUrl('image/png', (await photo('png')).subarray(0, 64)), /damaged/],
      [
        'an image of more than 50 megapixels',
        async () => dataUrl('image/png', await encode(sharp({ create: { width: 8000, height: 7000, channels: 3, background: RED } }), 'png')),
        /56\.0 megapixels.*at most 50 megapixels/,
      ],
    ])('refuses %s with a 400 and keeps the previous avatar', async (_label, body, message) => {
      const res = await upload(await body());

      expect(res.status).toBe(400);
      expect((await res.json()).error).toMatch(message);
      expect(stored.image).toBe(PREVIOUS_IMAGE);
    });
  });
});
