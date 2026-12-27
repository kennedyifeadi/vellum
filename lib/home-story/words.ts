import { clamp, easeInOut, easeOut, mix, progressBetween } from '@/lib/home-story/motion';
import type { SceneName } from '@/lib/home-story/scenes';

// The giant words behind the sheet, which act out each tool with it. Positions are in pixels.

/** Each scene's word, in the parts that move on their own. The opening and closing have none. */
export const STORY_WORDS = {
  merge: ['Me', 'rge'],
  split: ['Sp', 'lit'],
  compress: ['Compress'],
  image: ['Image', 'to PDF'],
  video: ['Video'],
  convert: ['DOCX', 'PDF'],
  lock: ['Lock'],
  gone: ['Gone'],
} as const satisfies Partial<Record<SceneName, readonly string[]>>;

export type WordScene = keyof typeof STORY_WORDS;

// The font's width axis, in percent: Compress starts at its widest and ends at its narrowest.
export const WIDEST = 125;
export const NARROWEST = 75;
/** The font width at which the typeface starts to narrow faster. */
export const NORMAL = 100;
const FONT_WIDTH_STEP = 5;

export interface WordView {
  width: number;
  height: number;
  narrow: boolean;
  fit: number;
}

export interface PartPose {
  /** The part's centre, or its left edge with `fromLeft`. */
  x: number;
  y: number;
  fromLeft?: boolean;
  scaleX?: number;
  scaleY?: number;
  opacity?: number;
  fontWidth?: number;
}

const COMPRESS_INSET = 0.034;

/**
 * Where each part of a scene's word is. `widths` are the parts' own widths, and `facing` is the
 * cosine of the turning sheet: 1 shows its front, -1 its back.
 */
export function wordPose(scene: WordScene, progress: number, view: WordView, widths: number[], facing = 1): PartPose[] {
  const { width, height, narrow, fit } = view;
  const middle = width / 2;
  const [first, second = 0] = widths;

  switch (scene) {
    case 'merge': {
      const apart = (1 - easeOut(progressBetween(progress, 0, 0.62))) * width * 0.7;
      const y = height * (narrow ? 0.24 : 0.76);
      return [{ x: middle - second / 2 - apart, y }, { x: middle + first / 2 + apart, y }];
    }
    case 'split': {
      const pushed = easeInOut(progressBetween(progress, 0.4, 0.86));
      const apart = pushed * (narrow ? width * 0.05 : (2.45 * fit * height) / 10);
      const y = height * (narrow ? 0.2 : 0.47);
      return [{ x: middle - second / 2 - apart, y }, { x: middle + first / 2 + apart, y }];
    }
    case 'compress': {
      const squeezed = easeInOut(progressBetween(progress, 0.06, 0.8));
      return [{ x: width * COMPRESS_INSET, y: height * (narrow ? 0.38 : 0.44), fromLeft: true, fontWidth: mix(WIDEST, NARROWEST, squeezed) }];
    }
    case 'image': {
      const drift = (progress - 0.5) * height * 0.06;
      return [
        { x: first / 2 + width * 0.03, y: height * (narrow ? 0.2 : 0.29) - drift },
        { x: width - second / 2 - width * 0.035, y: height * (narrow ? 0.7 : 0.79) + drift },
      ];
    }
    case 'video': {
      const scale = mix(1.12, 1, easeInOut(progressBetween(progress, 0.34, 0.86)));
      return [{ x: middle, y: height * (narrow ? 0.24 : 0.73), scaleX: scale, scaleY: scale }];
    }
    case 'convert': {
      const y = height * (narrow ? 0.24 : 0.33);
      return [{ x: middle, y, scaleX: clamp(facing) }, { x: middle, y, scaleX: clamp(-facing) }];
    }
    case 'lock': {
      const below = (1 - easeOut(progressBetween(progress, 0.02, 0.3))) * height;
      return [{ x: middle, y: height * (narrow ? 0.24 : 0.37) + below }];
    }
    case 'gone':
      return [{ x: middle, y: height * (narrow ? 0.24 : 0.47), opacity: 1 - progressBetween(progress, 0.45, 0.95) }];
  }
}

/** The right edge of the squeezed "Compress", which the sheet comes to rest beside. */
export const squeezedWordRight = (width: number, wordWidth: number) => width * COMPRESS_INSET + wordWidth;

/** How wide the squeezed word is, in pixels, at the three font widths it was measured at. */
export interface MeasuredWidths {
  narrowest: number;
  normal: number;
  widest: number;
}

function widthAt(fontWidth: number, { narrowest, normal, widest }: MeasuredWidths): number {
  return fontWidth < NORMAL
    ? mix(narrowest, normal, progressBetween(fontWidth, NARROWEST, NORMAL))
    : mix(normal, widest, progressBetween(fontWidth, NORMAL, WIDEST));
}

/**
 * The nearest font width to draw the word in, and the stretch that makes up the difference.
 * Each new font width redraws every letter, too slow to do at this size on every frame.
 */
export function steppedFontWidth(fontWidth: number, measured: MeasuredWidths): { fontWidth: number; scaleX: number } {
  const step = Math.round(fontWidth / FONT_WIDTH_STEP) * FONT_WIDTH_STEP;
  return { fontWidth: step, scaleX: widthAt(fontWidth, measured) / widthAt(step, measured) };
}

export const SEARCH_TERM = 'deposit';

/** The page Find looks through: each line's text before and after the search term. */
export const SEARCHED_LINES: [before: string, after: string][] = [
  ['The tenant pays a ', ' of one month’s rent before the first'],
  ['night in the flat. The ', ' is held by a third party until the'],
  ['tenant leaves. Damage is taken from the ', ' only when both have'],
  ['signed a dated photograph. The ', ' is returned within ten'],
  ['days of the last day. Any ', ' left unclaimed after a year'],
];

const MATCH_PLACES = [0.62, 0.4, 0.58, 0.42, 0.5];
const FOUND_FROM = 0.45;

export interface SearchPose {
  /** How much of the page shows, 0 to 1. */
  shown: number;
  /** How dark the text around the matches is. */
  surroundings: number;
  typed: string;
  found: number;
  lines: { x: number; y: number; highlight: number; isFound: boolean }[];
}

/** Find's page at a point of its scene. `matchCentres` is each line's match, from the line's start. */
export function searchPose(progress: number, view: WordView, matchCentres: number[], lineHeight: number): SearchPose {
  const { width, height, narrow } = view;
  const searched = progressBetween(progress, 0.36, 0.9);
  const lines = MATCH_PLACES.map((place, i) => {
    const slide = (i % 2 ? 1 : -1) * (progress - 0.7) * width * 0.42;
    const highlight = easeOut(progressBetween(searched, i * 0.17, i * 0.17 + 0.16));
    return {
      x: width * place - (matchCentres[i] ?? 0) + slide,
      y: height * (narrow ? 0.13 : 0.1) + i * lineHeight,
      highlight,
      isFound: highlight > FOUND_FROM,
    };
  });
  const letters = Math.round(progressBetween(progress, 0.1, 0.34) * SEARCH_TERM.length);
  return {
    shown: progressBetween(progress, 0.22, 0.32),
    surroundings: mix(1, 0.2, progressBetween(searched, 0, 0.4)),
    typed: SEARCH_TERM.slice(0, Math.max(1, letters)),
    found: lines.filter((line) => line.isFound).length,
    lines,
  };
}
