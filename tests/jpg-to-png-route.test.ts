import { NextRequest } from 'next/server';
import sharp from 'sharp';
import JSZip from 'jszip';

let mockUserId: string | null = null;
let mockPlan = 'Free';
let mockResolvedFiles: any[] = [];

jest.mock('@/lib/auth/jwt', () => ({
  getAuthUserId: jest.fn().mockImplementation(() => Promise.resolve(mockUserId)),
}));

jest.mock('@/lib/db/mongoose', () => ({
  __esModule: true,
  default: jest.fn().mockResolvedValue(true),
}));

jest.mock('@/models/user', () => ({
  __esModule: true,
  default: {
    findById: jest.fn().mockImplementation(() => Promise.resolve(mockUserId ? { plan: mockPlan } : null)),
  },
}));

const conversionCreate = jest.fn().mockResolvedValue(true);
jest.mock('@/models/conversion', () => ({
  __esModule: true,
  default: { create: (...args: any[]) => conversionCreate(...args) },
}));

const mockStored = new Map<string, Buffer>();
jest.mock('@/lib/storage', () => ({
  getStorage: () => ({
    put: async (key: string, data: Buffer) => {
      mockStored.set(key, data);
    },
    delete: async (key: string) => {
      mockStored.delete(key);
    },
  }),
  LocalDiskStorage: class {},
}));

jest.mock('@/lib/drive/resolveFiles', () => ({
  resolveFiles: jest.fn().mockImplementation(() => Promise.resolve(mockResolvedFiles)),
}));

jest.mock('@/lib/image/to-png', () => ({
  ...jest.requireActual('@/lib/image/to-png'),
  convertJpegToPng: jest.fn((...args: unknown[]) => jest.requireActual('@/lib/image/to-png').convertJpegToPng(...args)),
}));

// sharp itself, with every call recorded, so a test can tell whether an upload was
// handed to it at all.
jest.mock('sharp', () => {
  const actual = jest.requireActual('sharp');
  const recorded = Object.assign(
    jest.fn((...args: unknown[]) => actual(...args)),
    actual,
  );
  return { __esModule: true, default: recorded };
});

import { POST as handleJpgToPng } from '../app/api/convert/jpg-to-png/route';
import { convertJpegToPng } from '@/lib/image/to-png';
import {
  createPhotoJpeg,
  createSvgWithManyElements,
  flatImage,
  orientedPicture,
  pngColourType,
  rgbPixels,
  storedCorners,
  UPRIGHT_CORNERS,
} from './helpers/imageSamples';
import { createSvgThatTakesMinutesToRender } from './helpers/imageFiles';

const convertJpegToPngMock = convertJpegToPng as jest.Mock;
const sharpCalls = sharp as unknown as jest.Mock;

jest.setTimeout(60_000);

function wasGivenToSharp(upload: Buffer): boolean {
  return sharpCalls.mock.calls.some(([input]) => Buffer.isBuffer(input) && input.equals(upload));
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function createJpeg(size = 40): Promise<Buffer> {
  return sharp({ create: { width: size, height: size, channels: 3, background: { r: 10, g: 20, b: 30 } } })
    .jpeg()
    .toBuffer();
}

function fakeFile(buffer: Buffer, name = 'pic.jpg', type = 'image/jpeg') {
  return {
    name,
    type,
    size: buffer.length,
    arrayBuffer: jest
      .fn()
      .mockResolvedValue(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)),
  };
}

function jpgRequest() {
  return new NextRequest('http://localhost:3000/api/convert/jpg-to-png', {
    method: 'POST',
    body: new FormData(),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = null;
  mockPlan = 'Free';
  mockResolvedFiles = [];
  mockStored.clear();
  convertJpegToPngMock.mockImplementation((...args: unknown[]) =>
    jest.requireActual('@/lib/image/to-png').convertJpegToPng(...args)
  );
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  (console.error as jest.Mock).mockRestore?.();
});

describe('jpg-to-png route error handling', () => {
  it('converts a valid JPEG: 200, png body', async () => {
    mockResolvedFiles = [fakeFile(await createJpeg())];

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  });

  it('returns the converted PNG byte-for-byte unchanged', async () => {
    mockResolvedFiles = [fakeFile(await createJpeg())];
    const expected = Buffer.concat([PNG_SIGNATURE, Buffer.from('stub-png-payload')]);
    convertJpegToPngMock.mockResolvedValueOnce(expected);

    const res = await handleJpgToPng(jpgRequest());

    const body = Buffer.from(await res.arrayBuffer());
    expect(body.equals(expected)).toBe(true);
  });

  it('returns 400, not 500, for a 0-byte file', async () => {
    mockResolvedFiles = [fakeFile(Buffer.alloc(0))];

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/empty/i);
  });

  it('returns 400, not 500, for a non-image upload', async () => {
    mockResolvedFiles = [fakeFile(Buffer.from('this is definitely not an image'), 'notes.txt', 'text/plain')];

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Image 1 is not a supported image type. Only JPEG images are accepted.');
  });

  it('returns 400, not 500, for a corrupted image', async () => {
    mockResolvedFiles = [fakeFile(Buffer.from('\xff\xd8\xff rubbish rubbish rubbish', 'latin1'), 'broken.jpg')];

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Image 1 is damaged or incomplete and could not be read.');
  });

  it('still returns 500 for a genuine server fault', async () => {
    mockResolvedFiles = [fakeFile(await createJpeg())];
    convertJpegToPngMock.mockRejectedValueOnce(new Error('sharp: worker pool crashed'));

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('Failed to convert images to PNG');
  });

  it('does not turn a history-write failure into a 500', async () => {
    mockUserId = '507f1f77bcf86cd799439011';
    mockResolvedFiles = [fakeFile(await createJpeg())];
    conversionCreate.mockRejectedValueOnce(new Error('mongo timeout'));

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(200);
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 8)).toEqual(PNG_SIGNATURE);
    expect(conversionCreate).toHaveBeenCalledTimes(1);
  });

  it('keeps serving the zip when the batch history write fails', async () => {
    mockUserId = '507f1f77bcf86cd799439011';
    const image = await createJpeg();
    mockResolvedFiles = [fakeFile(image, 'one.jpg'), fakeFile(image, 'two.jpg')];
    conversionCreate.mockRejectedValueOnce(new Error('mongo timeout'));

    const res = await handleJpgToPng(jpgRequest());

    expect(res.status).toBe(200);
    const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
    expect(Object.keys(zip.files).sort()).toEqual(['one.png', 'two.png']);
    expect(conversionCreate).toHaveBeenCalledTimes(1);
  });

  describe('output', () => {
    it('returns a lossless true-colour PNG of a photo', async () => {
      const jpeg = await createPhotoJpeg();
      mockResolvedFiles = [fakeFile(jpeg, 'photo.jpg')];

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(200);
      const png = Buffer.from(await res.arrayBuffer());
      expect(pngColourType(png)).toBe(2);
      expect((await rgbPixels(png)).equals(await rgbPixels(jpeg))).toBe(true);
    });

    it('returns a phone photo tagged with orientation 6 upright', async () => {
      mockResolvedFiles = [fakeFile(await orientedPicture(6).jpeg({ quality: 95 }).toBuffer(), 'portrait.jpg')];

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(200);
      expect(await storedCorners(Buffer.from(await res.arrayBuffer()))).toEqual(UPRIGHT_CORNERS);
    });
  });

  describe('input', () => {
    it.each([
      ['a PNG', () => flatImage().png().toBuffer()],
      ['a WebP', () => flatImage().webp().toBuffer()],
      ['an SVG with many elements', async () => createSvgWithManyElements()],
      ['an SVG that takes minutes to render', async () => Buffer.from(createSvgThatTakesMinutesToRender(8000))],
    ])('refuses %s named .jpg without asking sharp about it', async (_label, createUpload) => {
      const upload = await createUpload();
      mockResolvedFiles = [fakeFile(upload, 'photo.jpg', 'image/jpeg')];

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('Image 1 is not a supported image type. Only JPEG images are accepted.');
      expect(wasGivenToSharp(upload)).toBe(false);
    });

    it('converts a normal JPEG straight after refusing the slow SVG', async () => {
      mockResolvedFiles = [fakeFile(Buffer.from(createSvgThatTakesMinutesToRender(8000)), 'slow.jpg')];
      expect((await handleJpgToPng(jpgRequest())).status).toBe(400);

      mockResolvedFiles = [fakeFile(await createJpeg(), 'normal.jpg')];
      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(200);
      expect(Buffer.from(await res.arrayBuffer()).subarray(0, 8)).toEqual(PNG_SIGNATURE);
    });

    it('refuses a whole batch for one bad image, naming it, before converting any', async () => {
      mockResolvedFiles = [fakeFile(await createJpeg(), 'one.jpg'), fakeFile(await flatImage().png().toBuffer(), 'two.jpg')];

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('Image 2 is not a supported image type. Only JPEG images are accepted.');
      expect(convertJpegToPngMock).not.toHaveBeenCalled();
    });
  });

  describe('history', () => {
    it('stores the single PNG so the history row can re-download it', async () => {
      mockUserId = '507f1f77bcf86cd799439011';
      mockResolvedFiles = [fakeFile(await createJpeg(), 'photo.jpg')];

      const res = await handleJpgToPng(jpgRequest());
      const body = Buffer.from(await res.arrayBuffer());

      expect(res.headers.get('Content-Disposition')).toBe(`attachment; filename="photo.png"; filename*=UTF-8''photo.png`);
      expect(conversionCreate).toHaveBeenCalledTimes(1);
      const record = conversionCreate.mock.calls[0][0];
      expect(record).toMatchObject({
        toolUsed: 'JPEG to PNG',
        fileName: 'photo.png',
        fileSize: body.length,
        status: 'Completed',
        metadata: { pages: 1, processedSize: body.length },
      });
      expect(record.diskFileName).toMatch(/\.png$/);
      expect(record.outputUrl).toBe(`/api/download/${record.diskFileName.replace(/\.png$/, '')}`);
      expect(mockStored.get(record.diskFileName)!.equals(body)).toBe(true);
    });

    it('stores the batch zip so the history row can re-download it', async () => {
      mockUserId = '507f1f77bcf86cd799439011';
      const image = await createJpeg();
      mockResolvedFiles = [fakeFile(image, 'one.jpg'), fakeFile(image, 'two.jpg')];

      const res = await handleJpgToPng(jpgRequest());
      const body = Buffer.from(await res.arrayBuffer());

      expect(res.headers.get('Content-Disposition')).toBe(`attachment; filename="images.zip"; filename*=UTF-8''images.zip`);
      expect(conversionCreate).toHaveBeenCalledTimes(1);
      const record = conversionCreate.mock.calls[0][0];
      expect(record).toMatchObject({
        toolUsed: 'JPEG to PNG (Batch)',
        fileName: 'images.zip',
        fileSize: body.length,
        status: 'Completed',
        metadata: { pages: 2, processedSize: body.length },
      });
      expect(record.diskFileName).toMatch(/\.zip$/);
      expect(record.outputUrl).toBe(`/api/download/${record.diskFileName.replace(/\.zip$/, '')}`);
      expect(mockStored.get(record.diskFileName)!.equals(body)).toBe(true);
    });

    it('stores nothing for a guest', async () => {
      mockResolvedFiles = [fakeFile(await createJpeg())];

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(200);
      expect(conversionCreate).not.toHaveBeenCalled();
      expect(mockStored.size).toBe(0);
    });
  });

  describe('zip entry names for a batch', () => {
    const hostileNames = [
      '../../evil.jpg',
      '..\\..\\evil.jpg',
      '/etc/cron.d/evil.jpg',
      'C:\\Windows\\evil.jpg',
      'evil.jpg',
      'EVIL.jpg',
      '',
      '../..',
    ];

    it('uses bare, unique basenames so extracting the archive cannot escape its folder', async () => {
      mockUserId = '507f1f77bcf86cd799439011';
      mockPlan = 'Pro';
      const image = await createJpeg();
      mockResolvedFiles = hostileNames.map((name) => fakeFile(image, name));

      const res = await handleJpgToPng(jpgRequest());

      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('application/zip');
      const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
      const entries = Object.values(zip.files);

      expect(entries).toHaveLength(hostileNames.length);
      for (const entry of entries) {
        expect(entry.dir).toBe(false);
        expect(entry.name).not.toMatch(/[\\/:]/);
        expect(entry.name).not.toMatch(/^\.+$/);
        expect(entry.name.length).toBeGreaterThan(0);
      }
      expect(new Set(entries.map((e) => e.name.toLowerCase())).size).toBe(hostileNames.length);
      expect(entries.map((e) => e.name)).toEqual(expect.arrayContaining(['evil.png', 'evil (1).png', 'evil (2).png', 'image-7.png', 'image-8.png']));
    });

    it('leaves ordinary distinct names untouched', async () => {
      mockUserId = '507f1f77bcf86cd799439011';
      mockPlan = 'Pro';
      const image = await createJpeg();
      mockResolvedFiles = [fakeFile(image, 'one.jpg'), fakeFile(image, 'two.jpg')];

      const res = await handleJpgToPng(jpgRequest());

      const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
      expect(Object.keys(zip.files).sort()).toEqual(['one.png', 'two.png']);
    });
  });
});
