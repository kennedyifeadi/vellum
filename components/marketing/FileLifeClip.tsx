"use client";

import { useState } from 'react';
import { FILE_LIFE_CLIP, FILE_LIFE_STEPS } from '@/lib/security-page';
import ScrollClip from '@/components/marketing/ScrollClip';
import { usePrefersReducedMotion } from '@/components/shared/usePrefersReducedMotion';

const NOT_STARTED = -1;
const ALL_PASSED = FILE_LIFE_STEPS.length;

type StepState = 'upcoming' | 'current' | 'passed';

/** The step the clip is on at this time, or NOT_STARTED before the first. */
function stepAt(seconds: number): number {
  return FILE_LIFE_STEPS.filter((step) => seconds >= step.startsAt).length - 1;
}

function stateOf(index: number, current: number): StepState {
  if (index < current) return 'passed';
  return index === current ? 'current' : 'upcoming';
}

const LINE_COLOUR: Record<StepState, string> = {
  upcoming: 'border-border',
  current: 'border-brand-strong',
  passed: 'border-ink',
};

/**
 * The clip that follows one file from upload to deletion, with its four steps under it lighting
 * up as it plays. With reduced motion the clip shows its last frame, so every step has passed.
 */
export default function FileLifeClip() {
  const reducedMotion = usePrefersReducedMotion();
  const [current, setCurrent] = useState(NOT_STARTED);
  const shown = reducedMotion ? ALL_PASSED : current;

  return (
    <div>
      <ScrollClip
        {...FILE_LIFE_CLIP}
        onTimeUpdate={(e) => setCurrent(stepAt(e.currentTarget.currentTime))}
        onEnded={() => setCurrent(ALL_PASSED)}
        onRewind={() => setCurrent(NOT_STARTED)}
      />
      <ol className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 min-[900px]:grid-cols-4">
        {FILE_LIFE_STEPS.map((step, index) => {
          const state = stateOf(index, shown);
          return (
            <li
              key={step.label}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              className={`border-t-2 pt-4 transition-colors duration-300 motion-reduce:transition-none ${LINE_COLOUR[state]} ${
                state === 'upcoming' ? 'text-ink-muted' : 'text-ink'
              }`}
            >
              <span className="block font-[family-name:var(--font-geist-mono)] text-sm">{String(index + 1).padStart(2, '0')}</span>
              <span className="mt-1 block text-base font-semibold">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
