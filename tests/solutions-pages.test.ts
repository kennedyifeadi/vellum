import { existsSync } from 'fs';
import path from 'path';
import { ALL_TOOLS } from '@/lib/tools';
import { TOOL_IDS, TOOL_LIMITS } from '@/lib/tool-limits';
import { PLAN_TIERS } from '@/lib/upload-limits';
import { SOLUTIONS_TOOL_DESCRIPTIONS, SOLUTIONS_TOOL_GROUPS, toolVideo } from '@/lib/solutions-pages';

describe("Solutions' tool groups", () => {
  it('list every tool exactly once', () => {
    const listed = SOLUTIONS_TOOL_GROUPS.flatMap((group) => group.tools);
    expect([...listed].sort()).toEqual([...TOOL_IDS].sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("put each tool in its own category's group", () => {
    const groupOf = { pdf: 'pdf-tools', image: 'image-tools', video: 'video-tools', doc: 'document-tools' };
    for (const group of SOLUTIONS_TOOL_GROUPS) {
      for (const id of group.tools) {
        expect(groupOf[ALL_TOOLS.find((tool) => tool.id === id)!.category]).toBe(group.id);
      }
    }
  });

  it('describe every tool', () => {
    for (const id of TOOL_IDS) expect(SOLUTIONS_TOOL_DESCRIPTIONS[id]).toMatch(/\.$/);
  });
});

describe("each tool's clip", () => {
  it.each(TOOL_IDS)('is in public/solutions, with its last-frame poster, for %s', (id) => {
    const { src, poster } = toolVideo(id);
    expect(existsSync(path.join(process.cwd(), 'public', src))).toBe(true);
    expect(existsSync(path.join(process.cwd(), 'public', poster))).toBe(true);
  });
});

describe('the closing line, "larger files on every tool"', () => {
  it('holds: every paid plan takes larger files than a guest on every tool', () => {
    const paidTiers = PLAN_TIERS.filter((tier) => tier !== 'guest');
    for (const id of TOOL_IDS) {
      const { maxBytes } = TOOL_LIMITS[id];
      for (const tier of paidTiers) expect(maxBytes[tier]).toBeGreaterThan(maxBytes.guest);
    }
  });
});
