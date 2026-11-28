import fs from 'fs';
import path from 'path';

export type MarkShape = { tag: string; attributes: Record<string, string> };

const BRAND_DIR = path.join(__dirname, '..', '..', 'public', 'brand');

export const CUT_FILES = { regular: 'vellum-mark.svg', small: 'vellum-mark-small.svg' } as const;
export type Cut = keyof typeof CUT_FILES;

export function shapesOf(svg: Element): MarkShape[] {
  return Array.from(svg.children).map((child) => ({
    tag: child.tagName.toLowerCase(),
    attributes: Object.fromEntries(Array.from(child.attributes).map((attribute) => [attribute.name, attribute.value])),
  }));
}

export function brandSvg(file: string): Element {
  const source = fs.readFileSync(path.join(BRAND_DIR, file), 'utf8');
  return new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
}

/** The cut of the brand mark an <svg> draws, or null when it draws something else. */
export function markCut(svg: Element): Cut | null {
  const drawn = JSON.stringify(shapesOf(svg));
  const cuts = Object.keys(CUT_FILES) as Cut[];
  return cuts.find((cut) => JSON.stringify(shapesOf(brandSvg(CUT_FILES[cut]))) === drawn) ?? null;
}

export function marksIn(container: Element): Element[] {
  return Array.from(container.querySelectorAll('svg')).filter((svg) => markCut(svg) !== null);
}
