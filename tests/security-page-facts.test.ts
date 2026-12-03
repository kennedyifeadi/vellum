import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { FILE_LIFE_CLIP, SECURITY_SECTIONS } from '@/lib/security-page';

const ROOT = path.resolve(__dirname, '..');
const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');
const inPublic = (url: string) => existsSync(path.join(ROOT, 'public', url));

describe("the Security page's pictures", () => {
  it('are in public/security: the clip, its poster and a still for each section', () => {
    expect(inPublic(FILE_LIFE_CLIP.src)).toBe(true);
    expect(inPublic(FILE_LIFE_CLIP.poster)).toBe(true);
    for (const section of SECURITY_SECTIONS) expect(inPublic(section.still)).toBe(true);
  });
});

// The page says these; if the code stops doing them, the page must change with it.
describe("the Security page's claims", () => {
  it('"Word documents are converted with scripts turned off": the render disables JavaScript', () => {
    expect(read('lib/doc/to-pdf.ts')).toMatch(/setJavaScriptEnabled\(false\)/);
  });

  it('"browsers are told to use nothing else": the site sends HSTS', () => {
    expect(read('next.config.ts')).toMatch(/['"]Strict-Transport-Security['"]/);
  });
});
