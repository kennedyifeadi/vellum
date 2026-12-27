import { HOME_SCENES, locate, type SceneName } from '@/lib/home-story/scenes';
import { mixStages, shownPicture, stagePose, storyView, unrollHero, type SheetPose, type StagePose } from '@/lib/home-story/poses';
import {
  SEARCHED_LINES,
  searchPose,
  steppedFontWidth,
  STORY_WORDS,
  type WordScene,
  wordPose,
} from '@/lib/home-story/words';

const SCREENS = { desktop: [1440, 900], tablet: [820, 1180], phone: [390, 844], landscapePhone: [844, 390] } as const;
const VIEWS = Object.entries(SCREENS).map(([name, [width, height]]) => ({
  name,
  width,
  height,
  view: storyView(width, height, { right: 3, height: 1.2 }),
}));
const STEPS = [0, 0.05, 0.25, 0.5, 0.75, 0.95, 1];
const SCENE_NAMES = HOME_SCENES.map((scene) => scene.name);

/** How many screens down the page each scene starts. */
const startOf = (name: SceneName) =>
  HOME_SCENES.slice(0, SCENE_NAMES.indexOf(name)).reduce((screens, scene) => screens + scene.scroll + 1, 0);

const at = (scene: SceneName, progress: number) => ({ scene, next: null, progress, handover: 0 });

const sheetsOf = (pose: StagePose): SheetPose[] => [pose.main, ...pose.pages, ...pose.photos, pose.ground];

const OFF_SCREEN = 13;
const isSeen = (sheet: SheetPose) => sheet.opacity > 0.01 && Math.abs(sheet.y) < OFF_SCREEN;

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn);
  return [];
}

describe('where the story is', () => {
  it.each(HOME_SCENES.slice(0, -1))('plays $name through its pinned length, then hands over', ({ name, scroll }) => {
    const start = startOf(name);
    const following = SCENE_NAMES[SCENE_NAMES.indexOf(name) + 1];

    expect(locate(start, false)).toEqual({ scene: name, next: null, progress: 0, handover: 0 });
    expect(locate(start + scroll / 2, false).progress).toBeCloseTo(0.5);

    const between = locate(start + scroll + 0.5, false);
    expect(between).toMatchObject({ scene: name, next: following, progress: 1 });
    expect(between.handover).toBeCloseTo(0.5);
  });

  it('rests at the ends above the first scene and below the last', () => {
    expect(locate(-3, false)).toEqual({ scene: 'hero', next: null, progress: 0, handover: 0 });
    expect(locate(1000, false)).toEqual({ scene: 'close', next: null, progress: 1, handover: 0 });
  });

  it('gives each scene one screen, at rest, when motion is reduced', () => {
    HOME_SCENES.forEach(({ name, rest }, i) => {
      const resting = { scene: name, next: null, progress: rest, handover: 0 };
      expect(locate(i, true)).toEqual(resting);
      expect(locate(i + 0.3, true)).toEqual(resting);
      expect(locate(i - 0.3, true)).toEqual(resting);
    });
    expect(locate(-1, true).scene).toBe('hero');
    expect(locate(99, true).scene).toBe('close');
  });
});

describe.each(VIEWS)('the stage on a $name screen', ({ view }) => {
  it.each(SCENE_NAMES)('has a real number for everything in %s', (name) => {
    for (const progress of STEPS) {
      const numbers = numbersIn(stagePose(at(name, progress), view));
      expect(numbers.length).toBeGreaterThan(100);
      expect(numbers.filter((value) => !Number.isFinite(value))).toEqual([]);
    }
  });

  it.each(SCENE_NAMES.slice(0, -1))('joins %s to the next scene without a jump', (name) => {
    const { scroll } = HOME_SCENES[SCENE_NAMES.indexOf(name)];
    const leaving = startOf(name) + scroll;
    const instant = 1e-5;

    for (const seam of [leaving, leaving + 1]) {
      const before = sheetsOf(stagePose(locate(seam - instant, false), view));
      const after = sheetsOf(stagePose(locate(seam + instant, false), view));
      before.forEach((sheet, i) => {
        if (!isSeen(sheet) || !isSeen(after[i])) return;
        expect(shownPicture(after[i])).toBe(shownPicture(sheet));
        for (const part of ['x', 'y', 'z', 'scale', 'turnZ'] as const) {
          expect(Math.abs(after[i][part] - sheet[part])).toBeLessThan(0.05);
        }
      });
    }
  });

  it('starts a handover as the first scene and ends it as the second', () => {
    const merge = stagePose(at('merge', 0.9), view);
    const split = stagePose(at('split', 0), view);

    expect(mixStages(merge, split, 0)).toEqual(merge);
    const ended = mixStages(merge, split, 1);
    expect(ended.main.x).toBeCloseTo(split.main.x);
    expect(ended.main.scale).toBeCloseTo(split.main.scale);
    expect(ended.pages.map(shownPicture)).toEqual(split.pages.map(shownPicture));
  });

  it('keeps the shrunk sheet on the screen, clear of the word', () => {
    const wordRight = view.width / 2 - 1.5;
    const shaped = { ...view, squeezedWord: { right: wordRight, height: 1.2 } };
    const { main } = stagePose(at('compress', 1), shaped);
    const right = main.x + main.scale / 2;
    const top = main.y + (main.scale * main.aspect) / 2;
    const wordMiddle = view.narrow ? 1.2 : 0.6;

    expect(right).toBeLessThan(view.width / 2);
    if (view.narrow) expect(top).toBeLessThan(wordMiddle - 0.6);
    else expect(main.x - main.scale / 2).toBeGreaterThan(wordRight);
  });
});

describe('what the scenes act out', () => {
  const { view } = VIEWS[0];

  it('ends Merge with every page in one stack', () => {
    const { main, pages } = stagePose(at('merge', 1), view);
    for (const page of pages) {
      expect(Math.hypot(page.x - main.x, page.y - main.y)).toBeLessThan(0.1);
    }
  });

  it('ends Split with one page left on the screen', () => {
    const { main, pages } = stagePose(at('split', 1), view);
    expect(isSeen(main)).toBe(true);
    expect(pages.every((page) => page.y < -5 - (page.scale * page.aspect) / 2)).toBe(true);
  });

  it('starts Video with a film that covers the screen', () => {
    for (const { view: shape } of VIEWS) {
      const { main } = stagePose(at('video', 0), shape);
      expect(main.front).toBe('film');
      expect(main.scale).toBeGreaterThanOrEqual(shape.width);
      expect(main.scale * main.aspect).toBeGreaterThanOrEqual(10);
    }
  });

  it('ends Lock with a scrambled, folded and sealed sheet', () => {
    const { main, seal } = stagePose(at('lock', 1), view);
    expect(shownPicture(main)).toBe('cipher');
    expect([main.foldTop, main.foldBottom, seal.scale]).toEqual([1, 1, 1]);
  });

  it('ends on the mark alone', () => {
    const pose = stagePose(at('close', 1), view);
    expect(pose.mark.opacity).toBe(1);
    expect(pose.pixels.shown).toBe(0);
    expect(sheetsOf(pose).filter(isSeen)).toEqual([]);
  });

  it('finishes unrolling the first sheet where the hero has it', () => {
    const hero = stagePose(at('hero', 0), view);
    const opened = unrollHero(hero, 1);
    for (const part of ['rollAt', 'rollRadius', 'y', 'turnZ'] as const) {
      expect(opened.main[part]).toBeCloseTo(hero.main[part]);
    }
    expect(unrollHero(hero, 0).main.rollAt).toBeLessThan(hero.main.rollAt);
  });
});

describe.each(VIEWS)('the giant words on a $name screen', ({ width, height, view }) => {
  const wordView = { width, height, narrow: view.narrow, fit: view.fit };
  const widths = [width * 0.3, width * 0.35];

  it.each(Object.keys(STORY_WORDS) as WordScene[])('places every part of %s', (scene) => {
    for (const progress of STEPS) {
      const parts = wordPose(scene, progress, wordView, widths);
      expect(parts).toHaveLength(STORY_WORDS[scene].length);
      expect(numbersIn(parts).filter((value) => !Number.isFinite(value))).toEqual([]);
    }
  });

  it('closes the halves of Merge into one centred word', () => {
    const [left, right] = wordPose('merge', 1, wordView, widths);
    expect(left.x + widths[0] / 2).toBeCloseTo(right.x - widths[1] / 2);
    expect(left.x - widths[0] / 2 + right.x + widths[1] / 2).toBeCloseTo(width);
  });

  it('opens a gap in Split', () => {
    const [left, right] = wordPose('split', 1, wordView, widths);
    expect(right.x - widths[1] / 2 - (left.x + widths[0] / 2)).toBeGreaterThan(0);
  });
});

describe('the turning word', () => {
  const wordView = { width: 1440, height: 900, narrow: false, fit: 1 };

  it('shows DOCX with the front of the sheet and PDF with its back', () => {
    const shown = (facing: number) => wordPose('convert', 0.5, wordView, [], facing).map((part) => part.scaleX);
    expect(shown(1)).toEqual([1, 0]);
    expect(shown(-1)).toEqual([0, 1]);
  });
});

describe('the searched page', () => {
  const wordView = { width: 1440, height: 900, narrow: false, fit: 1 };
  const centres = SEARCHED_LINES.map(() => 400);
  const search = (progress: number) => searchPose(progress, wordView, centres, 100);

  it('finds the matches one by one, up to all of them', () => {
    const counts = [0, 0.3, 0.5, 0.65, 0.8, 0.9, 1].map((progress) => search(progress).found);
    expect(counts[0]).toBe(0);
    expect(counts.at(-1)).toBe(SEARCHED_LINES.length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('types the whole term before anything is found', () => {
    expect(search(0).typed).toBe('d');
    expect(search(0.36)).toMatchObject({ typed: 'deposit', found: 0, shown: 1 });
  });
});

describe('the font width the squeezed word is drawn in', () => {
  const measured = { narrowest: 1052, normal: 1573, widest: 1778 };

  it('is exact, with no stretch, at both ends', () => {
    expect(steppedFontWidth(125, measured)).toEqual({ fontWidth: 125, scaleX: 1 });
    expect(steppedFontWidth(75, measured)).toEqual({ fontWidth: 75, scaleX: 1 });
  });

  it('takes few enough values to draw smoothly', () => {
    const drawn = new Set<number>();
    for (let width = 75; width <= 125; width += 0.1) drawn.add(steppedFontWidth(width, measured).fontWidth);
    expect(drawn.size).toBe(11);
  });

  it('never stretches the letters enough to notice', () => {
    for (let width = 75; width <= 125; width += 0.1) {
      expect(Math.abs(steppedFontWidth(width, measured).scaleX - 1)).toBeLessThan(0.05);
    }
  });

  it('matches the widths the browser gives between the measured ones', () => {
    const { scaleX } = steppedFontWidth(87.4, measured);
    const drawnAt85 = 1052 + (1573 - 1052) * 0.4;
    expect(drawnAt85 * scaleX).toBeCloseTo(1052 + (1573 - 1052) * (12.4 / 25));
  });
});
