import type { Tool } from '@/lib/tools';

export const SOLUTIONS_PATH = '/solutions';

export const SOLUTIONS_TITLE = 'Solutions | Vellum';

/** The address of a tool's own Solutions page, which opens Solutions with that tool's sheet. */
export const toolPath = (id: string) => `${SOLUTIONS_PATH}/${id}`;

export const toolPageTitle = (tool: Pick<Tool, 'title'>) => `${tool.title} | Vellum`;

export const SOLUTIONS_HERO = {
  title: "Drop a file. We'll take it from there.",
  lede: 'Vellum reads what you give it and shows you what you can do with it. No account needed to start.',
};

/** The id of the part of Solutions that lists every tool. */
export const SOLUTIONS_TOOLS_ID = 'tools';
