import fs from 'fs';
import os from 'os';
import path from 'path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { Reel } from '../types';
import { dirs, ROOT } from './env';
import { normaliseLoudness } from './ffmpeg';

let bundled: Promise<string> | null = null;
function getBundle(): Promise<string> {
  bundled ??= bundle({ entryPoint: path.join(ROOT, 'src', 'reel-engine', 'composition', 'index.ts') }).catch((e) => {
    bundled = null;
    throw e;
  });
  return bundled;
}

/** Playwright's headless shell renders about 3x faster than desktop Chrome, so use it when it's installed. */
function findHeadlessShell(): string | null {
  const root = path.join(os.homedir(), process.platform === 'win32' ? 'AppData/Local/ms-playwright' : '.cache/ms-playwright');
  if (!fs.existsSync(root)) return null;
  const builds = fs.readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
  for (const build of builds) {
    for (const platform of fs.readdirSync(path.join(root, build))) {
      for (const bin of ['chrome-headless-shell.exe', 'chrome-headless-shell']) {
        const file = path.join(root, build, platform, bin);
        if (fs.existsSync(file)) return file;
      }
    }
  }
  return null;
}

/** Falls back to the Chrome or Edge on this machine; otherwise Remotion fetches its own. */
function findDesktopBrowser(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidates.find((c) => c && fs.existsSync(c)) ?? null;
}

function browserOptions() {
  const shell = findHeadlessShell();
  const browserExecutable = shell ?? findDesktopBrowser();
  return {
    browserExecutable,
    chromeMode: shell || !browserExecutable ? ('headless-shell' as const) : ('chrome-for-testing' as const),
    chromiumOptions: process.platform === 'win32' ? { gl: 'angle' as const } : {},
  };
}

/** Slides share one browser, which closes after a minute without work. Calls must not overlap. */
let shared: ReturnType<typeof openBrowser> | null = null;
let idle: NodeJS.Timeout | undefined;
async function closeShared() {
  const browser = shared;
  shared = null;
  await browser?.then((b) => b.close({ silent: true })).catch(() => {});
}

/** One carousel slide as a PNG. */
export async function renderSlide(inputProps: Record<string, unknown>): Promise<Buffer> {
  const serveUrl = await getBundle();
  const browser = browserOptions();
  clearTimeout(idle);
  shared ??= openBrowser('chrome', browser);
  try {
    const options = { serveUrl, inputProps, ...browser, puppeteerInstance: await shared };
    const composition = await selectComposition({ ...options, id: 'Slide' });
    const { buffer } = await renderStill({ ...options, composition, imageFormat: 'png', output: null });
    if (!buffer) throw new Error('The slide came out empty');
    return buffer;
  } catch (e) {
    await closeShared();
    throw e;
  } finally {
    clearTimeout(idle);
    idle = setTimeout(closeShared, 60_000).unref();
  }
}

export async function renderReel(reel: Reel, baseUrl: string, onProgress: (p: number) => void): Promise<string> {
  const serveUrl = await getBundle();
  const inputProps = { reel, baseUrl };
  const browser = browserOptions();
  const composition = await selectComposition({ serveUrl, id: 'Reel', inputProps, ...browser });

  const name = `${reel.id}-${Date.now()}.mp4`;
  const raw = path.join(dirs.exports, `${name}.raw.mp4`);
  try {
    await renderMedia({
      serveUrl,
      composition,
      inputProps,
      ...browser,
      concurrency: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))),
      codec: 'h264',
      crf: 18,
      pixelFormat: 'yuv420p',
      imageFormat: 'jpeg',
      jpegQuality: 92,
      outputLocation: raw,
      onProgress: ({ progress }) => onProgress(progress),
    });
    await normaliseLoudness(raw, path.join(dirs.exports, name));
  } finally {
    fs.rmSync(raw, { force: true });
  }
  return `/media/exports/${name}`;
}
