import type { Tool } from '@/lib/tools';
import type { ToolId } from '@/lib/tool-limits';

export const SOLUTIONS_PATH = '/solutions';

export const SOLUTIONS_TITLE = 'Solutions | Vellum';

/** The address of a tool's own Solutions page, which opens Solutions with that tool's sheet. */
export const toolPath = (id: string) => `${SOLUTIONS_PATH}/${id}`;

export const toolPageTitle = (tool: Pick<Tool, 'title'>) => `${tool.title} | Vellum`;

export const SOLUTIONS_HERO = {
  title: "Drop a file. We'll take it from there.",
  lede: 'Vellum reads what you give it and shows you what you can do with it. No account needed to start.',
};

// Every paid plan takes larger files on every tool; not every limit is raised (an image's
// megapixels are the same on every plan), so this does not say "every limit".
export const SOLUTIONS_CLOSING = {
  title: 'Need bigger files?',
  lede: 'Basic, Pro and Enterprise take larger files on every tool on this page.',
};

/** The id of the part of Solutions that lists every tool. */
export const SOLUTIONS_TOOLS_ID = 'tools';

export interface SolutionsToolGroup {
  id: string;
  title: string;
  tools: ToolId[];
}

/** The tools in the order Solutions shows them, one group per kind of file. */
export const SOLUTIONS_TOOL_GROUPS: SolutionsToolGroup[] = [
  { id: 'pdf-tools', title: 'PDF tools', tools: ['merge-pdf', 'split-pdf', 'compress-pdf', 'lock-pdf', 'find-pdf'] },
  { id: 'image-tools', title: 'Image tools', tools: ['image-to-pdf', 'jpg-to-png', 'image-compress'] },
  { id: 'video-tools', title: 'Video tools', tools: ['video-compress'] },
  { id: 'document-tools', title: 'Document tools', tools: ['docx-to-pdf', 'pdf-to-docx', 'html-to-pdf'] },
];

/** Solutions' longer line for each tool; the tool list's shorter ones are used elsewhere. */
export const SOLUTIONS_TOOL_DESCRIPTIONS: Record<ToolId, string> = {
  'merge-pdf': 'Put several PDFs together, in the order you choose.',
  'split-pdf': 'Take out the pages you need as their own files.',
  'compress-pdf': 'Make a PDF smaller so it is easier to send.',
  'lock-pdf': 'Add a password. The file is encrypted with AES-256.',
  'find-pdf': 'Search a PDF for a word or phrase and see every match.',
  'image-to-pdf': 'Turn images into one PDF.',
  'jpg-to-png': 'Change JPEG images into PNG.',
  'image-compress': 'Make image files smaller.',
  'video-compress': 'Make a video smaller to share or store.',
  'docx-to-pdf': 'Turn a Word document into a PDF.',
  'pdf-to-docx': 'Turn a PDF into a Word document you can edit.',
  'html-to-pdf': 'Save a web page as a PDF.',
};

/** A tool's 3D clip and the still of its last frame, in public/solutions. */
export const toolVideo = (id: ToolId) => ({ src: `/solutions/${id}.mp4`, poster: `/solutions/${id}.jpg` });
