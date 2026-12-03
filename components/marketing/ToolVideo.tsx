"use client";

import { useEffect, useRef } from 'react';
import type { ToolId } from '@/lib/tool-limits';
import { toolVideo } from '@/lib/solutions-pages';
import { usePrefersReducedMotion } from '@/components/shared/usePrefersReducedMotion';

// Loading starts this far before the clip reaches the screen, so it is ready when it plays.
const PRELOAD_MARGIN = '800px 0px';
// How much of the clip is on screen before it plays: this share of it, or of the screen.
const PLAY_SHARE = 0.5;

function playFromStart(video: HTMLVideoElement) {
  video.currentTime = 0;
  video.play().catch((error: unknown) => {
    // Pausing a clip that left the screen interrupts play() (AbortError), and a browser that
    // refuses to autoplay (NotAllowedError) keeps the poster, the clip's last frame.
    if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')) return;
    console.error('A Solutions clip could not play:', error);
  });
}

function isHalfShown(entry: IntersectionObserverEntry) {
  const screen = entry.rootBounds;
  return entry.intersectionRatio >= PLAY_SHARE || (screen !== null && entry.intersectionRect.height >= screen.height * PLAY_SHARE);
}

/**
 * A tool's clip. It plays once, from the start, when half of it is on screen, and holds its last
 * frame; only once it is entirely off screen is it rewound, to play again when it comes back.
 * With reduced motion it never plays and shows its poster, the finished last frame.
 */
export default function ToolVideo({ toolId }: { toolId: ToolId }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const { src, poster } = toolVideo(toolId);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (reducedMotion) {
      if (!video.paused) video.pause();
      // Reloading drops what was played and shows the poster again.
      if (video.readyState > 0) {
        video.preload = 'none';
        video.load();
      }
      return;
    }

    let loaded = false;
    let started = false;
    const load = () => {
      if (loaded) return;
      loaded = true;
      video.preload = 'auto';
      video.load();
    };

    const preloader = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        load();
        preloader.disconnect();
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    const player = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!started && entry.isIntersecting && isHalfShown(entry)) {
          started = true;
          load();
          playFromStart(video);
        } else if (started && !entry.isIntersecting) {
          started = false;
          video.pause();
          video.currentTime = 0;
        }
      },
      { threshold: [0, 0.25, PLAY_SHARE] },
    );
    preloader.observe(video);
    player.observe(video);
    return () => {
      preloader.disconnect();
      player.disconnect();
    };
  }, [reducedMotion]);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      width={960}
      height={720}
      muted
      playsInline
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none block aspect-[4/3] h-auto w-full rounded-[28px] bg-surface"
    />
  );
}
