import React from 'react';

export type VellumMarkCut = 'regular' | 'small';

// The shapes of public/brand/vellum-mark.svg and vellum-mark-small.svg, copied verbatim;
// tests/vellum-mark.test.tsx fails if they drift from the files.
const CUTS: Record<VellumMarkCut, React.ReactNode> = {
  regular: (
    <>
      <path d="M1.62 7.09Q1.1 5.9 2.4 5.9L4.8 5.9Q6.1 5.9 6.62 7.09L13.08 21.71Q13.6 22.9 12.3 22.9L9.9 22.9Q8.6 22.9 8.08 21.71Z" />
      <path d="M15.66 6.91Q16.1 5.9 17.2 5.9L20 5.9Q21.1 5.9 20.66 6.91L14.67 20.47Q14.23 21.48 13.78 20.47L12.17 16.82Q11.73 15.81 12.17 14.8Z" />
      <rect x="18.6" y="2.2" width="2.2" height="2.2" rx="0.7" />
      <rect x="21.3" y="1.1" width="1.6" height="1.6" rx="0.51" />
    </>
  ),
  small: (
    <>
      <path d="M1.77 6.88Q1.2 5.6 2.6 5.6L4.8 5.6Q6.2 5.6 6.77 6.88L13.13 21.32Q13.7 22.6 12.3 22.6L10.1 22.6Q8.7 22.6 8.13 21.32Z" />
      <path d="M15.72 6.7Q16.2 5.6 17.4 5.6L20 5.6Q21.2 5.6 20.72 6.7L15.22 19.15Q14.74 20.25 14.25 19.15L12.72 15.68Q12.24 14.58 12.72 13.48Z" />
      <rect x="18.5" y="1.5" width="3" height="3" rx="0.96" />
    </>
  ),
};

const SMALL_CUT_MAX_SIZE = 24;

type VellumMarkProps = {
  /** Width and height in px. */
  size: number;
  cut?: VellumMarkCut;
  /** The accessible name. Leave it out when the word "Vellum" is beside the mark. */
  label?: string;
  className?: string;
};

export default function VellumMark({
  size,
  cut = size <= SMALL_CUT_MAX_SIZE ? 'small' : 'regular',
  label,
  className,
}: VellumMarkProps) {
  const accessibility = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      {...accessibility}
    >
      {CUTS[cut]}
    </svg>
  );
}
