import { act } from '@testing-library/react';

// jsdom has no IntersectionObserver. This one records what a clip watches, so a test can report
// the clip scrolling into and out of view.
export class FakeIntersectionObserver {
  static all: FakeIntersectionObserver[] = [];
  readonly targets = new Set<Element>();

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit = {},
  ) {
    FakeIntersectionObserver.all.push(this);
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }

  takeRecords() {
    return [];
  }
}

export const SCREEN_HEIGHT = 800;

export type Report = { ratio: number; isIntersecting?: boolean; coversScreen?: number };

/** What every observer watching the clip would report as it scrolls to this point. */
export function scrollTo(video: HTMLVideoElement, { ratio, isIntersecting = ratio > 0, coversScreen = 0 }: Report) {
  const entry = {
    target: video,
    intersectionRatio: ratio,
    isIntersecting,
    rootBounds: { height: SCREEN_HEIGHT } as DOMRectReadOnly,
    intersectionRect: { height: coversScreen * SCREEN_HEIGHT } as DOMRectReadOnly,
  } as unknown as IntersectionObserverEntry;
  for (const observer of FakeIntersectionObserver.all.filter((o) => o.targets.has(video))) {
    act(() => observer.callback([entry], observer as unknown as IntersectionObserver));
  }
}

/** jsdom keeps no playback position; this one is enough to see what the clip was told. */
export function trackPosition(video: HTMLVideoElement) {
  let position = 0;
  Object.defineProperty(video, 'currentTime', {
    configurable: true,
    get: () => position,
    set: (value: number) => {
      position = value;
    },
  });
}
