// Kept apart from lib/image/avatar.ts, which loads sharp, so the profile screen can read it.

export const AVATAR_FORMATS = ['png', 'jpeg', 'webp'] as const;

/** The largest image file an avatar may be. */
export const MAX_AVATAR_FILE_BYTES = 3 * 1024 * 1024;

const LONGEST_DATA_URL_PREFIX = Math.max(...AVATAR_FORMATS.map((format) => `data:image/${format};base64,`.length));

/** The longest data URL an avatar may be sent as: a file at the limit, base64-encoded. */
export const MAX_AVATAR_DATA_URL_LENGTH = LONGEST_DATA_URL_PREFIX + 4 * Math.ceil(MAX_AVATAR_FILE_BYTES / 3);

export const AVATAR_TOO_LARGE_MESSAGE = `Image is too large (max ${MAX_AVATAR_FILE_BYTES / (1024 * 1024)} MB)`;
