"use client";

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Whether a CSS media query matches, following it as it changes (rotation, resizing, a changed
 * setting). The server cannot know, so it renders with `onServer` until the browser takes over.
 */
export function useMediaQuery(query: string, onServer: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => onServer,
  );
}
