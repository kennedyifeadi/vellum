/** @jest-environment jsdom */
import React from 'react';
import { TextEncoder } from 'util';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PDFDocument } from 'pdf-lib';
import { BUSY_RETRY_POLICY } from '@/lib/busy-retry';

const mockShowToast = jest.fn();
const mockAddNotification = jest.fn();

jest.mock('@/components/shared/ToolHost', () => ({
  useToolHost: () => ({
    showToast: mockShowToast,
    addNotification: mockAddNotification,
    user: { plan: 'Basic' },
  }),
}));

jest.mock('next/script', () => ({ __esModule: true, default: () => null }));
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

// pdf.js needs a real browser to load; pdf-lib reads the same bytes here, so a file it
// cannot read fails to load as it would in pdf.js.
const mockGetDocument = jest.fn(({ data }: { data: Uint8Array }) => ({
  promise: PDFDocument.load(data).then((doc) => ({ numPages: doc.getPageCount() })),
  destroy: jest.fn(async () => {}),
}));
jest.mock('react-pdf', () => ({
  pdfjs: {
    version: 'test',
    GlobalWorkerOptions: {},
    getDocument: (options: { data: Uint8Array }) => mockGetDocument(options),
  },
}));

import SideDrawer from '../components/dashboard/SideDrawer';

jest.setTimeout(30_000);

// Browsers have TextEncoder; jsdom's test environment does not, and the Lock PDF check needs it.
globalThis.TextEncoder ??= TextEncoder as typeof globalThis.TextEncoder;
// Browsers' Blob has arrayBuffer(); jsdom's does not, and Split PDF's page count reads it.
Blob.prototype.arrayBuffer ??= function (this: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(this);
  });
};

const MOBILE_QUERY = '(max-width: 767px)';

// jsdom has no PointerEvent, and the Event it falls back to drops clientY.
class TestPointerEvent extends MouseEvent {}
(window as unknown as { PointerEvent: typeof TestPointerEvent }).PointerEvent ??= TestPointerEvent;

type FakeAnswer = {
  status?: number;
  headers?: Record<string, string>;
  json?: unknown;
};

function answer({ status = 200, headers = {}, json }: FakeAnswer = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => json ?? {},
    blob: async () => new Blob(['result']),
  };
}

let fetchMock: jest.Mock;

function useLayout(layout: 'mobile' | 'desktop') {
  window.matchMedia = jest.fn((query: string) => ({
    matches: layout === 'mobile' && query === MOBILE_QUERY,
    media: query,
    onchange: null,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })) as unknown as typeof window.matchMedia;
}

function pdf(name = 'report.pdf') {
  return new File(['%PDF-1.7 test'], name, { type: 'application/pdf' });
}

async function pdfWithPages(pages: number, name = 'pages.pdf') {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return new File([new Uint8Array(await doc.save())], name, { type: 'application/pdf' });
}

function renderDrawer(toolId: string | null) {
  return render(<SideDrawer isOpen onClose={jest.fn()} file={null} toolId={toolId} />);
}

function fileInput(container: HTMLElement) {
  const input = container.ownerDocument.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no file input rendered');
  return input;
}

function chooseFiles(container: HTMLElement, files: File[]) {
  fireEvent.change(fileInput(container), { target: { files } });
}

function processButton() {
  return screen.getByRole('button', { name: /Process File|Processing|Waiting for a free slot/ });
}

function toolRequests() {
  return fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/convert/'));
}

function sentForm(index = 0) {
  return toolRequests()[index][1].body as FormData;
}

beforeEach(() => {
  mockGetDocument.mockClear();
  mockShowToast.mockReset();
  mockAddNotification.mockReset();
  fetchMock = jest.fn(async () => answer());
  global.fetch = fetchMock as unknown as typeof fetch;
  URL.createObjectURL = jest.fn(() => 'blob:result');
  URL.revokeObjectURL = jest.fn();
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('SideDrawer at mobile width', () => {
  beforeEach(() => useLayout('mobile'));

  it('opens the file dialog from the Upload File tile', () => {
    const { container } = renderDrawer('compress-pdf');
    const clicked = jest.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});

    fireEvent.click(screen.getByText('Upload File'));

    expect(clicked).toHaveBeenCalledTimes(1);
    expect(clicked.mock.contexts[0]).toBe(fileInput(container));
  });

  it('lists a chosen file and sends it once to the tool route', async () => {
    const { container } = renderDrawer('compress-pdf');
    const file = pdf();

    chooseFiles(container, [file]);
    expect(screen.getByText('report.pdf')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'high' }));
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.any(String), 'success'));
    expect(toolRequests()).toHaveLength(1);
    expect(toolRequests()[0][0]).toBe('/api/convert/compress-pdf');
    expect(sentForm().getAll('pdf')).toEqual([file]);
    expect(sentForm().get('level')).toBe('high');
  });

  it('shows the Lock PDF password fields and enables Process only for a valid, confirmed password', async () => {
    const { container } = renderDrawer('lock-pdf');
    chooseFiles(container, [pdf()]);
    const password = screen.getByPlaceholderText(/At least \d+ characters/);
    const confirm = screen.getByPlaceholderText('Repeat password');

    expect((processButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(password, { target: { value: 'short' } });
    fireEvent.change(confirm, { target: { value: 'short' } });
    expect((processButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(password, { target: { value: 'long enough secret' } });
    expect((processButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(confirm, { target: { value: 'long enough secret' } });
    expect((processButton() as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(processButton());
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('PDF locked successfully!', 'success'));
    expect(toolRequests()).toHaveLength(1);
    expect(toolRequests()[0][0]).toBe('/api/convert/lock-pdf');
    expect(sentForm().get('password')).toBe('long enough secret');
  });

  it('sends the Split PDF page range', async () => {
    const { container } = renderDrawer('split-pdf');
    chooseFiles(container, [pdf()]);
    const [start, end] = screen.getAllByRole('spinbutton');

    fireEvent.change(end, { target: { value: '4' } });
    fireEvent.change(start, { target: { value: '2' } });
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('PDF split successfully!', 'success'));
    expect(toolRequests()).toHaveLength(1);
    expect(toolRequests()[0][0]).toBe('/api/convert/split-pdf');
    expect(sentForm().get('startPage')).toBe('2');
    expect(sentForm().get('endPage')).toBe('4');
    expect(sentForm().get('splitEvery')).toBe('false');
  });

  it('waits for a free slot when the tool is busy, and Cancel stops waiting and keeps the file', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(async () => answer({ status: 503, headers: { 'Retry-After': '30' } }));
    const { container } = renderDrawer('compress-pdf');
    chooseFiles(container, [pdf()]);

    fireEvent.click(processButton());

    expect(await screen.findByText('Waiting for a free slot…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByText('Waiting for a free slot…')).toBeNull());
    await act(async () => {
      jest.advanceTimersByTime(BUSY_RETRY_POLICY.maxTotalWaitMs);
    });
    expect(toolRequests()).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.getByText('report.pdf')).toBeTruthy();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it('goes from full to half, and from half to closed, when dragged down, even while processing', async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const onClose = jest.fn();
    const { container } = render(<SideDrawer isOpen onClose={onClose} file={null} toolId="compress-pdf" />);
    const drag = (by: number) => {
      fireEvent.pointerDown(screen.getByTestId('sheet-drag-handle'), { clientY: 300 });
      fireEvent.pointerMove(window, { clientY: 300 + by });
      fireEvent.pointerUp(window, { clientY: 300 + by });
    };
    chooseFiles(container, [pdf()]);
    fireEvent.click(processButton());
    expect(await screen.findByText('Processing...')).toBeTruthy();

    drag(-120);
    expect(screen.getByTitle('Collapse')).toBeTruthy();
    drag(200);
    expect(screen.getByTitle('Expand')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    drag(200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the Find in PDF matches', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/convert/find-pdf'
        ? answer({
            json: {
              matchCount: 2,
              matches: [
                { page: 3, text: 'invoice', snippet: 'the invoice total' },
                { page: 7, text: 'invoice', snippet: 'a second invoice' },
              ],
              pdfBase64: 'JVBERi0=',
            },
          })
        : answer(),
    );
    const { container } = renderDrawer('find-pdf');
    chooseFiles(container, [pdf()]);
    fireEvent.change(screen.getByPlaceholderText('Word or phrase to find...'), { target: { value: 'invoice' } });

    fireEvent.click(processButton());

    expect(await screen.findByText('Search Results (2)')).toBeTruthy();
    expect(screen.getByText('Page 3')).toBeTruthy();
    expect(screen.getByText('the invoice total')).toBeTruthy();
    expect(screen.getByText('a second invoice')).toBeTruthy();
    expect(toolRequests()).toHaveLength(1);
    expect(sentForm().get('searchTerm')).toBe('invoice');
  });
});

describe('SideDrawer at desktop width', () => {
  beforeEach(() => useLayout('desktop'));

  it('sends a chosen file once to a generic tool route', async () => {
    const { container } = renderDrawer('compress-pdf');
    const clicked = jest.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByText('Upload File'));
    expect(clicked.mock.contexts[0]).toBe(fileInput(container));
    clicked.mockRestore();

    const file = pdf();
    chooseFiles(container, [file]);
    expect(screen.getByText('report.pdf')).toBeTruthy();
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.any(String), 'success'));
    expect(toolRequests()).toHaveLength(1);
    expect(toolRequests()[0][0]).toBe('/api/convert/compress-pdf');
    expect(sentForm().getAll('pdf')).toEqual([file]);
    expect(sentForm().get('level')).toBe('medium');
  });

  it('enables Lock PDF only for a valid, confirmed password and sends it', async () => {
    const { container } = renderDrawer('lock-pdf');
    chooseFiles(container, [pdf()]);
    const password = screen.getByPlaceholderText(/At least \d+ characters/);
    const confirm = screen.getByPlaceholderText('Repeat password');

    fireEvent.change(password, { target: { value: 'short' } });
    fireEvent.change(confirm, { target: { value: 'short' } });
    expect((processButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(password, { target: { value: 'long enough secret' } });
    fireEvent.change(confirm, { target: { value: 'long enough secret' } });
    expect((processButton() as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(processButton());
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('PDF locked successfully!', 'success'));
    expect(toolRequests()).toHaveLength(1);
    expect(toolRequests()[0][0]).toBe('/api/convert/lock-pdf');
    expect(sentForm().get('password')).toBe('long enough secret');
  });
});

function removeFile(name: string) {
  let tile: HTMLElement | null = screen.getByText(name);
  while (tile && !tile.querySelector('button')) tile = tile.parentElement;
  fireEvent.click(tile!.querySelector('button')!);
}

function pageInputs() {
  return screen.getAllByRole('spinbutton') as HTMLInputElement[];
}

describe.each(['mobile', 'desktop'] as const)('Split PDF page range at %s width', (layout) => {
  beforeEach(() => useLayout(layout));

  it("lets the page inputs go up to the chosen PDF's last page", async () => {
    const { container } = renderDrawer('split-pdf');
    chooseFiles(container, [await pdfWithPages(10, 'ten.pdf')]);

    await waitFor(() => expect(pageInputs().map((input) => input.max)).toEqual(['10', '10']));

    const [start, end] = pageInputs();
    fireEvent.change(end, { target: { value: '12' } });
    expect(end.value).toBe('10');
    fireEvent.change(start, { target: { value: '10' } });
    expect(start.value).toBe('10');
  });

  it('forgets the page count when the file is removed, and counts the next one', async () => {
    const { container } = renderDrawer('split-pdf');
    chooseFiles(container, [await pdfWithPages(10, 'ten.pdf')]);
    await waitFor(() => expect(pageInputs()[0].max).toBe('10'));

    removeFile('ten.pdf');
    expect(pageInputs().map((input) => input.max)).toEqual(['', '']);

    chooseFiles(container, [await pdfWithPages(3, 'three.pdf')]);
    await waitFor(() => expect(pageInputs().map((input) => input.max)).toEqual(['3', '3']));
  });

  it("keeps the inputs open and sends the typed range when the PDF can't be counted", async () => {
    const { container } = renderDrawer('split-pdf');
    chooseFiles(container, [pdf('broken.pdf')]);
    await waitFor(() => expect(mockGetDocument).toHaveBeenCalledTimes(1));
    await act(async () => {
      await mockGetDocument.mock.results[0].value.promise.catch(() => {});
    });

    const [start, end] = pageInputs();
    expect([start.max, end.max]).toEqual(['', '']);
    fireEvent.change(end, { target: { value: '7' } });
    fireEvent.change(start, { target: { value: '5' } });
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('PDF split successfully!', 'success'));
    expect(sentForm().get('startPage')).toBe('5');
    expect(sentForm().get('endPage')).toBe('7');
  });
});

const ENABLED_COLOUR = 'bg-brand-strong';
const DISABLED_COLOUR = 'bg-[#f3f4f6]';

function expectLook(button: HTMLElement, expected: 'enabled' | 'disabled') {
  expect((button as HTMLButtonElement).disabled).toBe(expected === 'disabled');
  expect(button.className.includes(ENABLED_COLOUR)).toBe(expected === 'enabled');
  expect(button.className.includes(DISABLED_COLOUR)).toBe(expected === 'disabled');
}

describe('HTML to PDF download name', () => {
  beforeEach(() => useLayout('desktop'));

  async function savedName(headers: Record<string, string>) {
    fetchMock.mockImplementation(async () => answer({ headers }));
    const clicked = jest.spyOn(HTMLAnchorElement.prototype, 'click');
    const { container } = renderDrawer('html-to-pdf');
    chooseFiles(container, [new File(['<p>hi</p>'], 'page.html', { type: 'text/html' })]);
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('HTML converted to PDF successfully!', 'success'));
    return (clicked.mock.contexts.at(-1) as HTMLAnchorElement).download;
  }

  it('saves a non-ASCII name from filename*', async () => {
    const headers = {
      'Content-Disposition': `attachment; filename="R_sum_ _ 2026.pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%E2%80%94%202026.pdf`,
    };

    expect(await savedName(headers)).toBe('Résumé — 2026.pdf');
  });

  it('saves the plain filename when there is no filename*', async () => {
    expect(await savedName({ 'Content-Disposition': 'attachment; filename="example.com.pdf"' })).toBe('example.com.pdf');
  });

  it('saves converted.pdf when the response names no file', async () => {
    expect(await savedName({})).toBe('converted.pdf');
  });
});

describe('JPEG to PNG download name', () => {
  beforeEach(() => useLayout('desktop'));

  const jpeg = (name: string) => new File(['jpeg'], name, { type: 'image/jpeg' });

  async function savedName(files: File[]) {
    fetchMock.mockImplementation(async () => answer());
    const clicked = jest.spyOn(HTMLAnchorElement.prototype, 'click');
    const { container } = renderDrawer('jpg-to-png');
    chooseFiles(container, files);
    fireEvent.click(processButton());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.stringContaining('processed successfully'), 'success'));
    return (clicked.mock.contexts.at(-1) as HTMLAnchorElement).download;
  }

  it.each([
    ['holiday.jpg', 'holiday.png'],
    ['Scan 2026.JPEG', 'Scan 2026.png'],
    ['archive.tar.jpg', 'archive.tar.png'],
  ])('saves one converted %s as %s', async (name, expected) => {
    expect(await savedName([jpeg(name)])).toBe(expected);
  });

  it('still saves several as images.zip', async () => {
    expect(await savedName([jpeg('a.jpg'), jpeg('b.jpg')])).toBe('images.zip');
  });
});

describe.each(['mobile', 'desktop'] as const)('Process button look at %s width', (layout) => {
  beforeEach(() => useLayout(layout));

  it('looks disabled before a tool is chosen', () => {
    const { container } = renderDrawer(null);
    chooseFiles(container, [pdf()]);

    expectLook(processButton(), 'disabled');
  });

  it('looks disabled until a file is chosen', () => {
    const { container } = renderDrawer('compress-pdf');
    expectLook(processButton(), 'disabled');

    chooseFiles(container, [pdf()]);
    expectLook(processButton(), 'enabled');
  });

  it('looks disabled while the Lock PDF password is invalid or unconfirmed', () => {
    const { container } = renderDrawer('lock-pdf');
    chooseFiles(container, [pdf()]);
    const password = screen.getByPlaceholderText(/At least \d+ characters/);
    const confirm = screen.getByPlaceholderText('Repeat password');
    expectLook(processButton(), 'disabled');

    fireEvent.change(password, { target: { value: 'short' } });
    fireEvent.change(confirm, { target: { value: 'short' } });
    expectLook(processButton(), 'disabled');

    fireEvent.change(password, { target: { value: 'long enough secret' } });
    expectLook(processButton(), 'disabled');

    fireEvent.change(confirm, { target: { value: 'long enough secret' } });
    expectLook(processButton(), 'enabled');
  });

  it('looks disabled while a file is processing', async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const { container } = renderDrawer('compress-pdf');
    chooseFiles(container, [pdf()]);

    fireEvent.click(processButton());

    expect(await screen.findByText('Processing...')).toBeTruthy();
    expectLook(processButton(), 'disabled');
  });

  it('looks disabled while a video job waits in the queue', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/convert/video-compress'
        ? answer({ status: 202, json: { jobId: 'job-1', status: 'queued' } })
        : answer({ json: { status: 'queued', position: 2, fileName: 'clip.mp4', originalSize: 1 } }),
    );
    const { container } = renderDrawer('video-compress');
    chooseFiles(container, [new File(['raw video'], 'clip.mp4', { type: 'video/mp4' })]);
    expectLook(processButton(), 'enabled');

    fireEvent.click(processButton());

    expectLook(await screen.findByRole('button', { name: 'Queued (2 ahead)…' }), 'disabled');
  });
});

describe('the drawer header icon', () => {
  beforeEach(() => useLayout('desktop'));

  it.each([
    ['merge-pdf', 'bg-cat-pdf-tint', 'text-cat-pdf'],
    ['image-to-pdf', 'bg-cat-image-tint', 'text-cat-image'],
    ['video-compress', 'bg-cat-video-tint', 'text-cat-video'],
    ['docx-to-pdf', 'bg-cat-doc-tint', 'text-cat-doc'],
  ])("draws %s's icon in its category colours", (toolId, well, icon) => {
    renderDrawer(toolId);

    const iconWell = screen.getByRole('heading', { level: 2 }).parentElement!.previousElementSibling!;
    expect(iconWell.classList).toContain(well);
    expect(iconWell.classList).toContain(icon);
  });
});
