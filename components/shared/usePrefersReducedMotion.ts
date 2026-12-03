"use client";

import { useMediaQuery } from '@/components/shared/useMediaQuery';

/** Whether the visitor asked for less motion, following the setting if it changes. */
export function usePrefersReducedMotion(): boolean {
  // The server cannot know, so it renders as if motion were reduced: nothing plays until the browser says it may.
  return useMediaQuery('(prefers-reduced-motion: reduce)', true);
}
