import type { SceneName, StoryPosition } from '@/lib/home-story/scenes';
import { clamp, easeInOut, easeOut, mix, progressBetween } from '@/lib/home-story/motion';

// Where everything on the home page's 3D stage is at each point of the scroll. Lengths are in
// stage units: the screen is always 10 tall, and as wide as its shape makes it.

const { PI, abs, max, min, sin } = Math;

export const STAGE_HEIGHT = 10;
/** A sheet's height for a width of 1, as on A4. */
export const PAPER_ASPECT = 1.414;
const PHOTO_ASPECT = 2 / 3;
const FILM_ASPECT = 9 / 16;
// Narrower than this, the scenes stack: the word above, the sheet below it.
const NARROW_BELOW = 8.2;
const UNROLLED = 2;

export interface StoryView {
  width: number;
  narrow: boolean;
  /** Shrinks the sheets on screens narrower than the scenes were drawn for. */
  fit: number;
  /** The word "Compress" once squeezed: its right edge from the middle of the screen, and its height. */
  squeezedWord: { right: number; height: number };
}

export function storyView(width: number, height: number, squeezedWord = { right: 0, height: 1 }): StoryView {
  const stageWidth = (STAGE_HEIGHT * width) / height;
  const narrow = stageWidth < NARROW_BELOW;
  const fit = narrow ? clamp(stageWidth / 7.4, 0.66, 0.9) : clamp(stageWidth / 16, 0.7, 1);
  return { width: stageWidth, narrow, fit, squeezedWord };
}

export type Picture =
  | 'lease'
  | 'docx'
  | 'cipher'
  | 'page2'
  | 'page3'
  | 'page4'
  | 'page5'
  | 'blank'
  | 'photo1'
  | 'photo2'
  | 'photo3'
  | 'film';

export interface SheetPose {
  x: number;
  y: number;
  z: number;
  scale: number;
  turnX: number;
  turnY: number;
  turnZ: number;
  aspect: number;
  /** The top and bottom thirds folding in, 0 to 1. */
  foldTop: number;
  foldBottom: number;
  /** The sheet curls round a cylinder past `rollAt`, in the direction `rollAngle`. */
  rollAt: number;
  rollRadius: number;
  rollAngle: number;
  ripple: number;
  opacity: number;
  shadow: number;
  front: Picture;
  /** Wipes over `front` as `wipe` goes from 0 to 1. */
  nextFront: Picture;
  wipe: number;
  /** 1 when the sheet's back carries the PDF, for turning it over. */
  printedBack: number;
}

export interface StagePose {
  main: SheetPose;
  pages: SheetPose[];
  photos: SheetPose[];
  /** The blue sheet that turns to face the reader and becomes Lock's ground. */
  ground: SheetPose;
  pixels: { scatter: number; gather: number; shown: number };
  mark: { x: number; y: number; size: number; opacity: number };
  seal: { scale: number };
}

const PAGES: Picture[] = ['page2', 'page3', 'page4', 'page5'];
const PHOTOS: Picture[] = ['photo1', 'photo2', 'photo3'];
const PARKED_ABOVE = 14;
const PARKED_BELOW = -14;

function sheet(pose: Partial<SheetPose> = {}): SheetPose {
  const front = pose.front ?? 'lease';
  return {
    x: 0, y: 0, z: 0, scale: 3.6, turnX: 0, turnY: 0, turnZ: 0, aspect: PAPER_ASPECT,
    foldTop: 0, foldBottom: 0, rollAt: UNROLLED, rollRadius: 0.12, rollAngle: PI / 2,
    ripple: 0.012, opacity: 1, shadow: 1, front, nextFront: front, wipe: 0, printedBack: 0,
    ...pose,
  };
}

function emptyStage(view: StoryView): StagePose {
  return {
    main: sheet(),
    pages: PAGES.map((front, i) => sheet({ front, y: PARKED_BELOW, z: -0.1 * (i + 1) })),
    photos: PHOTOS.map((front) => sheet({ front, y: PARKED_ABOVE, aspect: PHOTO_ASPECT })),
    ground: sheet({ front: 'blank', opacity: 0, ripple: 0, shadow: 0, aspect: 1, z: 2, turnY: -PI / 2 }),
    pixels: { scatter: 0, gather: 0, shown: 0 },
    mark: { ...markPlace(view), opacity: 0 },
    seal: { scale: 0 },
  };
}

function markPlace({ narrow, width }: StoryView) {
  return narrow
    ? { x: 0, y: 1.3, size: min(width * 0.95, 5.8) }
    : { x: width * 0.2, y: min(0.35, width * 0.02), size: min(8.6, width * 0.53) };
}

// Each page of the stack lies a little off square, as paper does.
const STACK = [
  { x: 0.11, y: -0.09, turnZ: 0.035 },
  { x: -0.13, y: 0.06, turnZ: -0.045 },
  { x: 0.07, y: 0.12, turnZ: 0.02 },
  { x: -0.06, y: -0.12, turnZ: -0.02 },
];
const TIDY_STACK = 0.12;

function stackPlace(i: number, looseness: number, fit: number) {
  const { x, y, turnZ } = STACK[i];
  return { x: x * looseness * fit, y: y * looseness * fit, z: -0.09 * (i + 1), turnZ: turnZ * looseness };
}

const stackScale = ({ narrow, fit }: StoryView) => (narrow ? 3.75 : 3.5) * fit;
const stackY = ({ narrow }: StoryView) => (narrow ? -0.9 : 1.1);

type Scene = (progress: number, view: StoryView) => StagePose;

const hero: Scene = (p, view) => ({
  ...emptyStage(view),
  main: view.narrow
    ? sheet({ x: view.width * 0.14, y: 2 + p * 0.6, scale: 3, turnX: -0.42, turnY: -0.42, turnZ: 0.2, rollAt: 0.28, rollRadius: 0.11, rollAngle: -PI / 2 + 0.55, ripple: 0.03 })
    : sheet({ x: view.width * 0.2, y: 1.12 + p * 0.8, scale: min(4.75, view.width * 0.3), turnX: -0.5, turnY: -0.4, turnZ: 0.24 - p * 0.06, rollAt: 0.3 + p * 0.1, rollRadius: 0.115, rollAngle: -PI / 2 + 0.6, ripple: 0.03 }),
});

const merge: Scene = (p, view) => {
  const { width } = view;
  const scale = stackScale(view);
  const y = stackY(view);
  const main = sheet({ y, scale, turnX: -0.18 * (1 - p), turnY: 0.12 * (1 - p), turnZ: -0.03 * (1 - p) });
  const looseness = mix(1.5, TIDY_STACK, easeInOut(progressBetween(p, 0.72, 0.92)));
  const arrivals = [
    { x: -width * 0.85, y: 2.5, spin: -1 },
    { x: width * 0.85, y: 1, spin: 0.9 },
    { x: -width * 0.5, y: -9, spin: 0.7 },
    { x: width * 0.45, y: 9, spin: -0.8 },
  ];
  const pages = arrivals.map((from, i) => {
    const landed = easeOut(progressBetween(p, 0.02 + i * 0.11, 0.4 + i * 0.11));
    const place = stackPlace(i, looseness, view.fit);
    return sheet({
      front: PAGES[i],
      scale,
      x: mix(from.x, place.x, landed),
      y: mix(from.y, y + place.y, landed),
      z: mix(1.5 + i * 0.3, place.z, landed),
      turnX: main.turnX * landed,
      turnY: mix(from.spin * 0.8, main.turnY, landed),
      turnZ: mix(from.spin, place.turnZ, landed),
      rollAt: mix(0.1, UNROLLED, landed),
      rollRadius: 0.25,
      ripple: mix(0.05, 0.008, landed),
    });
  });
  return { ...emptyStage(view), main, pages };
};

const split: Scene = (p, view) => {
  const { narrow, width, fit } = view;
  const scale = stackScale(view);
  const y = mix(stackY(view), narrow ? -0.9 : -0.3, easeInOut(progressBetween(p, 0, 0.3)));
  const fan = easeInOut(progressBetween(p, 0.04, 0.46));
  const lift = easeInOut(progressBetween(p, 0.48, 0.86));
  const step = min(width * 0.185, 3.2);
  const fannedScale = mix(scale, min(scale, step * 0.93), fan);
  const main = sheet({
    y: mix(y, narrow ? -0.9 : 0, lift),
    z: lift * 1.2,
    scale: mix(fannedScale, scale * (narrow ? 0.96 : 1.2), lift),
    turnY: -0.16 * sin(lift * PI),
  });
  const pages = [-2, -1, 1, 2].map((place, i) => {
    const stacked = stackPlace(i, TIDY_STACK, fit);
    const fallen = progressBetween(p, 0.5 + abs(place) * 0.06, 0.84 + abs(place) * 0.06) ** 2;
    return sheet({
      front: PAGES[i],
      scale: fannedScale,
      x: mix(stacked.x, place * step, fan),
      y: mix(y + stacked.y, y - place * place * 0.12, fan) - fallen * 11,
      z: stacked.z,
      turnY: fan * place * 0.06,
      turnZ: mix(stacked.turnZ, -place * 0.035, fan) - fallen * place * 0.16,
      ripple: mix(0.008, 0.02, fan),
    });
  });
  return { ...emptyStage(view), main, pages };
};

/** Where the shrunk sheet ends: beside the squeezed word, or under it where there is no room. */
function shrunkSheet({ narrow, squeezedWord: { right, height } }: StoryView) {
  if (!narrow) {
    const scale = height * 0.384;
    return { scale, x: right + scale * 0.72, y: 0.6 - height * 0.02 };
  }
  const scale = height * 1.25;
  return { scale, x: right - scale / 2, y: 0.95 - height / 2 - (scale * PAPER_ASPECT) / 2 };
}

const compress: Scene = (p, view) => {
  const { narrow, width } = view;
  const shrunk = easeInOut(progressBetween(p, 0.06, 0.8));
  const end = shrunkSheet(view);
  const stage = emptyStage(view);
  if (p > 0.5) {
    const justOffScreen = [9.5, -8.5, 9];
    stage.photos = image(0, view).photos.map((photo, i) => ({ ...photo, y: photo.y + justOffScreen[i] }));
  }
  return {
    ...stage,
    main: sheet({
      x: mix(narrow ? 0 : width * 0.2, end.x, shrunk),
      y: mix(narrow ? 0.4 : -0.2, end.y, shrunk),
      scale: mix(narrow ? 3.4 : 5.3, end.scale, shrunk),
      turnY: mix(-0.22, 0, shrunk),
      turnZ: mix(0.07, 0, shrunk),
      ripple: 0.015 * (1 - shrunk),
      shadow: 1 - shrunk * 0.5,
    }),
  };
};

const image: Scene = (p, view) => {
  const { narrow, width } = view;
  const y = narrow ? -0.6 : 0;
  const gathered = easeInOut(progressBetween(p, 0.76, 0.97));
  const gap = min(width * 0.235, 3.9);
  const pageScale = min(3.35, gap * 0.9);
  const pile = narrow ? { x: 0, y: 0.75 } : { x: width * 0.3, y: 1.5 };
  const pages = [0, 1, 2].map((i) => {
    const risen = easeOut(progressBetween(p, 0.12 + i * 0.06, 0.5 + i * 0.06));
    return {
      x: (i - 1) * mix(gap, 0.13, gathered) + pile.x * gathered,
      y: mix(mix(-11, y, risen), pile.y, gathered) - (i - 1) * 0.1 * gathered,
      z: [-0.3, 0, -0.6][i],
      turnZ: mix(0, [-0.05, 0, 0.06][i], gathered),
      scale: mix(pageScale, narrow ? 2.55 : 3.15, gathered),
    };
  });
  const loose = narrow
    ? [
        { x: -width * 0.2, y: 2.9, z: 0.6, scale: 3.1, turnZ: -0.16 },
        { x: width * 0.16, y: 0.6, z: 1, scale: 3.3, turnZ: 0.1 },
        { x: -width * 0.12, y: -1.5, z: 1.4, scale: 2.8, turnZ: 0.07 },
      ]
    : [
        { x: -width * 0.27, y: 1.1, z: 0.4, scale: 5.6, turnZ: -0.13 },
        { x: width * 0.05, y: -1.5, z: 1.2, scale: 5.2, turnZ: 0.07 },
        { x: width * 0.32, y: 1.5, z: 0.8, scale: 5.9, turnZ: 0.11 },
      ];
  const photos = loose.map((from, i) => {
    const landed = easeInOut(progressBetween(p, 0.22 + i * 0.07, 0.56 + i * 0.07));
    const drift = (p - 0.2) * [1.5, 2.6, 2][i] * (1 - landed);
    const page = pages[i];
    return sheet({
      front: PHOTOS[i],
      aspect: PHOTO_ASPECT,
      x: mix(from.x, page.x, landed),
      y: mix(from.y + drift, page.y, landed),
      z: mix(from.z, page.z + 0.02, landed),
      scale: mix(from.scale, page.scale * 0.84, landed),
      turnX: -0.12 * (1 - landed),
      turnY: [0.16, -0.1, -0.2][i] * (1 - landed),
      turnZ: mix(from.turnZ, page.turnZ, landed),
      ripple: 0.02 * (1 - landed),
      shadow: 1 - landed,
    });
  });
  const stage = emptyStage(view);
  const blankPage = (i: number) => sheet({ ...pages[i], front: 'blank', ripple: 0 });
  return { ...stage, main: blankPage(1), pages: [blankPage(0), blankPage(2), ...stage.pages.slice(2)], photos };
};

const video: Scene = (p, view) => {
  const { narrow, width } = view;
  const stage = emptyStage(view);
  const shrunk = easeInOut(progressBetween(p, 0.34, 0.86));
  const fullScreen = max(width, STAGE_HEIGHT / FILM_ASPECT) * 1.02;
  if (p < 0.02) {
    // The last scene's pages and photos end behind the film while it covers the screen.
    const behind = { z: -0.6, scale: 3 };
    stage.pages = stage.pages.map((page, i) => (i < 2 ? sheet({ front: 'blank', ...behind }) : page));
    stage.photos = PHOTOS.map((front) => sheet({ front, aspect: PHOTO_ASPECT, ...behind, z: -0.4 }));
  }
  return {
    ...stage,
    main: sheet({
      front: 'film',
      aspect: FILM_ASPECT,
      scale: mix(fullScreen, min(width * (narrow ? 0.84 : 0.5), 7), shrunk),
      y: mix(0, narrow ? -0.2 : 1.65, shrunk),
      turnY: -0.2 * sin(shrunk * PI),
      turnZ: mix(0, -0.035, shrunk),
      ripple: 0,
    }),
  };
};

const convert: Scene = (p, view) => {
  const turns = easeInOut(progressBetween(p, 0.1, 0.45)) + easeInOut(progressBetween(p, 0.56, 0.9));
  return {
    ...emptyStage(view),
    main: sheet({
      front: 'docx',
      y: view.narrow ? -0.6 : -1.75,
      z: sin((turns % 1) * PI) * 0.6,
      scale: view.narrow ? 2.9 : 3.65,
      turnX: 0.06,
      turnY: turns * PI,
      ripple: 0.01,
      printedBack: 1,
    }),
  };
};

const groundScale = ({ width }: StoryView) => max(width, STAGE_HEIGHT) * 1.35;

const find: Scene = (p, view) => {
  const { narrow, width } = view;
  const dive = easeInOut(progressBetween(p, 0, 0.3));
  const stage = emptyStage(view);
  return {
    ...stage,
    main: sheet({
      nextFront: 'blank',
      wipe: progressBetween(p, 0.08, 0.3),
      x: mix(0, width * 0.1, dive),
      y: mix(narrow ? -0.6 : -1.75, -4, dive),
      scale: mix(narrow ? 2.9 : 3.65, max(width, STAGE_HEIGHT) * 1.75, dive),
      turnY: 2 * PI,
      ripple: 0.008 * (1 - dive),
      shadow: 1 - dive,
      opacity: 1 - progressBetween(p, 0.22, 0.32),
    }),
    ground: { ...stage.ground, scale: groundScale(view), opacity: p > 0.9 ? 1 : 0 },
  };
};

/** Lock's blue ground is drawn on the page from here on, so the turning sheet can go. */
export const LOCK_GROUND_FROM = 0.001;

const lock: Scene = (p, view) => {
  const { narrow, width } = view;
  const stage = emptyStage(view);
  const landed = easeOut(progressBetween(p, 0.06, 0.34));
  const foldTop = easeInOut(progressBetween(p, 0.52, 0.7));
  const foldBottom = easeInOut(progressBetween(p, 0.62, 0.82));
  const arrived = p > LOCK_GROUND_FROM;
  return {
    ...stage,
    main: sheet({
      nextFront: 'cipher',
      wipe: progressBetween(p, 0.26, 0.54),
      x: narrow ? 0 : width * 0.02,
      y: mix(-11, narrow ? 0.2 : 0.1, landed) - foldBottom * (narrow ? 0.4 : 1.7),
      scale: narrow ? 3.1 : 4.3,
      turnX: mix(-0.6, -0.16, landed),
      turnY: mix(0.5, -0.14, landed),
      turnZ: mix(0.3, 0.045, landed),
      foldTop,
      foldBottom,
      ripple: 0.012 * (1 - foldTop),
      shadow: 0,
      opacity: arrived ? 1 : 0,
    }),
    ground: { ...stage.ground, scale: groundScale(view), turnY: 0, opacity: arrived ? 0 : 1 },
    seal: { scale: easeOut(progressBetween(p, 0.84, 0.97)) },
  };
};

const gone: Scene = (p, view) => ({
  ...emptyStage(view),
  main: sheet({ scale: view.narrow ? 3.1 : 4.7, x: view.narrow ? 0 : view.width * 0.02, y: 0.1, turnX: -0.1, turnY: -0.2, turnZ: 0.04, ripple: 0 }),
  pixels: { scatter: progressBetween(p, 0.08, 1), gather: 0, shown: p > 0.08 ? 1 : 0 },
});

const close: Scene = (p, view) => {
  const stage = gone(1, view);
  return {
    ...stage,
    main: { ...stage.main, opacity: 0 },
    pixels: { scatter: 1, gather: progressBetween(p, 0, 0.72), shown: p > 0.86 ? 0 : 1 },
    mark: { ...markPlace(view), opacity: progressBetween(p, 0.74, 0.84) },
  };
};

const SCENES: Record<SceneName, Scene> = { hero, merge, split, compress, image, video, convert, find, lock, gone, close };

function mixNumbers<T extends object>(from: T, to: T, share: number): T {
  const mixed = { ...from };
  for (const key of Object.keys(from) as (keyof T)[]) {
    const a = from[key];
    const b = to[key];
    if (typeof a === 'number' && typeof b === 'number') mixed[key] = mix(a, b, share) as T[keyof T];
  }
  return mixed;
}

/** What a sheet shows once its wipe is done, or before it starts. */
export const shownPicture = ({ front, nextFront, wipe }: SheetPose) => (wipe > 0.5 ? nextFront : front);

function mixSheets(from: SheetPose, to: SheetPose, share: number): SheetPose {
  const front = shownPicture(from);
  const nextFront = shownPicture(to);
  return {
    ...mixNumbers(from, to, share),
    front,
    nextFront,
    wipe: front === nextFront ? 0 : clamp(share * 2.2),
    printedBack: share < 0.5 ? from.printedBack : to.printedBack,
  };
}

export function mixStages(from: StagePose, to: StagePose, share: number): StagePose {
  return {
    main: mixSheets(from.main, to.main, share),
    pages: from.pages.map((page, i) => mixSheets(page, to.pages[i], share)),
    photos: from.photos.map((photo, i) => mixSheets(photo, to.photos[i], share)),
    ground: mixSheets(from.ground, to.ground, share),
    pixels: { ...mixNumbers(from.pixels, to.pixels, share), shown: max(from.pixels.shown, to.pixels.shown) },
    mark: mixNumbers(from.mark, to.mark, share),
    // The padlock leaves at once, so it is not seen riding the unfolding sheet.
    seal: mixNumbers(from.seal, to.seal, clamp(share * 5)),
  };
}

function handoverShare({ scene, next, handover }: StoryPosition): number {
  if (next === 'lock') return easeInOut(clamp(handover * 1.25));
  return scene === 'hero' ? easeInOut(handover) ** 2 : easeInOut(handover);
}

export function stagePose(position: StoryPosition, view: StoryView): StagePose {
  const pose = SCENES[position.scene](position.progress, view);
  if (!position.next) return pose;
  return mixStages(pose, SCENES[position.next](0, view), handoverShare(position));
}

/** The hero's sheet unrolling once as the page opens; `share` goes from 0 to 1. */
export function unrollHero(pose: StagePose, share: number): StagePose {
  const opened = easeOut(share);
  const { main } = pose;
  return {
    ...pose,
    main: {
      ...main,
      rollAt: mix(-0.62, main.rollAt, opened),
      rollRadius: mix(0.075, main.rollRadius, opened),
      y: main.y + (1 - opened) * 2.4,
      turnZ: main.turnZ + (1 - opened) * 0.5,
    },
  };
}
