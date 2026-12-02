/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';

const mockShowToast = jest.fn();

jest.mock('@/app/dashboard/layout', () => ({
  useDashboard: () => ({ showToast: mockShowToast, refreshData: jest.fn(), user: { name: 'Ada', image: '' } }),
}));

import ProfileTab from '../components/dashboard/ProfileTab';

jest.setTimeout(30_000);

const MB = 1024 * 1024;

function chooseAvatar(file: File) {
  const { container } = render(<ProfileTab />);
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
}

const avatarFile = (size = 16) => new File([new Uint8Array(size)], 'me.png', { type: 'image/png' });

function answerWith(status: number, body: object) {
  global.fetch = jest.fn(async () => ({ ok: status < 400, status, json: async () => body })) as unknown as typeof fetch;
}

async function expectToast(message: string) {
  await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(message, 'error'), { timeout: 10_000 });
}

beforeEach(() => {
  mockShowToast.mockReset();
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

it("shows the server's reason for a refused avatar", async () => {
  answerWith(400, { error: 'The avatar must be a PNG, JPEG or WebP image.' });

  chooseAvatar(avatarFile());

  await expectToast('The avatar must be a PNG, JPEG or WebP image.');
});

it('keeps the generic message for a server failure', async () => {
  answerWith(500, { error: 'Internal Server Error' });

  chooseAvatar(avatarFile());

  await expectToast('Failed to update avatar');
});

it('keeps the generic message when the request fails', async () => {
  global.fetch = jest.fn(async () => {
    throw new TypeError('Failed to fetch');
  }) as unknown as typeof fetch;

  chooseAvatar(avatarFile());

  await expectToast('Error uploading image');
});

it("refuses a file one byte over 3 MB with the server's wording, without sending it", async () => {
  answerWith(200, { image: 'data:image/webp;base64,AAAA' });

  chooseAvatar(avatarFile(3 * MB + 1));

  await expectToast('Image is too large (max 3 MB)');
  expect(global.fetch).not.toHaveBeenCalled();
});

it('sends a file of exactly 3 MB', async () => {
  answerWith(200, { image: 'data:image/webp;base64,AAAA' });

  chooseAvatar(avatarFile(3 * MB));

  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/user/avatar', expect.anything()), { timeout: 10_000 });
});

it('states the 3 MB limit in its help text', () => {
  const { getByText } = render(<ProfileTab />);

  expect(getByText('JPG, PNG or WebP. Max size of 3MB')).toBeTruthy();
});
