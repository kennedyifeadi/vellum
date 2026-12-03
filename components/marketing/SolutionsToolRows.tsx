import Link from 'next/link';
import { ALL_TOOLS } from '@/lib/tools';
import type { ToolId } from '@/lib/tool-limits';
import { toolLimitSummary } from '@/lib/upload-limits';
import {
  SOLUTIONS_TOOL_DESCRIPTIONS,
  SOLUTIONS_TOOL_GROUPS,
  SOLUTIONS_TOOLS_ID,
  toolPath,
} from '@/lib/solutions-pages';
import ToolVideo from '@/components/marketing/ToolVideo';
import { PRIMARY_PILL } from '@/components/marketing/solutionsStyles';

type ToolLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => void;
type VideoSide = 'left' | 'right';

// The clips alternate sides down the whole page, so a row's side follows its place among all rows.
const ROW_GROUPS = SOLUTIONS_TOOL_GROUPS.map((group, g) => {
  const before = SOLUTIONS_TOOL_GROUPS.slice(0, g).reduce((count, earlier) => count + earlier.tools.length, 0);
  return {
    ...group,
    rows: group.tools.map((id, i) => {
      const videoSide: VideoSide = (before + i) % 2 === 0 ? 'left' : 'right';
      return { id, videoSide };
    }),
  };
});

/** Every tool, grouped by the kind of file it takes, each a row of its clip and what it does. */
export default function SolutionsToolRows({ onToolLinkClick }: { onToolLinkClick: ToolLinkClick }) {
  return (
    <div id={SOLUTIONS_TOOLS_ID} className="mx-auto max-w-[1200px] scroll-mt-24 px-6">
      {ROW_GROUPS.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-24 pt-16 min-[900px]:pt-24">
          <h2 id={`${group.id}-title`} className="flex items-baseline gap-2 text-sm font-semibold tracking-wide text-ink-muted uppercase">
            {group.title}
            <span className="tabular-nums">{group.tools.length}</span>
          </h2>
          {group.rows.map((row) => (
            <ToolRow key={row.id} row={row} onToolLinkClick={onToolLinkClick} />
          ))}
        </section>
      ))}
    </div>
  );
}

type ToolRowProps = { row: { id: ToolId; videoSide: VideoSide }; onToolLinkClick: ToolLinkClick };

function ToolRow({ row, onToolLinkClick }: ToolRowProps) {
  const { id, videoSide } = row;
  const title = ALL_TOOLS.find((tool) => tool.id === id)?.title ?? id;
  const titleId = `${id}-title`;

  return (
    <article
      aria-labelledby={titleId}
      data-tool={id}
      className="grid items-center gap-8 py-12 min-[900px]:grid-cols-12 min-[900px]:gap-12 min-[900px]:py-16"
    >
      <div
        data-video-side={videoSide}
        className={`solutions-row-media min-[900px]:col-span-7 ${videoSide === 'right' ? 'min-[900px]:order-last' : ''}`}
      >
        <ToolVideo toolId={id} />
      </div>
      <div className="solutions-row-text min-[900px]:col-span-5">
        <h3 id={titleId} className="text-[32px] leading-[1.1] font-bold tracking-[-0.03em] text-ink min-[900px]:text-[44px]">
          {title}
        </h3>
        <p className="mt-4 text-lg leading-relaxed text-ink-secondary">{SOLUTIONS_TOOL_DESCRIPTIONS[id]}</p>
        <dl className="mt-6 grid grid-cols-2 gap-6 text-sm">
          <LimitFact label="As a guest" value={toolLimitSummary(id, 'guest')} />
          <LimitFact label="Signed in, on Basic" value={toolLimitSummary(id, 'Basic')} />
        </dl>
        <Link href={toolPath(row.id)} onClick={(e) => onToolLinkClick(e, id)} className={`${PRIMARY_PILL} mt-8`}>
          Open {title}
        </Link>
      </div>
    </article>
  );
}

function LimitFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="mt-1 font-medium text-ink">{value}</dd>
    </div>
  );
}
