// Free of dependencies so the marketing pages can state the period without bundling the worker.

/** How long a finished job's result is kept for download (an owner decision, #115). */
export const VIDEO_RESULT_TTL_HOURS = 24;
export const VIDEO_RESULT_TTL_MS = VIDEO_RESULT_TTL_HOURS * 60 * 60 * 1000;
