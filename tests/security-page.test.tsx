/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { STORAGE_LIMITS } from '@/lib/storage-limits';
import { FILE_LIFE_STEPS, SECURITY_DESCRIPTION, SECURITY_HERO, SECURITY_TITLE } from '@/lib/security-page';
import { VIDEO_RESULT_TTL_HOURS } from '@/lib/video/video-result-ttl';
import { FakeIntersectionObserver, scrollTo, trackPosition } from './helpers/scrollClips';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt: string }) => <span data-still={src} data-alt={alt} />,
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import SecurityPage, { metadata } from '@/app/(marketing)/security/page';

jest.setTimeout(30_000);

const STEP_LABELS = ['Sent over HTTPS', 'Converted on our servers', 'Downloaded by you', 'Deleted on schedule'];

let reducedMotion: boolean;
let play: jest.SpyInstance;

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
  play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  jest.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

function renderPage() {
  render(<SecurityPage />);
  const video = document.querySelector('video')!;
  trackPosition(video);
  return video;
}

function steps() {
  const list = screen.getAllByRole('list').find((element) => element.tagName === 'OL')!;
  return within(list).getAllByRole('listitem');
}

function stepStates() {
  return steps().map((step) => step.dataset.state);
}

function playTo(video: HTMLVideoElement, seconds: number) {
  video.currentTime = seconds;
  fireEvent.timeUpdate(video);
}

describe('the Security page', () => {
  it('has its own title and description', () => {
    expect(metadata.title).toBe('Security | Vellum');
    expect(metadata.title).toBe(SECURITY_TITLE);
    expect(metadata.description).toBe(SECURITY_DESCRIPTION);
  });

  it('opens with the hero, and keeps the owner’s promise word for word', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("Your file does its job. Then it's gone.");
    expect(screen.getByText(SECURITY_HERO.lede).textContent).toMatch(
      /We never read, sell, or use your files for anything but your conversion\.$/,
    );
  });

  it('shows the clip, decorative and silent, with its last frame as the poster', () => {
    const video = renderPage();

    expect(video.getAttribute('src')).toBe('/security/file-life.mp4');
    expect(video.getAttribute('poster')).toBe('/security/file-life.jpg');
    expect(video.getAttribute('aria-hidden')).toBe('true');
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(false);
    expect(video.controls).toBe(false);
  });

  it('lists the four steps under the clip, numbered', () => {
    renderPage();

    expect(steps().map((step) => step.textContent)).toEqual(STEP_LABELS.map((label, i) => `0${i + 1}${label}`));
  });

  it('has the four sections in order, each with its still and its facts', () => {
    renderPage();
    const sections = screen.getAllByRole('region').filter((region) => region.querySelector('ul'));

    expect(sections.map((section) => section.id)).toEqual(['deleted-on-time', 'kept-to-itself', 'only-you', 'your-account']);
    expect(sections.map((section) => within(section).getByRole('heading', { level: 2 }).textContent)).toEqual([
      'Deleted on time',
      'Kept to itself while it works',
      'Only you get it back',
      'Your account, your call',
    ]);
    expect(sections.map((section) => section.querySelector<HTMLElement>('[data-still]')!.dataset.still)).toEqual([
      '/security/still-timer.jpg',
      '/security/still-server.jpg',
      '/security/still-https.jpg',
      '/security/still-dissolve.jpg',
    ]);
    for (const section of sections) {
      expect(section.querySelector<HTMLElement>('[data-still]')!.dataset.alt).toBe('');
      expect(within(section).getAllByRole('listitem').length).toBeGreaterThan(1);
    }
  });

  it('alternates the stills’ sides, starting on the left', () => {
    renderPage();
    const sides = [...document.querySelectorAll<HTMLElement>('[data-media-side]')].map((media) => media.dataset.mediaSide);

    expect(sides).toEqual(['left', 'right', 'left', 'right']);
  });

  it("gives each plan's retention from the plan limits", () => {
    renderPage();
    const { Basic, Pro, Enterprise } = STORAGE_LIMITS;

    const line = within(document.getElementById('deleted-on-time')!).getByText(/after your plan's period/);
    expect(line.closest('li')!.textContent).toContain(
      `Basic ${Basic.retentionDays} days, Pro ${Pro.retentionDays}, Enterprise ${Enterprise.retentionDays}.`,
    );
  });

  it('says signed-in compressed videos go after the video period, not the plan’s', () => {
    renderPage();

    const line = within(document.getElementById('deleted-on-time')!).getByText('Signed in.').closest('li')!;
    expect(line.textContent).toMatch(new RegExp(`Compressed videos go after ${VIDEO_RESULT_TTL_HOURS} hours\\.$`));
  });

  it('says auto-delete covers every tool but Compress Video, which keeps its result for the video period', () => {
    renderPage();

    const line = within(document.getElementById('deleted-on-time')!).getByText('Auto-delete on.').closest('li')!;
    expect(line.textContent).not.toContain('PDF and image tools');
    expect(line.textContent).toBe(
      `Auto-delete on. Results aren't stored at all, except Compress Video's, which are kept for ${VIDEO_RESULT_TTL_HOURS} hours.`,
    );
  });

  it('gives guests the same video period', () => {
    renderPage();

    const line = within(document.getElementById('deleted-on-time')!).getByText('No account.').closest('li')!;
    expect(line.textContent).toContain(`keeps the result for ${VIDEO_RESULT_TTL_HOURS} hours.`);
  });

  it('says that deleting an account takes everything stored with it', () => {
    renderPage();

    const line = within(document.getElementById('your-account')!).getByText('Delete your account').closest('li')!;
    expect(line.textContent).toBe(
      'Delete your account and everything you stored goes with it: history, results, documents, videos and support messages.',
    );
  });

  it('closes with a link to Contact', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Questions about your data?' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Contact us' }).getAttribute('href')).toBe('/contact');
  });
});

describe("the clip's steps", () => {
  it('follow the clip: each lights up from its start, and all have passed once it ends', () => {
    const video = renderPage();
    scrollTo(video, { ratio: 0.6 });
    expect(play).toHaveBeenCalledTimes(1);

    playTo(video, 0);
    expect(stepStates()).toEqual(['upcoming', 'upcoming', 'upcoming', 'upcoming']);

    playTo(video, 0.3);
    expect(stepStates()).toEqual(['current', 'upcoming', 'upcoming', 'upcoming']);

    playTo(video, 2.3);
    expect(stepStates()).toEqual(['passed', 'current', 'upcoming', 'upcoming']);

    playTo(video, 4.15);
    expect(stepStates()).toEqual(['passed', 'passed', 'current', 'upcoming']);

    playTo(video, 5.3);
    expect(stepStates()).toEqual(['passed', 'passed', 'passed', 'current']);

    fireEvent.ended(video);
    expect(stepStates()).toEqual(['passed', 'passed', 'passed', 'passed']);
  });

  it('take their times from the steps the owner edits', () => {
    expect(FILE_LIFE_STEPS.map((step) => step.startsAt)).toEqual([0.3, 2.3, 4.15, 5.3]);
    expect(FILE_LIFE_STEPS.map((step) => step.label)).toEqual(STEP_LABELS);
  });

  it('mark only the current step as the current one', () => {
    const video = renderPage();
    scrollTo(video, { ratio: 0.6 });

    playTo(video, 2.5);

    expect(steps().map((step) => step.getAttribute('aria-current'))).toEqual([null, 'step', null, null]);
  });

  it('start again when the clip is rewound off screen', () => {
    const video = renderPage();
    scrollTo(video, { ratio: 0.6 });
    playTo(video, 4.5);
    fireEvent.ended(video);

    scrollTo(video, { ratio: 0, isIntersecting: false });

    expect(stepStates()).toEqual(['upcoming', 'upcoming', 'upcoming', 'upcoming']);
  });

  it('do not ask screen readers to announce each change', () => {
    renderPage();
    const list = steps()[0].parentElement!;

    expect(list.closest('[aria-live]')).toBeNull();
    expect(list.closest('[role="status"]')).toBeNull();
  });

  describe('with reduced motion', () => {
    beforeEach(() => {
      reducedMotion = true;
    });

    it('all show as passed, and the clip never plays', () => {
      const video = renderPage();

      scrollTo(video, { ratio: 1 });

      expect(play).not.toHaveBeenCalled();
      expect(stepStates()).toEqual(['passed', 'passed', 'passed', 'passed']);
    });
  });
});
