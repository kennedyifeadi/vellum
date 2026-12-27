import { Fragment } from 'react';
import Link from 'next/link';
import { HOME_TOOL_LIST, HOME_TOOL_LIST_TITLE } from '@/lib/home-page';
import { ALL_TOOLS } from '@/lib/tools';
import { toolPath } from '@/lib/solutions-pages';

const LISTED_TOOLS = HOME_TOOL_LIST.flatMap((id) => ALL_TOOLS.filter((tool) => tool.id === id));

/** Every tool by name, as one run of large links. */
export default function HomeToolList() {
  return (
    <section id="tools" aria-labelledby="tools-title" className="scroll-mt-0 bg-surface px-(--home-edge) pt-[18vh] pb-[20vh]">
      <h2 id="tools-title" className="mb-6 text-[22px] font-semibold tracking-[-0.015em] text-ink">
        {HOME_TOOL_LIST_TITLE}
      </h2>
      <p className="text-[clamp(34px,6vw,104px)] leading-[1.08] font-[620] tracking-[-0.045em] text-pretty text-ink-disabled">
        {LISTED_TOOLS.map((tool, i) => (
          <Fragment key={tool.id}>
            {i > 0 && ', '}
            <Link
              href={toolPath(tool.id)}
              className="text-ink transition-colors hover:text-brand-strong focus-visible:rounded-sm focus-visible:text-brand-strong focus-visible:outline-2 focus-visible:outline-focus-ring min-[821px]:whitespace-nowrap"
            >
              {tool.title}
            </Link>
          </Fragment>
        ))}
      </p>
    </section>
  );
}
