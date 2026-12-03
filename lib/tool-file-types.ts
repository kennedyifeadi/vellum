import { isToolId, type ToolId } from '@/lib/tool-limits';

// The one list of which files each tool takes, by extension. The tool sheet's file picker
// and the Solutions drop zone both read it. It imports nothing that runs on the server.

const PDF = ['.pdf'];
const COMPRESSIBLE_IMAGES = ['.jpg', '.jpeg', '.png', '.webp'];

export const TOOL_FILE_TYPES: Record<ToolId, readonly string[]> = {
  'merge-pdf': PDF,
  'split-pdf': PDF,
  'lock-pdf': PDF,
  'find-pdf': PDF,
  'compress-pdf': PDF,
  'pdf-to-docx': PDF,
  'image-to-pdf': ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.tif', '.tiff', '.avif', '.bmp'],
  'jpg-to-png': ['.jpg', '.jpeg'],
  'image-compress': COMPRESSIBLE_IMAGES,
  'video-compress': ['.mp4', '.mov', '.avi'],
  'docx-to-pdf': ['.docx', '.doc'],
  'html-to-pdf': ['.html'],
};

// What the file picker takes before a tool is chosen.
const ANY_TOOL_ACCEPT = '.pdf,.docx,.doc,.jpg,.jpeg,.png,.webp,.mp4,.mov,.avi';

// The most likely job for a file comes first: shrinking it, then the other tools for its type.
const SUGGESTION_ORDER: ToolId[] = [
  'compress-pdf',
  'merge-pdf',
  'split-pdf',
  'lock-pdf',
  'find-pdf',
  'pdf-to-docx',
  'image-compress',
  'jpg-to-png',
  'image-to-pdf',
  'video-compress',
  'docx-to-pdf',
  'html-to-pdf',
];

/** The file input's `accept` for a tool, or for every tool when none is chosen yet. */
export function acceptAttribute(toolId: string | null | undefined): string {
  return toolId && isToolId(toolId) ? TOOL_FILE_TYPES[toolId].join(',') : ANY_TOOL_ACCEPT;
}

/** The extension of a file name, lower case with its dot (".pdf"), or "" when it has none. */
export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 && dot < name.length - 1 ? name.slice(dot).toLowerCase() : '';
}

/** The tools that take a file with this name, most likely first; none for an unknown type. */
export function toolsForFile(name: string): ToolId[] {
  const extension = fileExtension(name);
  if (!extension) return [];
  return SUGGESTION_ORDER.filter((tool) => TOOL_FILE_TYPES[tool].includes(extension));
}
