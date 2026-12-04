/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import ScrollClip, { type ScrollClipProps } from '@/components/marketing/ScrollClip';
import { FakeIntersectionObserver, scrollTo, trackPosition } from './helpers/scrollClips';

jest.setTimeout(30_000);

let reducedMotion: boolean;

function renderClip(props: Partial<ScrollClipProps> = {}) {
  render(<ScrollClip src="/clips/a.mp4" poster="/clips/a.jpg" width={1280} height={720} {...props} />);
  const video = document.querySelector('video')!;
  trackPosition(video);
  return video;
}

beforeEach(() => {
  FakeIntersectionObserver.all = [];
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  reducedMotion = false;
  window.matchMedia = jest.fn((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  jest.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  jest.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

describe('a scroll-played clip', () => {
  it('keeps the shape it is given', () => {
    const video = renderClip();

    expect(video.getAttribute('width')).toBe('1280');
    expect(video.getAttribute('height')).toBe('720');
    expect(video.style.aspectRatio).toBe('1280 / 720');
  });

  it('says when it is rewound after leaving the screen', () => {
    const onRewind = jest.fn();
    const video = renderClip({ onRewind });
    scrollTo(video, { ratio: 0.6 });
    video.currentTime = 5;
    expect(onRewind).not.toHaveBeenCalled();

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(onRewind).toHaveBeenCalledTimes(1);
    expect(video.currentTime).toBe(0);
  });

  it('does not say it was rewound when it never played', () => {
    const onRewind = jest.fn();
    const video = renderClip({ onRewind });
    scrollTo(video, { ratio: 0.2 });

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(onRewind).not.toHaveBeenCalled();
  });

  it('calls the newest rewind callback, not the one it was first given', () => {
    const first = jest.fn();
    const latest = jest.fn();
    const { rerender } = render(<ScrollClip src="/clips/a.mp4" poster="/clips/a.jpg" width={16} height={9} onRewind={first} />);
    const video = document.querySelector('video')!;
    rerender(<ScrollClip src="/clips/a.mp4" poster="/clips/a.jpg" width={16} height={9} onRewind={latest} />);
    scrollTo(video, { ratio: 0.6 });

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });

  it('passes on its playing time and its end', () => {
    const onTimeUpdate = jest.fn();
    const onEnded = jest.fn();
    const video = renderClip({ onTimeUpdate, onEnded });

    fireEvent.timeUpdate(video);
    fireEvent.ended(video);

    expect(onTimeUpdate).toHaveBeenCalledTimes(1);
    expect(onEnded).toHaveBeenCalledTimes(1);
  });
});
