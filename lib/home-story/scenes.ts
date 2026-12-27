import { clamp } from '@/lib/home-story/motion';

/**
 * The home page's scenes in order. Each fills the screen and stays pinned while it plays, for
 * `scroll` further screens. `rest` is the point it stands still at when motion is reduced.
 */
export const HOME_SCENES = [
  { name: 'hero', scroll: 0.5, rest: 0 },
  { name: 'merge', scroll: 1.3, rest: 1 },
  { name: 'split', scroll: 1.3, rest: 1 },
  { name: 'compress', scroll: 1.1, rest: 1 },
  { name: 'image', scroll: 1.5, rest: 1 },
  { name: 'video', scroll: 1.5, rest: 1 },
  { name: 'convert', scroll: 1.5, rest: 0 },
  { name: 'find', scroll: 1.5, rest: 0.9 },
  { name: 'lock', scroll: 1.4, rest: 1 },
  { name: 'gone', scroll: 1.1, rest: 0.3 },
  { name: 'close', scroll: 0.7, rest: 1 },
] as const;

export type SceneName = (typeof HOME_SCENES)[number]['name'];

export interface StoryPosition {
  scene: SceneName;
  /** The scene scrolling in, while there is one. */
  next: SceneName | null;
  /** How far the pinned scene has played, 0 to 1. */
  progress: number;
  /** How far the next scene has scrolled in, 0 to 1. */
  handover: number;
}

/** Where the story is after `screens` screens of scrolling from its top. */
export function locate(screens: number, reducedMotion: boolean): StoryPosition {
  if (reducedMotion) {
    const { name, rest } = HOME_SCENES[clamp(Math.round(screens), 0, HOME_SCENES.length - 1)];
    return { scene: name, next: null, progress: rest, handover: 0 };
  }
  let top = 0;
  for (let i = 0; i < HOME_SCENES.length - 1; i++) {
    const { name, scroll } = HOME_SCENES[i];
    if (screens < top + scroll + 1) {
      const handover = clamp(screens - top - scroll);
      return {
        scene: name,
        next: handover > 0 ? HOME_SCENES[i + 1].name : null,
        progress: clamp((screens - top) / scroll),
        handover,
      };
    }
    top += scroll + 1;
  }
  const last = HOME_SCENES[HOME_SCENES.length - 1];
  return { scene: last.name, next: null, progress: clamp((screens - top) / last.scroll), handover: 0 };
}
