"use client";

import { useEffect, useRef } from 'react';
import { useMediaQuery } from '@/components/shared/useMediaQuery';
import { usePrefersReducedMotion } from '@/components/shared/usePrefersReducedMotion';

// Loading starts this far before the clip reaches the screen, so it is ready when it plays.
const PRELOAD_MARGIN = '800px 0px';
// How much of the clip is on screen before it plays: this share of it, or of the screen.
const PLAY_SHARE = 0.5;
// Below the rows' 900px breakpoint a clip is small next to the screen, so it gets less scroll to
// finish in: it starts sooner and plays faster (a 6s clip takes 5s).
const PHONE_QUERY = '(max-width: 899.98px)';
const PHONE_PLAY_SHARE = 0.1;
const PHONE_PLAYBACK_RATE = 1.2;

function playFromStart(video: HTMLVideoElement, rate: number) {
  video.defaultPlaybackRate = rate;
  video.playbackRate = rate;
  video.currentTime = 0;
  video.play().catch((error: unknown) => {
    // Pausing a clip that left the screen interrupts play() (AbortError), and a browser that
    // refuses to autoplay (NotAllowedError) keeps the poster, the clip's last frame.
    if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')) return;
    console.error('A marketing clip could not play:', error);
  });
}

function isShown(entry: IntersectionObserverEntry, share: number) {
  const screen = entry.rootBounds;
  return entry.intersectionRatio >= share || (screen !== null && entry.intersectionRect.height >= screen.height * share);
}

export type ScrollClipProps = {
  src: string;
  /** The clip's last frame, shown before it plays and instead of it with reduced motion. */
  poster: string;
  width: number;
  height: number;
  onTimeUpdate?: React.ReactEventHandler<HTMLVideoElement>;
  onEnded?: React.ReactEventHandler<HTMLVideoElement>;
  /** Called when the clip, gone from the screen, is put back to its start. */
  onRewind?: () => void;
};

/**
 * A silent clip that plays once, from the start, when half of it is on screen (a tenth, faster,
 * on phones), and holds its last frame; only once it is entirely off screen is it rewound, to
 * play again when it comes back.
 * With reduced motion it never plays and shows its poster, the finished last frame.
 */
export default function ScrollClip({ src, poster, width, height, onTimeUpdate, onEnded, onRewind }: ScrollClipProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isPhone = useMediaQuery(PHONE_QUERY, false);
  // Read when a clip starts, so turning the phone neither rebuilds the observers nor restarts a clip.
  const isPhoneRef = useRef(isPhone);
  // Read when the clip is rewound, so a new callback each render doesn't rebuild the observers.
  const onRewindRef = useRef(onRewind);

  useEffect(() => {
    isPhoneRef.current = isPhone;
  }, [isPhone]);

  useEffect(() => {
    onRewindRef.current = onRewind;
  }, [onRewind]);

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
        const phone = isPhoneRef.current;
        if (!started && entry.isIntersecting && isShown(entry, phone ? PHONE_PLAY_SHARE : PLAY_SHARE)) {
          started = true;
          load();
          playFromStart(video, phone ? PHONE_PLAYBACK_RATE : 1);
        } else if (started && !entry.isIntersecting) {
          started = false;
          video.pause();
          video.currentTime = 0;
          onRewindRef.current?.();
        }
      },
      { threshold: [0, PHONE_PLAY_SHARE, 0.25, PLAY_SHARE] },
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
      width={width}
      height={height}
      muted
      playsInline
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      aria-hidden="true"
      tabIndex={-1}
      onTimeUpdate={onTimeUpdate}
      onEnded={onEnded}
      style={{ aspectRatio: `${width} / ${height}` }}
      className="pointer-events-none block h-auto w-full rounded-[28px] bg-surface"
    />
  );
}
