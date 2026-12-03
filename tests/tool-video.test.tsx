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

/** Turns or resizes the screen across the 900px breakpoint. */
function setNarrow(value: boolean) {
  narrow = value;
  act(() => widthListeners.forEach((listener) => listener()));
}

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

const PHONE_QUERY = '(max-width: 899.98px)';

let reducedMotion: boolean;
let narrow: boolean;
let widthListeners: Set<() => void>;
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
  narrow = false;
  widthListeners = new Set();
  window.matchMedia = jest.fn((query: string) => ({
    matches: (query === '(prefers-reduced-motion: reduce)' && reducedMotion) || (query === PHONE_QUERY && narrow),
    media: query,
    addEventListener: (_type: string, listener: () => void) => {
      if (query === PHONE_QUERY) widthListeners.add(listener);
    },
    removeEventListener: (_type: string, listener: () => void) => {
      widthListeners.delete(listener);
    },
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

  it('plays from the start, at normal speed, once half of it is on screen', () => {
    const video = renderClip();
    video.currentTime = 4;

    scrollTo(video, { ratio: 0.5 });

    expect(play).toHaveBeenCalledTimes(1);
    expect(video.currentTime).toBe(0);
    expect(video.playbackRate).toBe(1);
    expect(video.defaultPlaybackRate).toBe(1);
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

  it('watches for every share it can start at', () => {
    renderClip();
    const player = FakeIntersectionObserver.all.find((o) => !o.options.rootMargin);

    expect(player?.options.threshold).toEqual(expect.arrayContaining([0, 0.1, 0.5]));
  });

  describe('on a phone (narrower than 900px)', () => {
    beforeEach(() => {
      narrow = true;
    });

    it('does not play while less than a tenth of it is on screen', () => {
      const video = renderClip();

      scrollTo(video, { ratio: 0.05 });

      expect(play).not.toHaveBeenCalled();
    });

    it('plays from the start, 1.2 times as fast, once a tenth of it is on screen', () => {
      const video = renderClip();
      video.currentTime = 4;

      scrollTo(video, { ratio: 0.1 });

      expect(play).toHaveBeenCalledTimes(1);
      expect(video.currentTime).toBe(0);
      expect(video.playbackRate).toBe(1.2);
      expect(video.defaultPlaybackRate).toBe(1.2);
    });

    it('never pauses while any of it is on screen, and pauses and rewinds once it is gone', () => {
      const video = renderClip();
      scrollTo(video, { ratio: 0.1 });
      video.currentTime = 3;

      scrollTo(video, { ratio: 0.05 });
      scrollTo(video, { ratio: 0.8 });
      scrollTo(video, { ratio: 0.01 });

      expect(pause).not.toHaveBeenCalled();
      expect(play).toHaveBeenCalledTimes(1);
      expect(video.currentTime).toBe(3);

      scrollTo(video, { ratio: 0, isIntersecting: false });

      expect(pause).toHaveBeenCalledTimes(1);
      expect(video.currentTime).toBe(0);
    });

    it('plays at normal speed from half shown once the screen is wider again', () => {
      const video = renderClip();
      setNarrow(false);

      scrollTo(video, { ratio: 0.3 });
      expect(play).not.toHaveBeenCalled();

      scrollTo(video, { ratio: 0.5 });
      expect(play).toHaveBeenCalledTimes(1);
      expect(video.playbackRate).toBe(1);
    });

    it('never plays with reduced motion, and keeps the poster', () => {
      reducedMotion = true;
      const video = renderClip();

      scrollTo(video, { ratio: 1 });

      expect(play).not.toHaveBeenCalled();
      expect(load).not.toHaveBeenCalled();
      expect(video.getAttribute('poster')).toBe('/solutions/merge-pdf.jpg');
    });
  });

  it('starts at a tenth, faster, once the screen narrows to a phone', () => {
    const video = renderClip();
    setNarrow(true);

    scrollTo(video, { ratio: 0.1 });

    expect(play).toHaveBeenCalledTimes(1);
    expect(video.playbackRate).toBe(1.2);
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
