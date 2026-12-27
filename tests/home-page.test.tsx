/** @jest-environment jsdom */
import React from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { HOME_SCENES } from '@/lib/home-story/scenes';
import { MIN_LOCK_PASSWORD_LENGTH } from '@/lib/pdf/lock-password';
import { BYTES_PER_MB, TOOL_LIMITS } from '@/lib/tool-limits';
import { ALL_TOOLS } from '@/lib/tools';
import { VIDEO_RESULT_TTL_HOURS } from '@/lib/video/video-result-ttl';
import { FakeIntersectionObserver } from './helpers/scrollClips';

jest.mock('next/font/google', () => ({ Mona_Sans: () => ({ className: 'mona-sans' }) }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const paper = {
  draw: jest.fn(),
  isAlive: jest.fn(() => false),
  prepare: jest.fn(async () => {}),
  resize: jest.fn(),
  dispose: jest.fn(),
};
const createPaperStage = jest.fn((options: { still: boolean }) => {
  void options;
  return paper;
});
jest.mock('@/components/marketing/home/paperStage', () => ({
  createPaperStage: (options: { still: boolean }) => createPaperStage(options),
}));

import Home from '@/app/(marketing)/page';

jest.setTimeout(30_000);

let reducedMotion: boolean;
let webGl: object | null;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  reducedMotion = false;
  webGl = null;
  FakeIntersectionObserver.all = [];
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.Path2D = class {
    roundRect() {}
  } as unknown as typeof Path2D;
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: async () => [] } });
  window.matchMedia = jest.fn((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  HTMLElement.prototype.getBoundingClientRect = () => ({ width: 1440, height: 900, top: -window.scrollY, left: 0 }) as DOMRect;
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => webGl as never);
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

const story = () => document.querySelector<HTMLElement>('[data-home-story]')!;
const linkTo = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

function comeIntoView() {
  act(() => {
    for (const observer of FakeIntersectionObserver.all) {
      observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);
    }
  });
}

async function renderPlaying() {
  webGl = {};
  const page = render(<Home />);
  comeIntoView();
  await waitFor(() => expect(paper.draw).toHaveBeenCalled(), { timeout: 10_000 });
  return page;
}

describe('the home page', () => {
  it('has one main heading, then a heading for each part in order', () => {
    render(<Home />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'The file you have, into the file you need.',
    ]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Merge PDF',
      'Split PDF',
      'Compress PDF and images',
      'Image to PDF',
      'Compress Video',
      'Word to PDF, and back',
      'Find in PDF',
      'Lock PDF',
      'Your files are deleted',
      'Bring a file.',
      'Everything Vellum does',
    ]);
  });

  it('lays its scenes out in the order the story plays them', () => {
    render(<Home />);
    const names = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'), (scene) => scene.dataset.scene);
    expect(names).toEqual(HOME_SCENES.map((scene) => scene.name));
  });

  it.each([
    ['Open Merge PDF', '/solutions/merge-pdf'],
    ['Open Split PDF', '/solutions/split-pdf'],
    ['Open Compress PDF', '/solutions/compress-pdf'],
    ['Open Compress Image', '/solutions/image-compress'],
    ['Open Image to PDF', '/solutions/image-to-pdf'],
    ['Open Compress Video', '/solutions/video-compress'],
    ['Open DOCX to PDF', '/solutions/docx-to-pdf'],
    ['Open PDF to DOCX', '/solutions/pdf-to-docx'],
    ['Open Find in PDF', '/solutions/find-pdf'],
    ['Open Lock PDF', '/solutions/lock-pdf'],
    ['What happens to your files', '/security'],
    ['See all 12 tools', '/#tools'],
  ])('links "%s" to %s', (name, href) => {
    render(<Home />);
    expect(linkTo(name)).toBe(href);
  });

  it('sends both "Choose a file" buttons to Solutions', () => {
    render(<Home />);
    const buttons = screen.getAllByRole('link', { name: 'Choose a file' });
    expect(buttons.map((button) => button.getAttribute('href'))).toEqual(['/solutions', '/solutions']);
  });

  it('lists every tool by name, each to its own page', () => {
    render(<Home />);
    const list = document.getElementById('tools')!;
    const listed = within(list)
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
    expect(listed).toHaveLength(ALL_TOOLS.length);
    expect(new Map(listed as [string, string][])).toEqual(new Map(ALL_TOOLS.map((tool) => [tool.title, `/solutions/${tool.id}`])));
  });

  it('states the limits the code enforces', () => {
    render(<Home />);
    const guestVideoMb = TOOL_LIMITS['video-compress'].maxBytes.guest / BYTES_PER_MB;
    expect(screen.getByText(/small enough to share/).textContent).toContain(`Up to ${guestVideoMb} MB without an account`);
    expect(screen.getByText(/Passwords need at least/).textContent).toContain(`${MIN_LOCK_PASSWORD_LENGTH} characters`);
    expect(screen.getByText(/Compressed videos wait/).textContent).toContain(`${VIDEO_RESULT_TTL_HOURS} hours`);
    expect(screen.getByText('All twelve tools work without an account.')).toBeTruthy();
    expect(ALL_TOOLS).toHaveLength(12);
  });

  it('hides the giant words and the stage from screen readers', () => {
    render(<Home />);
    const words = document.querySelectorAll('[data-word]');
    expect(words.length).toBeGreaterThan(0);
    words.forEach((word) => expect(word.closest('[aria-hidden="true"]')).not.toBeNull());
  });
});

describe('without WebGL', () => {
  it('lays the story out as an ordinary page and reports no error', () => {
    render(<Home />);
    expect(story().dataset.stage).toBe('off');
    expect(document.querySelector('canvas')).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('does the same when the stage cannot start', async () => {
    webGl = {};
    createPaperStage.mockImplementationOnce(() => {
      throw new Error('no shaders');
    });
    render(<Home />);
    comeIntoView();
    await waitFor(() => expect(story().dataset.stage).toBe('off'), { timeout: 10_000 });
    expect(document.querySelector('canvas')).toBeNull();
    expect(document.querySelector('[data-video-text]')!.hasAttribute('data-covered')).toBe(false);
  });
});

describe('the stage', () => {
  it('draws on one canvas, and clears it all away when the page is left', async () => {
    const { unmount } = await renderPlaying();
    expect(document.querySelectorAll('canvas')).toHaveLength(1);
    expect(story().dataset.stage).toBeUndefined();

    const cancelFrame = jest.spyOn(window, 'cancelAnimationFrame');
    unmount();
    expect(paper.dispose).toHaveBeenCalledTimes(1);
    expect(cancelFrame).toHaveBeenCalled();
    expect(FakeIntersectionObserver.all.every((observer) => observer.targets.size === 0)).toBe(true);
  });

  it('leaves one canvas under React’s development double mount', async () => {
    webGl = {};
    render(<Home />, { wrapper: React.StrictMode });
    comeIntoView();
    await waitFor(() => expect(paper.draw).toHaveBeenCalled(), { timeout: 10_000 });
    expect(document.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('keeps the sheets still when motion is reduced', async () => {
    reducedMotion = true;
    await renderPlaying();
    expect(createPaperStage).toHaveBeenLastCalledWith(expect.objectContaining({ still: true }));
  });

  it('keeps both of Word and PDF’s sentences at full strength when motion is reduced', async () => {
    reducedMotion = true;
    const screens = HOME_SCENES.findIndex((scene) => scene.name === 'convert');
    Object.defineProperty(window, 'scrollY', { configurable: true, value: screens * 900 });
    await renderPlaying();
    const word = document.querySelector<HTMLElement>('[data-word="convert"]')!;
    await waitFor(() => expect(word.style.visibility).toBe('visible'));
    expect(document.querySelectorAll('[data-resting]')).toHaveLength(0);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  });
});
