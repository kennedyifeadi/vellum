import { TOOL_IDS } from '@/lib/tool-limits';
import { TOOL_FILE_TYPES, acceptAttribute, fileExtension, toolsForFile } from '@/lib/tool-file-types';

const PDF_TOOLS = ['compress-pdf', 'merge-pdf', 'split-pdf', 'lock-pdf', 'find-pdf', 'pdf-to-docx'];
const JPEG_TOOLS = ['image-compress', 'jpg-to-png', 'image-to-pdf'];
const COMPRESSIBLE_IMAGE_TOOLS = ['image-compress', 'image-to-pdf'];

describe('toolsForFile', () => {
  it.each([
    ['report.pdf', PDF_TOOLS],
    ['photo.jpg', JPEG_TOOLS],
    ['photo.jpeg', JPEG_TOOLS],
    ['screenshot.png', COMPRESSIBLE_IMAGE_TOOLS],
    ['banner.webp', COMPRESSIBLE_IMAGE_TOOLS],
    ['animation.gif', ['image-to-pdf']],
    ['scan.tif', ['image-to-pdf']],
    ['scan.tiff', ['image-to-pdf']],
    ['picture.avif', ['image-to-pdf']],
    ['picture.bmp', ['image-to-pdf']],
    ['clip.mp4', ['video-compress']],
    ['clip.mov', ['video-compress']],
    ['clip.avi', ['video-compress']],
    ['letter.docx', ['docx-to-pdf']],
    ['letter.doc', ['docx-to-pdf']],
    ['page.html', ['html-to-pdf']],
  ])('suggests the right tools, in order, for %s', (name, tools) => {
    expect(toolsForFile(name)).toEqual(tools);
  });

  it('reads the extension case-insensitively', () => {
    expect(toolsForFile('SCAN.PDF')).toEqual(PDF_TOOLS);
    expect(toolsForFile('Holiday.JpEg')).toEqual(JPEG_TOOLS);
  });

  it.each([
    ['a name with no extension', 'README'],
    ['a name ending in a dot', 'notes.'],
    ['a hidden file with no extension', '.pdf'],
    ['a double extension it does not take', 'archive.tar.gz'],
    ['a disguised executable', 'invoice.pdf.exe'],
    ['an unknown type', 'song.mp3'],
    ['.htm, which HTML to PDF does not take', 'page.htm'],
    ['an empty name', ''],
  ])('suggests nothing for %s', (_, name) => {
    expect(toolsForFile(name)).toEqual([]);
  });

  it('can suggest every tool, and only tools that take the file', () => {
    const suggested = new Set<string>();
    for (const [tool, extensions] of Object.entries(TOOL_FILE_TYPES)) {
      for (const extension of extensions) {
        const tools = toolsForFile(`file${extension}`);
        expect(tools).toContain(tool);
        tools.forEach((t) => suggested.add(t));
        for (const t of tools) expect(TOOL_FILE_TYPES[t]).toContain(extension);
      }
    }
    expect([...suggested].sort()).toEqual([...TOOL_IDS].sort());
  });
});

describe('fileExtension', () => {
  it('gives the last extension, lower case, or nothing', () => {
    expect(fileExtension('Report.Final.PDF')).toBe('.pdf');
    expect(fileExtension('README')).toBe('');
    expect(fileExtension('.bashrc')).toBe('');
  });
});

describe('acceptAttribute', () => {
  it("lists a tool's extensions, and every tool's main ones when no tool is chosen", () => {
    expect(acceptAttribute('jpg-to-png')).toBe('.jpg,.jpeg');
    expect(acceptAttribute(null)).toBe('.pdf,.docx,.doc,.jpg,.jpeg,.png,.webp,.mp4,.mov,.avi');
    expect(acceptAttribute('')).toBe(acceptAttribute(null));
    expect(acceptAttribute('not-a-tool')).toBe(acceptAttribute(null));
  });
});
