import React from 'react';
import VellumMark, { type VellumMarkCut } from './VellumMark';

// The brand sheet's lockup: the mark at 1.05 times the word's size, 0.32 times its size away.
const MARK_SCALE = 1.05;
const GAP_SCALE = 0.32;

type VellumLockupProps = {
  /** The word's font size in px; the mark and the gap follow from it. */
  fontSize: number;
  cut?: VellumMarkCut;
  className?: string;
};

export default function VellumLockup({ fontSize, cut, className = '' }: VellumLockupProps) {
  return (
    <span
      className={`inline-flex items-center text-ink ${className}`}
      style={{
        fontSize,
        gap: fontSize * GAP_SCALE,
        fontFamily: 'var(--font-geist-sans)',
        fontWeight: 600,
        letterSpacing: '-0.02em',
      }}
    >
      <VellumMark size={fontSize * MARK_SCALE} cut={cut} className="shrink-0" />
      Vellum
    </span>
  );
}
