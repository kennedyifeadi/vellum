const mockPage = {
  authenticate: jest.fn().mockResolvedValue(undefined),
  goto: jest.fn().mockResolvedValue(null),
};
const mockBrowser = {
  close: jest.fn().mockResolvedValue(undefined),
  process: () => null,
  newPage: jest.fn().mockResolvedValue(mockPage),
};

jest.mock('puppeteer', () => ({
  launch: jest.fn().mockResolvedValue(mockBrowser),
}));

import fs from 'fs';
import http from 'http';
import mammoth from 'mammoth';
import net from 'net';
import path from 'path';
import puppeteer from 'puppeteer';
import { launchBrowser, openRenderPage, type RendererNetwork } from '@/lib/puppeteer/launch';
import { closeBrowser } from '@/lib/puppeteer/lifecycle';
import { convertHtmlToPdf } from '@/lib/html/to-pdf';
import { convertDocxToPdf } from '@/lib/doc/to-pdf';

const launch = puppeteer.launch as jest.Mock;

function launchArgs(): string[] {
  return launch.mock.calls[launch.mock.calls.length - 1][0].args;
}

function proxyPort(): number {
  const proxyServer = launchArgs().find((arg) => arg.startsWith('--proxy-server='));
  if (!proxyServer) throw new Error('Chromium was launched without a proxy');
  return Number(new URL(proxyServer.slice('--proxy-server='.length)).port);
}

function profileDir(): string {
  return launch.mock.calls[launch.mock.calls.length - 1][0].userDataDir;
}

/** Resolves once `dir` is gone: the profile is removed in the background after the browser. */
async function removed(dir: string): Promise<void> {
  while (fs.existsSync(dir)) await new Promise((resolve) => setTimeout(resolve, 20));
}

// Each egress proxy's server by the port it listens on. Whether a proxy has closed is asked of
// its own server: once it frees its port, another listener may take the port and answer a probe.
const proxyServers = new Map<number, http.Server>();
const createServer = http.createServer.bind(http) as (...args: unknown[]) => http.Server;
jest.spyOn(http, 'createServer').mockImplementation(((...args: unknown[]) => {
  const server = createServer(...args);
  server.once('listening', () => proxyServers.set((server.address() as net.AddressInfo).port, server));
  return server;
}) as typeof http.createServer);

function isProxyListening(port: number): boolean {
  const server = proxyServers.get(port);
  if (!server) throw new Error(`no egress proxy was started on port ${port}`);
  return server.listening;
}

/**
 * Listens on `port`, as another process may once the proxy has freed it, until the test
 * ends. Resolves null when something else already holds the port.
 */
function occupy(port: number): Promise<net.Server | null> {
  return new Promise((resolve) => {
    const other = net.createServer((socket) => socket.destroy());
    other.once('error', () => resolve(null));
    other.listen(port, '127.0.0.1', () => resolve(other));
  });
}

function stopListening(server: net.Server | null): Promise<void> {
  return new Promise((resolve) => (server ? server.close(() => resolve()) : resolve()));
}

function isListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.connect({ host: '127.0.0.1', port });
    probe.once('connect', () => {
      probe.destroy();
      resolve(true);
    });
    probe.once('error', () => resolve(false));
  });
}

describe('launchBrowser', () => {
  // CI sets it for the whole suite, since its container runs the tests as root.
  beforeEach(() => {
    delete process.env.CHROMIUM_DISABLE_SANDBOX;
  });

  afterEach(() => {
    delete process.env.CHROMIUM_DISABLE_SANDBOX;
    launch.mockClear();
  });

  /** Launches and closes a browser, and returns the arguments Chromium was given. */
  async function argsOfLaunch(network: RendererNetwork): Promise<string[]> {
    await closeBrowser(await launchBrowser(network));
    return launchArgs();
  }

  it('keeps the Chromium sandbox on by default', async () => {
    const args = await argsOfLaunch('none');
    expect(args).not.toContain('--no-sandbox');
    expect(args).not.toContain('--disable-setuid-sandbox');
  });

  it.each(['false', '1', 'yes', ''])('keeps the sandbox on when CHROMIUM_DISABLE_SANDBOX=%p', async (value) => {
    process.env.CHROMIUM_DISABLE_SANDBOX = value;
    expect(await argsOfLaunch('none')).not.toContain('--no-sandbox');
  });

  it('turns the sandbox off only when CHROMIUM_DISABLE_SANDBOX is "true"', async () => {
    process.env.CHROMIUM_DISABLE_SANDBOX = 'true';
    expect(await argsOfLaunch('none')).toEqual(expect.arrayContaining(['--no-sandbox', '--disable-setuid-sandbox']));
  });

  it('leaves shutdown signals to the server, so renders in progress can finish', async () => {
    await argsOfLaunch('none');
    expect(launch.mock.calls[0][0]).toMatchObject({
      handleSIGTERM: false,
      handleSIGINT: false,
      handleSIGHUP: false,
    });
  });

  describe.each(['public', 'none'] as const)('a browser with %s network access', (network) => {
    it('sends every connection through its own local egress proxy', async () => {
      const browser = await launchBrowser(network);
      try {
        expect(launchArgs()).toEqual(
          expect.arrayContaining([
            `--proxy-server=http://127.0.0.1:${proxyPort()}`,
            '--proxy-bypass-list=<-loopback>',
          ]),
        );
        expect(await isListening(proxyPort())).toBe(true);
      } finally {
        await closeBrowser(browser);
      }
    });

    it('authenticates each page to the proxy and primes the credential, leaving the page blank', async () => {
      mockPage.authenticate.mockClear();
      mockPage.goto.mockClear();
      const browser = await launchBrowser(network);
      try {
        await openRenderPage(browser);
        expect(mockPage.authenticate).toHaveBeenCalledWith({
          username: expect.any(String),
          password: expect.stringMatching(/.{16,}/),
        });
        expect(mockPage.goto.mock.calls.map(([url]) => url)).toEqual(['http://egress-proxy.invalid/', 'about:blank']);
      } finally {
        await closeBrowser(browser);
      }
    });

    it('gives it its own profile, whose preferences allow WebRTC no UDP', async () => {
      const browser = await launchBrowser(network);
      try {
        const preferences = JSON.parse(fs.readFileSync(path.join(profileDir(), 'Default', 'Preferences'), 'utf8'));
        expect(preferences.webrtc.ip_handling_policy).toBe('disable_non_proxied_udp');
      } finally {
        await closeBrowser(browser);
      }
    });

    it('closes the proxy and removes the profile with the browser', async () => {
      const browser = await launchBrowser(network);
      const port = proxyPort();
      const profile = profileDir();

      await closeBrowser(browser);
      const other = await occupy(port);

      try {
        expect(isProxyListening(port)).toBe(false);
      } finally {
        await stopListening(other);
      }
      await removed(profile);
    });

    it('closes the proxy and removes the profile when Chromium fails to launch', async () => {
      launch.mockRejectedValueOnce(new Error('no chromium'));

      await expect(launchBrowser(network)).rejects.toThrow('no chromium');

      expect(isProxyListening(proxyPort())).toBe(false);
      await removed(profileDir());
    });
  });

  it('gives each browser its own proxy and profile', async () => {
    await argsOfLaunch('public');
    const [firstPort, firstProfile] = [proxyPort(), profileDir()];
    await argsOfLaunch('public');
    expect(proxyPort()).not.toBe(firstPort);
    expect(profileDir()).not.toBe(firstProfile);
  });

  // Built and converted once outside any test's timeout: the docx package and mammoth's first
  // conversion are slow on a busy machine.
  let docxBuffer: Buffer;
  beforeAll(async () => {
    const docx = await import('docx');
    docxBuffer = await docx.Packer.toBuffer(
      new docx.Document({ sections: [{ children: [new docx.Paragraph('x')] }] }),
    );
    await mammoth.convertToHtml({ buffer: docxBuffer });
  }, 60_000);

  const renderers: [string, () => Promise<Buffer>][] = [
    ['HTML to PDF', () => convertHtmlToPdf({ htmlContent: '<p>x</p>' })],
    ['DOCX to PDF', () => convertDocxToPdf({ docxBuffer })],
  ];

  describe.each(renderers)('%s', (_name, render) => {
    beforeEach(() => {
      launch.mockResolvedValue({
        ...mockBrowser,
        newPage: jest.fn().mockRejectedValue(new Error('stop after launch')),
      });
    });

    it('launches Chromium behind an egress proxy and closes it when the render fails', async () => {
      await expect(render()).rejects.toThrow('stop after launch');
      expect(isProxyListening(proxyPort())).toBe(false);
    });

    it('launches Chromium sandboxed by default', async () => {
      await expect(render()).rejects.toThrow('stop after launch');
      expect(launchArgs()).not.toContain('--no-sandbox');
    });

    it('honours CHROMIUM_DISABLE_SANDBOX', async () => {
      process.env.CHROMIUM_DISABLE_SANDBOX = 'true';
      await expect(render()).rejects.toThrow('stop after launch');
      expect(launchArgs()).toContain('--no-sandbox');
    });
  });
});
