// Headless Chromium via Playwright. If the browser build that matches the installed
// playwright package is missing, fall back to any Chromium already in the Playwright cache
// (or ADMITRA_CHROMIUM_PATH). Nothing is downloaded at render time.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

function cacheDir() {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== '0') return process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  return path.join(os.homedir(), '.cache', 'ms-playwright');
}

export function findCachedChromium() {
  if (process.env.ADMITRA_CHROMIUM_PATH) return process.env.ADMITRA_CHROMIUM_PATH;
  const dir = cacheDir();
  if (!fs.existsSync(dir)) return null;
  const rev = (n) => Number(n.split('-').pop()) || 0;
  const candidates = [];
  for (const name of fs.readdirSync(dir)) {
    const base = path.join(dir, name);
    if (name.startsWith('chromium_headless_shell-')) {
      for (const sub of ['chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-headless-shell-mac-arm64/chrome-headless-shell', 'chrome-headless-shell-mac-x64/chrome-headless-shell'])
        candidates.push({ p: path.join(base, sub), rank: rev(name) * 10 + 1 });
    } else if (name.startsWith('chromium-')) {
      for (const sub of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome', 'chrome-linux64/chrome'])
        candidates.push({ p: path.join(base, sub), rank: rev(name) * 10 });
    }
  }
  const found = candidates.filter((c) => fs.existsSync(c.p)).sort((a, b) => b.rank - a.rank);
  return found.length ? found[0].p : null;
}

export async function launchBrowser() {
  const { chromium } = await import('playwright');
  try {
    return await chromium.launch();
  } catch (err) {
    const exe = findCachedChromium();
    if (!exe) throw new Error(`Could not start Chromium (${err.message.split('\n')[0]}). Run "npx playwright install chromium" or set ADMITRA_CHROMIUM_PATH.`);
    return chromium.launch({ executablePath: exe });
  }
}

/** Opens a local HTML/SVG file at an exact viewport, waits for fonts (and fit script), saves a PNG. */
export async function screenshotFile(browser, file, png, { width, height, waitForFit = false }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
    await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
    await page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true));
    if (waitForFit) await page.waitForFunction(() => window.__fitDone === true, null, { timeout: 15000 });
    await page.screenshot({ path: png, clip: { x: 0, y: 0, width, height } });
    const info = waitForFit ? await page.evaluate(() => window.__fitResults) : null;
    return { page: null, fit: info };
  } finally {
    await page.close();
  }
}

/** Checks that the bundled Telugu font actually loaded and that conjuncts are shaped. */
export async function fontCheck(browser, posterFile) {
  const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
  try {
    await page.goto(pathToFileURL(posterFile).href, { waitUntil: 'load' });
    return await page.evaluate(async () => {
      await document.fonts.ready;
      const probe = (html) => {
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;font:800 64px "Anek Telugu","Noto Sans Telugu",sans-serif';
        el.innerHTML = html;
        document.body.appendChild(el);
        const w = el.getBoundingClientRect().width;
        el.remove();
        return w;
      };
      const loaded = [...document.fonts].filter((f) => f.status === 'loaded' && /U\+0?C00/i.test(f.unicodeRange)).map((f) => `${f.family.replace(/["']/g, '')} ${f.weight}`);
      return {
        teluguFontLoaded: loaded.length > 0,
        loadedTeluguFaces: [...new Set(loaded)],
        shaping: {
          cluster: probe('<span>క్ష</span>'),
          separate: probe('<span>క</span><span style="display:inline-block">్</span><span style="display:inline-block">ష</span>'),
        },
      };
    });
  } finally {
    await page.close();
  }
}
