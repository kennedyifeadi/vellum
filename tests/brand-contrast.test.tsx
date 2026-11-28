/** @jest-environment jsdom */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { AuthButton } from '@/components/auth/AuthComponents';

afterEach(cleanup);

const ROOT = path.join(__dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const CSS = read('app/globals.css') + read('node_modules/tailwindcss/theme.css');

// WCAG 2's minimum for normal-size text.
const AA_TEXT_CONTRAST = 4.5;

function tokenValue(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(CSS);
  if (!match) throw new Error(`no --${name} token`);
  const value = match[1].trim();
  const reference = /^var\(--([\w-]+)\)$/.exec(value);
  return reference ? tokenValue(reference[1]) : value;
}

type Rgb = [number, number, number];

const fromHex = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);

// OKLCH to linear sRGB (Björn Ottosson's OKLab matrices), clipped to the sRGB gamut.
function linearFromOklch(lightness: number, chroma: number, hueDegrees: number): Rgb {
  const hue = (hueDegrees * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (channel: number) => Math.min(1, Math.max(0, channel));
  return [
    clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function linearRgb(colour: string): Rgb {
  if (colour.startsWith('#')) return fromHex(colour).map(toLinear) as Rgb;
  const oklch = /^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)$/.exec(colour);
  if (!oklch) throw new Error(`cannot read the colour ${colour}`);
  return linearFromOklch(Number(oklch[1]) / 100, Number(oklch[2]), Number(oklch[3]));
}

function luminance(colour: string): number {
  const [r, g, b] = linearRgb(colour);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

const SOURCE_DIRS = ['components/dashboard', 'components/auth', 'app/dashboard', 'app/(auth)'];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(relative);
    return entry.name.endsWith('.tsx') ? [relative] : [];
  });
}

// Each quoted class list that sets white text on the lighter indigo under the same variant.
function whiteOnLightIndigo(source: string): string[] {
  const classLists = source.match(/(["'`])(?:(?!\1)[^\n])*\1/g) ?? [];
  return classLists.filter((classList) => {
    const classes = classList.slice(1, -1).split(/\s+/);
    return classes.some((name) => {
      const variant = /^((?:[\w-]+:)*)bg-\[#6366f1\]$/.exec(name)?.[1];
      return variant !== undefined && classes.includes(`${variant}text-white`);
    });
  });
}

describe('filled brand buttons', () => {
  it('the lighter indigo is below AA for white text, which is why buttons do not fill with it', () => {
    expect(contrast(tokenValue('color-on-brand'), tokenValue('color-brand'))).toBeLessThan(AA_TEXT_CONTRAST);
  });

  it.each(['color-brand-strong', 'color-brand-hover'])('%s meets AA for on-brand text', (fill) => {
    expect(contrast(tokenValue('color-on-brand'), tokenValue(fill))).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });

  it('the sign-in button fills with brand-strong under on-brand text', () => {
    render(<AuthButton>Continue</AuthButton>);
    const classes = screen.getByRole('button', { name: 'Continue' }).classList;

    expect(classes).toContain('bg-brand-strong');
    expect(classes).toContain('hover:bg-brand-hover');
    expect(classes).toContain('text-on-brand');
  });

  it('no dashboard or sign-in page puts white text on the lighter indigo', () => {
    const offenders = SOURCE_DIRS.flatMap(sourceFiles).flatMap((file) =>
      whiteOnLightIndigo(read(file)).map((classList) => `${file}: ${classList}`),
    );

    expect(offenders).toEqual([]);
  });
});
