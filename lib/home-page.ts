import { SOLUTIONS_TOOL_GROUPS } from '@/lib/solutions-pages';
import { BYTES_PER_MB, TOOL_LIMITS, type ToolId } from '@/lib/tool-limits';
import { MIN_LOCK_PASSWORD_LENGTH } from '@/lib/pdf/lock-password';
import { VIDEO_RESULT_TTL_HOURS } from '@/lib/video/video-result-ttl';

// The home page's words, in one place. Each fact was checked against the code it describes;
// recheck it there before changing it.

export const HOME_TITLE = 'Vellum | PDF, image and video tools';

export const HOME_DESCRIPTION =
  'Convert, compress, merge, split and protect PDFs, images, videos and documents, with or without an account.';

const guestVideoMb = TOOL_LIMITS['video-compress'].maxBytes.guest / BYTES_PER_MB;

export const HOME_HERO = {
  title: 'The file you have, into the file you need.',
  lede: "Vellum merges, splits, shrinks, converts and locks PDFs, images, videos and Word documents. You don't need an account to start.",
};

export interface HomeTool {
  title: string;
  text: string;
  tools: ToolId[];
}

export const HOME_TOOLS = {
  merge: { title: 'Merge PDF', text: 'Put several PDFs together, in the order you choose.', tools: ['merge-pdf'] },
  split: { title: 'Split PDF', text: 'Take out a run of pages, or give every page its own file.', tools: ['split-pdf'] },
  compress: {
    title: 'Compress PDF and images',
    text: 'When the upload form says the file is too large.',
    tools: ['compress-pdf', 'image-compress'],
  },
  image: { title: 'Image to PDF', text: 'Every photo gets its own page, all in one PDF.', tools: ['image-to-pdf'] },
  video: {
    title: 'Compress Video',
    text: `Make a video small enough to share. Up to ${guestVideoMb} MB without an account.`,
    tools: ['video-compress'],
  },
  // Only Pro and Enterprise list the matches; everyone gets the PDF back with them highlighted.
  find: {
    title: 'Find in PDF',
    text: 'Search a PDF for a word or phrase. Every match comes back highlighted.',
    tools: ['find-pdf'],
  },
  lock: { title: 'Lock PDF', text: 'Set a password and the file is encrypted with AES-256.', tools: ['lock-pdf'] },
} satisfies Record<string, HomeTool>;

export const HOME_CONVERT = {
  title: 'Word to PDF, and back',
  toPdf: { text: 'Send it as a PDF.', tool: 'docx-to-pdf' as ToolId },
  toWord: { text: 'Get it back as a Word file you can edit.', tool: 'pdf-to-docx' as ToolId },
};

export const HOME_LOCK_NOTE = `Passwords need at least ${MIN_LOCK_PASSWORD_LENGTH} characters. We never store them.`;

export const HOME_GONE = {
  title: 'Your files are deleted',
  text: `Without an account, your file is converted and handed back, not stored. Compressed videos wait ${VIDEO_RESULT_TTL_HOURS} hours for you, then they go too.`,
  action: 'What happens to your files',
};

export const HOME_CLOSING = { title: 'Bring a file.', lede: 'All twelve tools work without an account.' };

export const HOME_TOOL_LIST_TITLE = 'Everything Vellum does';

/** Every tool, in the order Solutions shows them. */
export const HOME_TOOL_LIST: ToolId[] = SOLUTIONS_TOOL_GROUPS.flatMap((group) => group.tools);
