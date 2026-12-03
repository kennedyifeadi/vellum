/** @jest-environment jsdom */
import React from 'react';
import { cleanup, render } from '@testing-library/react';

jest.mock('next/script', () => ({ __esModule: true, default: () => null }));
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));

import SideDrawer from '@/components/dashboard/SideDrawer';

// The file picker's accept list for each tool as it was before it moved to lib/tool-file-types.
const ACCEPT_BY_TOOL: Record<string, string> = {
  'merge-pdf': '.pdf',
  'split-pdf': '.pdf',
  'lock-pdf': '.pdf',
  'find-pdf': '.pdf',
  'compress-pdf': '.pdf',
  'pdf-to-docx': '.pdf',
  'image-to-pdf': '.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.avif,.bmp',
  'jpg-to-png': '.jpg,.jpeg',
  'image-compress': '.jpg,.jpeg,.png,.webp',
  'video-compress': '.mp4,.mov,.avi',
  'docx-to-pdf': '.docx,.doc',
  'html-to-pdf': '.html',
};
const ACCEPT_WITHOUT_TOOL = '.pdf,.docx,.doc,.jpg,.jpeg,.png,.webp,.mp4,.mov,.avi';

beforeEach(() => {
  window.matchMedia = jest.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

function acceptOf(toolId: string | null) {
  render(<SideDrawer isOpen onClose={jest.fn()} file={null} toolId={toolId} />);
  return document.querySelector<HTMLInputElement>('input[type="file"]')?.getAttribute('accept');
}

describe("the tool drawer's file picker", () => {
  it.each(Object.entries(ACCEPT_BY_TOOL))('accepts the same files as before for %s', (toolId, accept) => {
    expect(acceptOf(toolId)).toBe(accept);
  });

  it('accepts the same files as before when no tool is chosen', () => {
    expect(acceptOf(null)).toBe(ACCEPT_WITHOUT_TOOL);
  });
});
