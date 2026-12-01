// Kept apart from lib/image/avatar.ts, which loads sharp, so the profile screen can read it.

/** The longest data URL an avatar may be sent as: about 2.25 MB of image. */
export const MAX_AVATAR_DATA_URL_LENGTH = 3 * 1024 * 1024;
export const AVATAR_TOO_LARGE_MESSAGE = `Image is too large (max ${MAX_AVATAR_DATA_URL_LENGTH / (1024 * 1024)} MB)`;
