import { chromium } from 'playwright';
import { createWriteStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { SHARE, FILE, checkedSize, assertDownload, assertShare } from './source.mjs';

import { watchDownload } from './download-budget.mjs';

const output = process.argv[2];
if (!output) throw new Error('Supply a temporary ZIP destination');
const partial = output + '.partial';
const browserDownloads = await mkdtemp(join(tmpdir(), 'mirror-browser-'));
let browser;
let guardOwnsBrowser = false;
let phase = 'launch';
let responseStatus = null;
let jsErrors = 0;
const sameOriginStatuses = new Set();
let transportFailures = 0;
try {
  browser = await chromium.launch({ channel: 'chromium', headless: true, chromiumSandbox: true, downloadsPath: browserDownloads });
  guardOwnsBrowser = true;
  const bytes = await watchDownload(browserDownloads, async signal => {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    // Numbers only: don't dump page text, download links or provider tokens.
    page.on('pageerror', () => { jsErrors++; });
    page.on('requestfailed', request => {
      if (new URL(request.url()).origin === new URL(SHARE).origin) transportFailures++;
    });
    page.on('response', response => {
      if (new URL(response.url()).origin === new URL(SHARE).origin && response.status() >= 400) {
        sameOriginStatuses.add(response.status());
      }
    });
    phase = 'open-share';
    const response = await page.goto(SHARE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    responseStatus = response?.status() ?? null;
    assertShare(page.url());
    if (!response?.ok()) throw new Error('Icedrive public share unavailable');
    phase = 'wait-for-exact-file';
    const file = page.getByText(FILE, { exact: true });
    await file.waitFor({ state: 'visible', timeout: 45000 });
    await file.click({ button: 'right', timeout: 5000 });
    phase = 'wait-for-download-menu';
    const menu = page.getByText('Download', { exact: true });
    await menu.waitFor({ state: 'visible', timeout: 5000 });
    phase = 'wait-for-download';
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      menu.click({ timeout: 5000 }),
    ]);
    assertShare(page.url());
    assertDownload(download.url(), download.suggestedFilename());
    phase = 'validate-and-copy';
    const stream = await download.createReadStream();
    let received = 0;
    await pipeline(stream, new Transform({
      transform(chunk, _, done) {
        try {
          received = checkedSize(received + chunk.length);
          done(null, chunk);
        } catch (error) {
          done(error);
        }
      },
    }), createWriteStream(partial, { flags: 'wx' }), { signal });
    return checkedSize(received);
  }, () => browser.close());
  await rename(partial, output);
  console.log(`Received ${bytes} bytes from the public archive UI`);
} catch {
  throw new Error('Public archive acquisition failed: ' + JSON.stringify({
    phase, responseStatus, jsErrors, transportFailures,
    sameOriginStatuses: [...sameOriginStatuses].sort((a, b) => a - b),
  }));
} finally {
  try {
    if (!guardOwnsBrowser) await browser?.close();
  } finally {
    await Promise.all([rm(partial, { force: true }), rm(browserDownloads, { recursive: true, force: true })]);
  }
}
