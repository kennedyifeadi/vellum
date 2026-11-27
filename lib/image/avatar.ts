import sharp, { type Metadata } from 'sharp';
import { ClientError } from '@/lib/convert/errors';
import { formatMegapixels, MAX_IMAGE_PIXELS } from '@/lib/convert/image-limits';
import { detectImageFormat, readImageHeader } from '@/lib/image/input';
import { IMAGE_TOOL_LIMITS } from '@/lib/tool-limits';

/** The longest data URL an avatar may be sent as: about 2.25 MB of image. */
export const MAX_AVATAR_DATA_URL_LENGTH = 3 * 1024 * 1024;
export const AVATAR_SIZE = 256;

const AVATAR_FORMATS = ['png', 'jpeg', 'webp'] as const;
type AvatarFormat = (typeof AVATAR_FORMATS)[number];

const AVATAR_DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

const NOT_AN_AVATAR_MESSAGE = 'The avatar must be a PNG, JPEG or WebP image.';
const TOO_LARGE_MESSAGE = `Image is too large (max ${MAX_AVATAR_DATA_URL_LENGTH / (1024 * 1024)} MB)`;
const MISMATCHED_TYPE_MESSAGE = 'The avatar image does not match the type it was sent as.';
const DAMAGED_MESSAGE = 'The avatar image is damaged or incomplete and could not be read.';

function decodeDataUrl(submitted: unknown): { declared: AvatarFormat; bytes: Buffer } {
  if (typeof submitted !== 'string') throw new ClientError(NOT_AN_AVATAR_MESSAGE);
  if (submitted.length > MAX_AVATAR_DATA_URL_LENGTH) throw new ClientError(TOO_LARGE_MESSAGE);

  const match = AVATAR_DATA_URL.exec(submitted);
  if (!match) throw new ClientError(NOT_AN_AVATAR_MESSAGE);
  return { declared: match[1] as AvatarFormat, bytes: Buffer.from(match[2], 'base64') };
}

// Only bytes identified as one of the avatar formats reach sharp, which also opens SVG.
async function readAvatarHeader(declared: AvatarFormat, bytes: Buffer): Promise<Metadata> {
  const detected = detectImageFormat(bytes);
  if (!detected || !(AVATAR_FORMATS as readonly string[]).includes(detected)) {
    throw new ClientError(NOT_AN_AVATAR_MESSAGE);
  }
  if (detected !== declared) throw new ClientError(MISMATCHED_TYPE_MESSAGE);

  let header: Metadata;
  try {
    header = await readImageHeader(bytes);
  } catch (error) {
    throw new ClientError(DAMAGED_MESSAGE, 400, { cause: error });
  }
  if (header.format !== declared || !header.width || !header.height) {
    throw new ClientError(DAMAGED_MESSAGE);
  }
  return header;
}

function assertPixelCountWithinLimit({ width, height }: Metadata): void {
  const pixels = width * height;
  if (pixels > MAX_IMAGE_PIXELS) {
    throw new ClientError(
      `The avatar image is ${formatMegapixels(pixels)} megapixels. It can be at most ${IMAGE_TOOL_LIMITS.maxMegapixelsPerImage} megapixels.`,
    );
  }
}

/**
 * Turns an uploaded avatar, a PNG, JPEG or WebP data URL, into the one stored: upright,
 * cropped to fill a 256×256 square and encoded as a WebP data URL. Anything else is
 * refused with a `ClientError`. Resizing to this size from an image at the pixel cap
 * peaked at 77 MB above the server's own memory, so it does not take an image job slot.
 */
export async function storedAvatarDataUrl(submitted: unknown): Promise<string> {
  const { declared, bytes } = decodeDataUrl(submitted);
  assertPixelCountWithinLimit(await readAvatarHeader(declared, bytes));

  let avatar: Buffer;
  try {
    avatar = await sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
      .webp()
      .toBuffer();
  } catch (error) {
    throw new ClientError(DAMAGED_MESSAGE, 400, { cause: error });
  }
  return `data:image/webp;base64,${avatar.toString('base64')}`;
}
