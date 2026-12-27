import { mix } from '@/lib/home-story/motion';
import { LOCK_GROUND_FROM, stagePose, storyView, unrollHero, type StagePose, type StoryView } from '@/lib/home-story/poses';
import { locate, type StoryPosition } from '@/lib/home-story/scenes';
import {
  NARROWEST,
  NORMAL,
  SEARCHED_LINES,
  searchPose,
  squeezedWordRight,
  steppedFontWidth,
  WIDEST,
  wordPose,
  type MeasuredWidths,
  type PartPose,
  type WordScene,
} from '@/lib/home-story/words';
import type { PaperStage } from '@/components/marketing/home/paperStage';

const UNROLL_SECONDS = 1.7;
// How quickly the stage catches up with the scroll; the scroll itself is never touched.
const FOLLOW_RATE = 11;
const SETTLED_PX = 0.3;
const LONGEST_FRAME_SECONDS = 0.05;
// A word leaves a little faster than its section, so two never meet.
const WORD_TRAVEL = 1.05;
const FILM_CLEARS_AT = 0.7;

interface WordElement {
  scene: WordScene;
  element: HTMLElement;
  parts: HTMLElement[];
  widths: number[];
}

const fontWidth = (percent: number) => `"wdth" ${percent}`;

function partTransform({ x, y, fromLeft, scaleX = 1, scaleY = 1 }: PartPose) {
  return `translate(${fromLeft ? '0' : '-50%'}, -50%) translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})`;
}

function whenIdle(task: () => void) {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(task, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(task, 200);
  return () => clearTimeout(id);
}

/** The outlines of the mark's paths and rounded squares. */
function markShapesIn(mark: SVGElement) {
  return Array.from(mark.children, (shape) => {
    if (shape.tagName !== 'rect') return new Path2D(shape.getAttribute('d') ?? '');
    const [x, y, width, height, radius] = ['x', 'y', 'width', 'height', 'rx'].map((name) => Number(shape.getAttribute(name)));
    const outline = new Path2D();
    outline.roundRect(x, y, width, height, radius);
    return outline;
  });
}

export interface HomeStoryElements {
  /** The whole story: the stage and the scenes that scroll over it. */
  story: HTMLElement;
  stage: HTMLElement;
}

/**
 * Plays the home page's story as it is scrolled: the giant words at once, and the sheets when the
 * 3D code has loaded. Without WebGL it marks the story `data-stage="off"`, which lays the scenes
 * out as an ordinary page. Returns what stops it and clears up.
 */
export function playHomeStory({ story, stage }: HomeStoryElements, reducedMotion: boolean): () => void {
  const find = <T extends Element>(root: Element, selector: string) => root.querySelector<T>(selector)!;
  const words: WordElement[] = Array.from(stage.querySelectorAll<HTMLElement>('[data-word]'), (element) => ({
    scene: element.dataset.word as WordScene,
    element,
    parts: Array.from(element.children) as HTMLElement[],
    widths: [],
  }));
  const squeezed = words.find((word) => word.scene === 'compress')!;
  const ground = find<HTMLElement>(stage, '[data-ground]');
  const searchedPage = find<HTMLElement>(stage, '[data-searched-page]');
  const lines = Array.from(searchedPage.children) as HTMLElement[];
  const matches = lines.map((line) => find<HTMLElement>(line, 'mark'));
  const highlights = matches.map((match) => find<HTMLElement>(match, '[data-highlight]'));
  const typed = find<HTMLElement>(story, '[data-typed]');
  const found = find<HTMLElement>(story, '[data-found]');
  const videoText = find<HTMLElement>(story, '[data-video-text]');
  const toPdfText = find<HTMLElement>(story, '[data-to-pdf]');
  const toWordText = find<HTMLElement>(story, '[data-to-word]');

  let width = 1;
  let height = 1;
  let storyTop = 0;
  let view: StoryView = storyView(1, 1);
  let squeezedWidths: MeasuredWidths = { narrowest: 1, normal: 1, widest: 1 };
  let matchCentres: number[] = [];
  let lineHeight = 0;

  let paper: PaperStage | null = null;
  let pose: StagePose | null = null;
  let scroll = 0;
  let unrolled = reducedMotion ? 1 : 0;
  let isStale = true;
  let frameId = 0;
  let previousTime = 0;
  let stopped = false;

  function measure() {
    const box = stage.getBoundingClientRect();
    width = box.width;
    height = box.height;
    storyTop = story.getBoundingClientRect().top + window.scrollY;
    words.forEach((word) => (word.widths = word.parts.map((part) => part.offsetWidth)));
    const [word] = squeezed.parts;
    const widthOf = (percent: number) => {
      word.style.fontVariationSettings = fontWidth(percent);
      return word.offsetWidth;
    };
    squeezedWidths = { widest: widthOf(WIDEST), normal: widthOf(NORMAL), narrowest: widthOf(NARROWEST) };
    const stageUnit = height / 10;
    view = storyView(width, height, {
      right: (squeezedWordRight(width, squeezedWidths.narrowest) - width / 2) / stageUnit,
      height: word.offsetHeight / stageUnit,
    });
    matchCentres = matches.map((match) => match.offsetLeft + match.offsetWidth / 2);
    lineHeight = lines[0].offsetHeight;
    paper?.resize(width, height);
    isStale = true;
  }

  function placeWords(position: StoryPosition, facing: number) {
    const wordView = { width, height, narrow: view.narrow, fit: view.fit };
    for (const { scene, element, parts, widths } of words) {
      const isHere = scene === position.scene;
      const isShown = isHere || scene === position.next;
      element.style.visibility = isShown ? 'visible' : 'hidden';
      if (!isShown) continue;
      const screens = isHere ? -position.handover : 1 - position.handover;
      element.style.transform = `translate3d(0, ${screens * height * WORD_TRAVEL}px, 0)`;
      wordPose(scene, isHere ? position.progress : 0, wordView, widths, facing).forEach((part, i) => {
        const { style } = parts[i];
        style.opacity = String(part.opacity ?? 1);
        if (part.fontWidth === undefined) {
          style.transform = partTransform(part);
          return;
        }
        const drawn = steppedFontWidth(part.fontWidth, squeezedWidths);
        style.fontVariationSettings = fontWidth(drawn.fontWidth);
        style.transform = partTransform({ ...part, scaleX: drawn.scaleX });
      });
    }
  }

  function placeSearch({ scene, progress }: StoryPosition) {
    const wordView = { width, height, narrow: view.narrow, fit: view.fit };
    const search = searchPose(scene === 'find' ? progress : 0, wordView, matchCentres, lineHeight);
    searchedPage.style.visibility = search.shown > 0 ? 'visible' : 'hidden';
    searchedPage.style.opacity = String(search.shown);
    searchedPage.style.setProperty('--surroundings', `${search.surroundings * 100}%`);
    typed.textContent = search.typed;
    found.textContent = `${search.found} of ${SEARCHED_LINES.length}`;
    if (search.shown === 0) return;
    search.lines.forEach((line, i) => {
      lines[i].style.transform = `translate(${line.x}px, ${line.y}px)`;
      highlights[i].style.transform = `scaleX(${line.highlight})`;
      matches[i].toggleAttribute('data-hit', line.isFound);
    });
  }

  function placeGround({ scene, progress }: StoryPosition) {
    ground.style.visibility = scene === 'lock' && progress > LOCK_GROUND_FROM ? 'visible' : 'hidden';
    // The ground belongs to Lock's section, so it leaves with the scroll itself, not behind it.
    const scrolledTo = locate((window.scrollY - storyTop) / height, reducedMotion);
    const leaving = scrolledTo.scene === 'lock' ? scrolledTo.handover : 0;
    ground.style.transform = `translateY(${-leaving * height}px)`;
  }

  function updateScenes({ scene, next, progress }: StoryPosition, facing: number) {
    const isUnderFilm = next === 'video' || (scene === 'video' && progress < FILM_CLEARS_AT);
    videoText.toggleAttribute('data-covered', isUnderFilm);
    const isTurning = scene === 'convert' && !reducedMotion;
    toPdfText.toggleAttribute('data-resting', isTurning && facing >= 0);
    toWordText.toggleAttribute('data-resting', isTurning && facing < 0);
  }

  function update(position: StoryPosition) {
    pose = stagePose(position, view);
    const facing = Math.cos(pose.main.turnY);
    placeWords(position, facing);
    placeSearch(position);
    placeGround(position);
    updateScenes(position, facing);
  }

  function frame(time: number) {
    frameId = requestAnimationFrame(frame);
    const seconds = Math.min(LONGEST_FRAME_SECONDS, (time - previousTime) / 1000);
    previousTime = time;
    const target = window.scrollY - storyTop;
    let follow = reducedMotion ? target : mix(scroll, target, 1 - Math.exp(-seconds * FOLLOW_RATE));
    if (Math.abs(target - follow) < SETTLED_PX) follow = target;

    const isUnrolling = paper !== null && unrolled < 1;
    const hasChanged = isStale || isUnrolling || follow !== scroll;
    scroll = follow;
    if (hasChanged) {
      const position = locate(scroll / height, reducedMotion);
      update(position);
      if (isUnrolling) unrolled = Math.min(1, unrolled + seconds / UNROLL_SECONDS);
      if (pose && unrolled < 1 && position.scene === 'hero') pose = unrollHero(pose, unrolled);
      isStale = false;
    }
    if (paper && pose && (hasChanged || paper.isAlive(pose))) paper.draw(pose, reducedMotion ? 0 : time / 1000);
  }

  function run() {
    if (frameId) return;
    previousTime = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  function rest() {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function layOutAsPage() {
    videoText.removeAttribute('data-covered');
    toPdfText.removeAttribute('data-resting');
    toWordText.removeAttribute('data-resting');
    story.dataset.stage = 'off';
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'absolute inset-0 h-full w-full';
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) {
    layOutAsPage();
    return () => delete story.dataset.stage;
  }

  const redraw = () => (isStale = true);
  canvas.addEventListener('webglcontextrestored', redraw);
  const sizes = new ResizeObserver(measure);
  sizes.observe(stage);
  // Off screen there is nothing to draw; a hidden tab gets no animation frames at all.
  const sight = new IntersectionObserver((entries) => (entries[entries.length - 1].isIntersecting ? run() : rest()));
  sight.observe(stage);
  measure();
  scroll = window.scrollY - storyTop;

  async function raiseStage(gl: WebGL2RenderingContext) {
    const { fontFamily } = getComputedStyle(stage);
    const [{ createPaperStage }] = await Promise.all([
      import('@/components/marketing/home/paperStage'),
      ...[680, 500].map((weight) => document.fonts.load(`${weight} 60px ${fontFamily}`)),
    ]);
    if (stopped) return;
    measure();
    paper = createPaperStage({
      canvas,
      context: gl,
      markShapes: markShapesIn(find<SVGElement>(stage, '[data-mark] svg')),
      blue: getComputedStyle(stage).getPropertyValue('--color-brand-strong').trim(),
      fontFamily,
      narrow: view.narrow,
      still: reducedMotion,
    });
    paper.resize(width, height);
    stage.append(canvas);
    redraw();
    await paper.prepare();
    redraw();
  }

  const cancelRaise = whenIdle(() => {
    raiseStage(context).catch((error: unknown) => {
      if (stopped) return;
      console.error('The home page stage could not start:', error);
      stop();
      layOutAsPage();
    });
  });

  function stop() {
    stopped = true;
    cancelRaise();
    rest();
    sizes.disconnect();
    sight.disconnect();
    canvas.removeEventListener('webglcontextrestored', redraw);
    paper?.dispose();
    paper = null;
    canvas.remove();
  }

  return () => {
    if (!stopped) stop();
    delete story.dataset.stage;
  };
}
