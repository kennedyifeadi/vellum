/** @jest-environment jsdom */
import React from 'react';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

jest.mock('next/script', () => ({ __esModule: true, default: () => null }));
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import SolutionsToolHost from '@/components/marketing/SolutionsToolHost';
import SolutionsTools from '@/components/marketing/SolutionsTools';

jest.setTimeout(30_000);
// The sheet leaves the page only once its exit animation ends.
configure({ asyncUtilTimeout: 10_000 });

const PDF_SUGGESTIONS = ['Compress PDF', 'Merge PDF', 'Split PDF', 'Lock PDF', 'Find in PDF', 'PDF to DOCX'];

function pdf(name = 'contract.pdf', bytes = 2048) {
  return new File(['%'.repeat(bytes)], name, { type: 'application/pdf' });
}

function renderSolutions() {
  return render(
    <SolutionsToolHost>
      <SolutionsTools initialTool={null} />
    </SolutionsToolHost>,
  );
}

function hero() {
  return screen.getByRole('heading', { level: 1 }).closest('section')!;
}

function fileInput() {
  return within(hero()).getByLabelText('Choose a file') as HTMLInputElement;
}

function choose(file: File) {
  fireEvent.change(fileInput(), { target: { files: [file] } });
}

function suggestions() {
  return within(hero())
    .queryAllByRole('listitem')
    .map((item) => within(item).getByRole('button').textContent);
}

function sheet() {
  return screen.queryByRole('dialog');
}

async function sessionChecked() {
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/auth/me', expect.anything()));
}

beforeEach(() => {
  window.history.replaceState(null, '', '/solutions');
  global.fetch = jest.fn(async () => ({
    ok: false,
    status: 401,
    headers: new Headers(),
    json: async () => ({ error: 'Unauthorized' }),
  })) as unknown as typeof fetch;
  URL.createObjectURL = jest.fn(() => 'blob:file');
  window.matchMedia = jest.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

describe('the drop-zone hero', () => {
  it('suggests the tools for a chosen file, most likely first, with its name, size and format', async () => {
    renderSolutions();
    await sessionChecked();

    choose(pdf('Quarterly report, final version.pdf', 3 * 1024));

    expect(suggestions()).toEqual(PDF_SUGGESTIONS);
    expect(within(hero()).getByText('Quarterly report, final version.pdf')).toBeTruthy();
    expect(within(hero()).getByText('3 KB')).toBeTruthy();
    expect(within(hero()).getByText('PDF')).toBeTruthy();
    expect(within(hero()).getByRole('heading', { name: 'What do you want to do with it?' })).toBeTruthy();
  });

  it("opens the chosen tool's sheet at its own address with the file already in it", async () => {
    renderSolutions();
    await sessionChecked();
    const file = pdf('contract.pdf');
    choose(file);

    fireEvent.click(within(hero()).getByRole('button', { name: 'Lock PDF' }));

    expect(window.location.pathname).toBe('/solutions/lock-pdf');
    const dialog = sheet()!;
    expect(within(dialog).getByRole('heading', { name: 'Lock PDF' })).toBeTruthy();
    expect(within(dialog).getByText('Selected Files (1)')).toBeTruthy();
    expect(within(dialog).getByText('contract.pdf')).toBeTruthy();
    expect(document.title).toBe('Lock PDF | Vellum');
  });

  it('keeps the file after the sheet closes, so another tool can be picked, which gets only that file', async () => {
    renderSolutions();
    await sessionChecked();
    choose(pdf('contract.pdf'));
    fireEvent.click(within(hero()).getByRole('button', { name: 'Lock PDF' }));

    fireEvent.click(within(sheet()!).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(sheet()).toBeNull());

    expect(window.location.pathname).toBe('/solutions');
    expect(suggestions()).toEqual(PDF_SUGGESTIONS);

    fireEvent.click(within(hero()).getByRole('button', { name: 'Merge PDF' }));
    const dialog = sheet()!;
    expect(within(dialog).getByRole('heading', { name: 'Merge PDF' })).toBeTruthy();
    expect(within(dialog).getByText('Selected Files (1)')).toBeTruthy();
  });

  it('gives a fresh sheet with only the new file when the same tool is picked for a different file', async () => {
    renderSolutions();
    await sessionChecked();
    choose(pdf('first.pdf'));
    fireEvent.click(within(hero()).getByRole('button', { name: 'Compress PDF' }));
    fireEvent.click(within(sheet()!).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(sheet()).toBeNull());

    fireEvent.click(within(hero()).getByRole('button', { name: 'Use a different file' }));
    choose(pdf('second.pdf'));
    fireEvent.click(within(hero()).getByRole('button', { name: 'Compress PDF' }));

    const dialog = sheet()!;
    expect(within(dialog).getByText('Selected Files (1)')).toBeTruthy();
    expect(within(dialog).getByText('second.pdf')).toBeTruthy();
    expect(within(dialog).queryByText('first.pdf')).toBeNull();
  });

  it('closes the sheet on Back and keeps the file', async () => {
    renderSolutions();
    await sessionChecked();
    choose(pdf('contract.pdf'));
    fireEvent.click(within(hero()).getByRole('button', { name: 'Split PDF' }));
    expect(sheet()).toBeTruthy();

    act(() => window.history.back());

    await waitFor(() => expect(sheet()).toBeNull());
    expect(window.location.pathname).toBe('/solutions');
    expect(suggestions()).toEqual(PDF_SUGGESTIONS);
  });

  it('goes back to the empty drop zone with "Use a different file", and focus follows', async () => {
    renderSolutions();
    await sessionChecked();
    choose(pdf());

    fireEvent.click(within(hero()).getByRole('button', { name: 'Use a different file' }));

    expect(suggestions()).toEqual([]);
    expect(within(hero()).getByText('Drop a file here')).toBeTruthy();
    expect(document.activeElement).toBe(fileInput());
  });

  it.each([
    ['song.mp3', "Vellum can't work with .mp3 files yet. It takes PDF, Word, images, video and HTML."],
    ['page.htm', "Vellum can't work with .htm files yet. It takes PDF, Word, images, video and HTML."],
    ['README', "Vellum can't work with files without an extension yet. It takes PDF, Word, images, video and HTML."],
  ])('says it cannot use %s, with no tool to pick', async (name, message) => {
    renderSolutions();
    await sessionChecked();

    choose(new File(['x'], name));

    expect(within(hero()).getByText(message)).toBeTruthy();
    expect(suggestions()).toEqual([]);
    expect(within(hero()).getByRole('button', { name: 'Use a different file' })).toBeTruthy();
  });

  it('takes a dropped file like a chosen one, and only the first of several', async () => {
    renderSolutions();
    await sessionChecked();
    const zone = screen.getByTestId('solutions-drop-zone');

    fireEvent.dragOver(zone, { dataTransfer: { files: [], dropEffect: 'none' } });
    expect(within(zone).getByText('Let go to drop it')).toBeTruthy();

    fireEvent.drop(zone, {
      dataTransfer: { files: [new File(['x'], 'holiday.JPG', { type: 'image/jpeg' }), pdf()] },
    });

    expect(suggestions()).toEqual(['Compress Image', 'JPEG to PNG', 'Image to PDF']);
    expect(within(hero()).getByText('holiday.JPG')).toBeTruthy();
  });

  it('goes back to its resting text when a drag leaves it', async () => {
    renderSolutions();
    await sessionChecked();
    const zone = screen.getByTestId('solutions-drop-zone');

    fireEvent.dragEnter(zone, { dataTransfer: { files: [] } });
    fireEvent.dragLeave(zone, { relatedTarget: document.body });

    expect(within(zone).getByText('Drop a file here')).toBeTruthy();
  });

  it('is a real, labelled file input that a keyboard reaches, and moves focus to the question', async () => {
    renderSolutions();
    await sessionChecked();
    const input = fileInput();

    expect(input.type).toBe('file');
    expect(input.multiple).toBe(false);
    expect(input.tabIndex).toBe(0);
    expect(input.disabled).toBe(false);
    expect(input.closest('label')).toBe(screen.getByTestId('solutions-drop-zone'));
    input.focus();
    expect(document.activeElement).toBe(input);

    choose(pdf());

    expect(document.activeElement).toBe(within(hero()).getByRole('heading', { name: 'What do you want to do with it?' }));
  });

  it('links to the tool list', async () => {
    renderSolutions();
    await sessionChecked();

    expect(within(hero()).getByRole('link', { name: 'Or browse all 12 tools' }).getAttribute('href')).toBe('#tools');
  });
});
