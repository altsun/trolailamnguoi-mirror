import { chromium } from 'playwright';
import { createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { SHARE, FILE, checkedSize, assertDownload, assertShare } from './source.mjs';

const output = process.argv[2];
if (!output) throw new Error('Supply a temporary ZIP destination');
const partial = output + '.partial';
let browser;
try {
  browser = await chromium.launch({ headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const response = await page.goto(SHARE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  assertShare(page.url());
  if (!response?.ok()) throw new Error('Icedrive public share unavailable');
  const file = page.getByText(FILE, { exact: true });
  await file.waitFor({ state: 'visible', timeout: 25000 });
  await file.click({ button: 'right', timeout: 5000 });
  const menu = page.getByText('Download', { exact: true });
  await menu.waitFor({ state: 'visible', timeout: 5000 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    menu.click({ timeout: 5000 }),
  ]);
  assertShare(page.url());
  assertDownload(download.url(), download.suggestedFilename());
  let bytes = 0;
  await pipeline(await download.createReadStream(), new Transform({
    transform(chunk, _, done) {
      try {
        bytes = checkedSize(bytes + chunk.length);
        done(null, chunk);
      } catch (error) {
        done(error);
      }
    },
  }), createWriteStream(partial, { flags: 'wx' }));
  checkedSize(bytes);
  await rename(partial, output);
  console.log(`Received ${bytes} bytes from the public archive UI`);
} finally {
  try {
    await browser?.close();
  } finally {
    await rm(partial, { force: true });
  }
}
