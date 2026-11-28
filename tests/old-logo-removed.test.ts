import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const OLD_LOGO = 'vellum.png';

const TEXT_FILE = /\.(tsx?|m?js|cjs|json|md|css|html|py|txt|ya?ml)$|^Dockerfile$/;
const SKIPPED_DIRS = new Set(['node_modules', '.next', '.git', '.claude']);

function textFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : textFiles(full);
    return TEXT_FILE.test(entry.name) ? [full] : [];
  });
}

describe('the old raster logo', () => {
  it('is gone from public/', () => {
    expect(fs.existsSync(path.join(ROOT, 'public', OLD_LOGO))).toBe(false);
  });

  it('is referenced nowhere in the repository', () => {
    const referencing = textFiles(ROOT)
      .filter((file) => file !== __filename)
      .filter((file) => fs.readFileSync(file, 'utf8').includes(OLD_LOGO))
      .map((file) => path.relative(ROOT, file));

    expect(referencing).toEqual([]);
  });
});
