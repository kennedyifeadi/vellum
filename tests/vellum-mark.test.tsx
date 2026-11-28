/** @jest-environment jsdom */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import VellumMark from '@/components/shared/VellumMark';
import VellumLockup from '@/components/shared/VellumLockup';
import { brandSvg, CUT_FILES, markCut, shapesOf, type Cut } from './helpers/vellumMark';

afterEach(cleanup);

const drawnMark = (container: HTMLElement) => container.querySelector('svg') as SVGSVGElement;

describe('VellumMark', () => {
  it.each(Object.entries(CUT_FILES) as [Cut, string][])('draws the %s cut exactly as %s', (cut, file) => {
    const { container } = render(<VellumMark size={48} cut={cut} />);
    const svg = drawnMark(container);
    const source = brandSvg(file);

    expect(shapesOf(svg)).toEqual(shapesOf(source));
    expect(svg.getAttribute('viewBox')).toBe(source.getAttribute('viewBox'));
    expect(svg.getAttribute('fill')).toBe('currentColor');
  });

  it.each([
    [16, 'small'],
    [24, 'small'],
    [25, 'regular'],
    [48, 'regular'],
  ] as const)('at %i px picks the %s cut', (size, cut) => {
    const { container } = render(<VellumMark size={size} />);
    const svg = drawnMark(container);

    expect(markCut(svg)).toBe(cut);
    expect(svg.getAttribute('width')).toBe(String(size));
    expect(svg.getAttribute('height')).toBe(String(size));
  });

  it('draws the cut it is given whatever its size', () => {
    const { container } = render(<VellumMark size={48} cut="small" />);

    expect(markCut(drawnMark(container))).toBe('small');
  });

  it('is hidden from assistive technology without a label', () => {
    const { container } = render(<VellumMark size={24} />);
    const svg = drawnMark(container);

    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is an image named by its label', () => {
    const { container } = render(<VellumMark size={24} label="Vellum" />);

    expect(screen.getByRole('img', { name: 'Vellum' })).toBe(drawnMark(container));
    expect(drawnMark(container).hasAttribute('aria-hidden')).toBe(false);
  });
});

describe('VellumLockup', () => {
  it('sets the mark at 1.05 and the gap at 0.32 times the font size', () => {
    const { container } = render(<VellumLockup fontSize={20} />);
    const lockup = container.firstElementChild as HTMLElement;
    const svg = drawnMark(container);

    expect(lockup.style.fontSize).toBe('20px');
    expect(Number(svg.getAttribute('width'))).toBeCloseTo(21);
    expect(parseFloat(lockup.style.gap)).toBeCloseTo(6.4);
  });

  it('sets the word in Geist SemiBold with -2% tracking', () => {
    const { container } = render(<VellumLockup fontSize={18} />);
    const lockup = container.firstElementChild as HTMLElement;

    expect(lockup.style.fontFamily).toContain('--font-geist-sans');
    expect(lockup.style.fontWeight).toBe('600');
    expect(lockup.style.letterSpacing).toBe('-0.02em');
  });

  it('reads as the word alone, with the mark hidden', () => {
    const { container } = render(<VellumLockup fontSize={18} />);

    expect(container.textContent).toBe('Vellum');
    expect(drawnMark(container).getAttribute('aria-hidden')).toBe('true');
  });

  it('picks the cut from the mark size unless told', () => {
    const regular = render(<VellumLockup fontSize={24} />);
    expect(markCut(drawnMark(regular.container))).toBe('regular');
    cleanup();

    const small = render(<VellumLockup fontSize={24} cut="small" />);
    expect(markCut(drawnMark(small.container))).toBe('small');
  });
});
