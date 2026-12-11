import assert from 'node:assert/strict';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exceedsBudget, watchDownload } from '../tools/upstream/download-budget.mjs';
import { LIMIT } from '../tools/upstream/source.mjs';

let count = 0;
for (const a of [-1, 0, 1, 5, 8, 9, NaN])
  for (const b of [-1, 0, 1, 5, 8, 9, NaN]) {
    const expected = !Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a + b > 8;
    assert.equal(exceedsBudget([a, b], 8), expected);
    count++;
  }

const dir = await mkdtemp(join(tmpdir(), 'mirror-budget-test-'));
let timer;
try {
  const temp = join(dir, 'sample');
  await writeFile(temp, 'synthetic');
  let cancels = 0;
  assert.equal(await watchDownload(dir, Promise.resolve('complete'), () => { cancels++; }), 'complete');
  assert.equal(cancels, 0);
  await truncate(temp, LIMIT + 1);
  const pending = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('watchdog did not cancel')), 1000);
  });
  const rejected = assert.rejects(watchDownload(dir, pending, () => { cancels++; }, 5), /storage budget/);
  await rejected;
  assert.equal(cancels, 1);
} finally {
  clearTimeout(timer);
  await rm(dir, {recursive: true, force: true});
}
console.log(`PASS: ${count} bounded storage decisions; oversized in-flight fixture canceled`);
