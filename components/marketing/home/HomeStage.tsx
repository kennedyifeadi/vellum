"use client";

import { useEffect, useRef } from 'react';
import { SEARCH_TERM, SEARCHED_LINES, STORY_WORDS, type WordScene } from '@/lib/home-story/words';
import VellumMark from '@/components/shared/VellumMark';
import { usePrefersReducedMotion } from '@/components/shared/usePrefersReducedMotion';
import { playHomeStory } from '@/components/marketing/home/homeStoryPlayer';

const WORD_SIZES: Record<WordScene, string> = {
  merge: 'text-[34vw] min-[821px]:text-[27vw]',
  split: 'text-[39vw] min-[821px]:text-[30vw]',
  compress: 'text-[23vw] *:origin-left tracking-[-0.045em] min-[821px]:text-[23.6vw]',
  image: 'text-[27vw] min-[821px]:text-[21vw]',
  video: 'text-[36vw] min-[821px]:text-[30vw]',
  convert: 'text-[32vw] min-[821px]:text-[30vw]',
  lock: 'text-[39vw] text-on-brand min-[821px]:text-[30vw]',
  gone: 'text-[39vw] min-[821px]:text-[30vw]',
};

/**
 * What stands still behind the home page's scrolling text: the giant words, the page Find
 * searches, and the canvas the sheets are drawn on. All of it is decoration; the scenes' own
 * headings say the same to a screen reader.
 */
export default function HomeStage() {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const stage = ref.current;
    const story = stage?.closest<HTMLElement>('[data-home-story]');
    if (!stage || !story) return;
    return playHomeStory({ story, stage }, reducedMotion);
  }, [reducedMotion]);

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none sticky top-0 h-lvh overflow-clip select-none stageless:hidden">
      <div data-ground className="invisible absolute inset-0 bg-brand-strong" />
      <div
        data-searched-page
        className="invisible absolute inset-0 text-[min(15vw,10vh)] leading-[1.32] font-[560] tracking-[-0.04em] whitespace-nowrap min-[821px]:text-[min(7.4vw,10.2vh)]"
      >
        {SEARCHED_LINES.map(([before, after]) => (
          <div key={before} className="absolute top-0 left-0 isolate text-ink/(--surroundings)">
            {before}
            <mark className="relative -mx-[0.06em] bg-transparent px-[0.06em] text-ink data-[hit]:text-on-brand">
              <span data-highlight className="absolute inset-x-0 top-[0.12em] bottom-[0.08em] -z-10 origin-left rounded-[0.06em] bg-brand-strong" />
              {SEARCH_TERM}
            </mark>
            {after}
          </div>
        ))}
      </div>
      {Object.entries(STORY_WORDS).map(([scene, parts]) => (
        <div
          key={scene}
          data-word={scene}
          className={`invisible absolute inset-0 leading-[0.8] font-[760] tracking-[-0.055em] whitespace-nowrap text-brand-strong will-change-transform ${WORD_SIZES[scene as WordScene]}`}
        >
          {parts.map((part) => (
            <span key={part} className="absolute top-0 left-0 will-change-transform">
              {part}
            </span>
          ))}
        </div>
      ))}
      <span data-mark className="hidden">
        <VellumMark size={48} />
      </span>
    </div>
  );
}
