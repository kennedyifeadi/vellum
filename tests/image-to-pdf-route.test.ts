import path from 'path';
import { NextRequest } from 'next/server';
import sharp from 'sharp';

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

jest.mock('@/lib/drive/resolveFiles', () => ({
  resolveFiles: jest.fn().mockImplementation(() => Promise.resolve(mockResolvedFiles)),
}));

const saveConversionRecord = jest.fn().mockResolvedValue(true);
jest.mock('@/lib/conversions', () => ({
  saveConversionRecord: (...args: any[]) => saveConversionRecord(...args),
}));

jest.mock('@/lib/image/to-pdf', () => ({
  convertImagesToPdf: jest.fn((opts: any) =>
    jest.requireActual('@/lib/image/to-pdf').convertImagesToPdf(opts)
  ),
}));

import { POST as handleImageToPdf } from '../app/api/convert/image-to-pdf/route';
import { convertImagesToPdf } from '@/lib/image/to-pdf';
import { CONVERSION_LIMITS } from '@/lib/convert/image-to-pdf-limits';
import { fileNameFromDisposition } from '@/lib/http/content-disposition';

const convertImagesToPdfMock = convertImagesToPdf as jest.Mock;

// Every conversion starts a worker thread and loads pdf-lib in it, which alone can take
// seconds while other suites compete for the CPU, so these conversions run under
// deadlines no machine should reach, not the production ones.
const GENEROUS_DEADLINES_MS = { guest: 30_000, Basic: 30_000, Pro: 30_000, Enterprise: 30_000 };
jest.setTimeout(60_000);

let deadlines: { restore(): void };

async function createPng(size = 40): Promise<Buffer> {
  return sharp({ create: { width: size, height: size, channels: 3, background: { r: 10, g: 20, b: 30 } } })
    .png()
    .toBuffer();
}

function fakeFile(buffer: Buffer, name = 'pic.png', type = 'image/png') {
  return {
    name,
    type,
    size: buffer.length,
    arrayBuffer: jest
      .fn()
      .mockResolvedValue(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)),
  };
}

function imageRequest() {
  return new NextRequest('http://localhost:3000/api/convert/image-to-pdf', {
    method: 'POST',
    body: new FormData(),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = null;
  mockPlan = 'Free';
  mockResolvedFiles = [];
  convertImagesToPdfMock.mockImplementation((opts: any) =>
    jest.requireActual('@/lib/image/to-pdf').convertImagesToPdf(opts)
  );
  jest.spyOn(console, 'error').mockImplementation(() => {});
  deadlines = jest.replaceProperty(CONVERSION_LIMITS, 'deadlineMs', GENEROUS_DEADLINES_MS);
});

afterEach(() => {
  deadlines.restore();
  (console.error as jest.Mock).mockRestore?.();
});

describe('image-to-pdf route error handling', () => {
  it('converts a valid PNG unchanged: 200, pdf body', async () => {
    mockResolvedFiles = [fakeFile(await createPng())];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/pdf');
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('returns 400, not 500, for a 0-byte file', async () => {
    mockResolvedFiles = [fakeFile(Buffer.alloc(0))];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/image 1 is empty/i);
  });

  it('returns 400, not 500, for a corrupted image', async () => {
    mockResolvedFiles = [fakeFile(Buffer.from('\x89PNG\r\n\x1a\n rubbish rubbish rubbish', 'latin1'), 'broken.png')];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/image 1 is damaged or incomplete and could not be read/i);
  });

  it('returns 400 with the actionable message for an unsupported format (SVG)', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"/>');
    mockResolvedFiles = [fakeFile(svg, 'img.png', 'image/png')];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(
      'Image 1 is not a supported image type. Only JPEG, PNG, WebP, GIF, TIFF, AVIF and BMP images are accepted.'
    );
  });

  it('converts a WebP, as the documents page offers', async () => {
    const webp = await sharp({ create: { width: 30, height: 30, channels: 3, background: { r: 1, g: 2, b: 3 } } })
      .webp()
      .toBuffer();
    mockResolvedFiles = [fakeFile(webp, 'img.webp', 'image/webp')];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(200);
  });

  it('still returns 500 for a genuine server fault', async () => {
    mockResolvedFiles = [fakeFile(await createPng())];
    convertImagesToPdfMock.mockRejectedValueOnce(new Error('pdf-lib internal invariant'));

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('Failed to convert images to PDF.');
  });

  it('does not turn a saveConversionRecord failure into a 500', async () => {
    mockUserId = '507f1f77bcf86cd799439011';
    mockResolvedFiles = [fakeFile(await createPng())];
    saveConversionRecord.mockRejectedValueOnce(new Error('mongo timeout'));

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(200);
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(saveConversionRecord).toHaveBeenCalledTimes(1);
  });
});

describe('image-to-pdf history name', () => {
  beforeEach(() => {
    mockUserId = '507f1f77bcf86cd799439011';
  });

  it.each([
    ['photo.jpg', 'photo.pdf'],
    ['my.photo.2026.jpg', 'my.photo.2026.pdf'],
    ['.hidden.png', '.hidden.pdf'],
    ['scan', 'scan.pdf'],
    ['.png', 'converted_images.pdf'],
    ['C:\\Users\\me\\Pictures\\holiday.png', 'holiday.pdf'],
  ])('records an upload named %s as %s', async (uploadName, recordedName) => {
    mockResolvedFiles = [fakeFile(await createPng(), uploadName), fakeFile(await createPng(), 'second.png')];

    const res = await handleImageToPdf(imageRequest());

    expect(res.status).toBe(200);
    expect(saveConversionRecord).toHaveBeenCalledTimes(1);
    expect(saveConversionRecord.mock.calls[0][2]).toBe(recordedName);
    expect(fileNameFromDisposition(res.headers.get('Content-Disposition'))).toBe(recordedName);
    // A name that is only an extension would be refused when the row is stored.
    expect(path.extname(recordedName)).toBe('.pdf');
  });
});
