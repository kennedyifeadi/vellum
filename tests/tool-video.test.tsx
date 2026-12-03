/** @jest-environment jsdom */
import React from 'react';
import { act, cleanup, render } from '@testing-library/react';
import ToolVideo from '@/components/marketing/ToolVideo';

jest.setTimeout(30_000);

type Report = { ratio: number; isIntersecting?: boolean; coversScreen?: number };

class FakeIntersectionObserver {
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

const SCREEN_HEIGHT = 800;

/** What every observer watching the clip would report as it scrolls to this point. */
function scrollTo(video: HTMLVideoElement, { ratio, isIntersecting = ratio > 0, coversScreen = 0 }: Report) {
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

let reducedMotion: boolean;
let play: jest.SpyInstance;
let pause: jest.SpyInstance;
let load: jest.SpyInstance;

function renderClip() {
  render(<ToolVideo toolId="merge-pdf" />);
  const video = document.querySelector('video')!;
  // jsdom keeps no playback position; this one is enough to see what the clip was told.
  let position = 0;
  Object.defineProperty(video, 'currentTime', {
    configurable: true,
    get: () => position,
    set: (value: number) => {
      position = value;
    },
  });
  return video;
}

beforeEach(() => {
  FakeIntersectionObserver.all = [];
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  reducedMotion = false;
  window.matchMedia = jest.fn((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
  play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  pause = jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  load = jest.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

describe('a tool clip', () => {
  it('is a silent, decorative clip with its last frame as the poster, and loads nothing at first', () => {
    const video = renderClip();

    expect(video.getAttribute('aria-hidden')).toBe('true');
    expect(video.getAttribute('poster')).toBe('/solutions/merge-pdf.jpg');
    expect(video.getAttribute('src')).toBe('/solutions/merge-pdf.mp4');
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(false);
    expect(video.controls).toBe(false);
    expect(video.preload).toBe('none');
    expect(load).not.toHaveBeenCalled();
  });

  it('starts loading before it reaches the screen', () => {
    const video = renderClip();
    const preloader = FakeIntersectionObserver.all.find((o) => o.options.rootMargin);
    expect(preloader?.options.rootMargin).toMatch(/^[1-9]\d*px 0px$/);

    scrollTo(video, { ratio: 0, isIntersecting: true });

    expect(video.preload).toBe('auto');
    expect(load).toHaveBeenCalledTimes(1);
    expect(play).not.toHaveBeenCalled();
  });

  it('does not play while less than half of it is on screen', () => {
    const video = renderClip();

    scrollTo(video, { ratio: 0.3 });

    expect(play).not.toHaveBeenCalled();
  });

  it('plays from the start once half of it is on screen', () => {
    const video = renderClip();
    video.currentTime = 4;

    scrollTo(video, { ratio: 0.5 });

    expect(play).toHaveBeenCalledTimes(1);
    expect(video.currentTime).toBe(0);
  });

  it('plays when it fills half the screen, even if it is too tall for half of it to show', () => {
    const video = renderClip();

    scrollTo(video, { ratio: 0.3, coversScreen: 0.6 });

    expect(play).toHaveBeenCalledTimes(1);
  });

  it('plays once: scrolling back and forth while it is on screen neither pauses nor restarts it', () => {
    const video = renderClip();
    scrollTo(video, { ratio: 0.6 });
    video.currentTime = 3;

    scrollTo(video, { ratio: 0.2 });
    scrollTo(video, { ratio: 0.9 });

    expect(pause).not.toHaveBeenCalled();
    expect(play).toHaveBeenCalledTimes(1);
    expect(video.currentTime).toBe(3);
    expect(video.loop).toBe(false);
  });

  it('pauses and rewinds only once it is entirely off screen, and plays again when it returns', () => {
    const video = renderClip();
    scrollTo(video, { ratio: 0.6 });
    video.currentTime = 6;

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(pause).toHaveBeenCalledTimes(1);
    expect(video.currentTime).toBe(0);

    scrollTo(video, { ratio: 0.5 });
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('does not pause a clip that never played', () => {
    const video = renderClip();
    scrollTo(video, { ratio: 0.2 });

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(pause).not.toHaveBeenCalled();
  });

  describe('with reduced motion', () => {
    beforeEach(() => {
      reducedMotion = true;
    });

    it('never plays or loads, and keeps the poster', () => {
      const video = renderClip();

      scrollTo(video, { ratio: 1 });

      expect(FakeIntersectionObserver.all).toHaveLength(0);
      expect(play).not.toHaveBeenCalled();
      expect(load).not.toHaveBeenCalled();
      expect(video.preload).toBe('none');
      expect(video.getAttribute('poster')).toBe('/solutions/merge-pdf.jpg');
    });
  });
});
