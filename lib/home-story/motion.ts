export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** How far `value` has travelled from `start` to `end`, from 0 to 1. */
export const progressBetween = (value: number, start: number, end: number) => clamp((value - start) / (end - start));

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export const easeOut = (t: number) => 1 - (1 - t) ** 3;
