import assert from 'node:assert/strict';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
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

const phases = ['preflight', 'navigation', 'selecting', 'copy', 'shutdown'];
const source = readFileSync(new URL('../tools/upstream/download.mjs', import.meta.url), 'utf8');
function isContained(code) {
  const start = code.indexOf('await watchDownload(browserDownloads, async signal => {');
  const end = code.indexOf('}, () => browser.close());');
  const promote = code.indexOf('await rename(partial, output)');
  const inside = code.slice(start, end);
  return start > 0 && end > start && promote > end &&
    ['browser.newContext(', 'page.goto(', 'download.createReadStream()', 'await pipeline(', '{ signal }',
      'return checkedSize(received)'].every(marker => inside.includes(marker)) &&
    !inside.includes('rename(partial, output)');
}
assert.ok(isContained(source));
for (const mutant of [
  source.replace('}, () => browser.close());', '}, () => download.cancel());'),
  source.replace('await rename(partial, output);', '').replace('return checkedSize(received);', 'await rename(partial, output); return checkedSize(received);'),
  source.replace('await watchDownload(browserDownloads, async signal => {', ''),
]) assert.equal(isContained(mutant), false);

// Exhaustively vary the first phase crossing the bound, whether bytes are
// split across files, and success/error of the guarded operation.
let traces = 0;
for (const breach of [null, ...phases]) for (const split of [false, true])
  for (const operationFails of [false, true]) {
    const dir = await mkdtemp(join(tmpdir(), 'mirror-budget-test-'));
    let closes = 0, started = false, promoted = false;
    const chosen = join(dir, 'selected');
    const secondary = join(dir, 'secondary');
    const breachNow = async () => {
      await truncate(chosen, split ? LIMIT / 2 : LIMIT + 1);
      if (split) await truncate(secondary, LIMIT / 2 + 1);
    };
    await writeFile(chosen, 'synthetic');
    await writeFile(secondary, '');
    let abortOp;
    let watchdog;
    try {
      if (breach === 'preflight') await breachNow();
      const promise = watchDownload(dir, async signal => {
        started = true;
        for (const phase of phases.slice(1, 4)) {
          if (phase !== breach) continue;
          await breachNow();
          // The transfer is in progress until the guard aborts it.
          await new Promise((_, reject) => {
            abortOp = () => reject(signal.reason);
            if (signal.aborted) abortOp();
            else signal.addEventListener('abort', abortOp, { once: true });
          });
        }
        if (operationFails) throw new Error('synthetic transfer failure');
        return 9;
      }, async () => {
        closes++;
        if (breach === 'shutdown') await breachNow();
      }, 2).then(value => { promoted = true; return value; });
      const deadline = new Promise((_, reject) => {
        watchdog = setTimeout(() => reject(new Error('fixture timeout')), 2000);
      });
      const result = Promise.race([promise, deadline]);
      if (breach || operationFails) await assert.rejects(result, /storage budget|synthetic transfer failure/);
      else assert.equal(await result, 9);
      assert.equal(started, breach !== 'preflight');
      assert.equal(closes, 1);
      assert.equal(promoted, !breach && !operationFails);
      traces++;
    } finally {
      clearTimeout(watchdog);
      await rm(dir, {recursive: true, force: true});
    }
  }
console.log(`PASS: ${count} size states, ${traces} lifecycle traces; 3 containment wiring mutants rejected`);

// Finite scheduler model: enumerate the two completion orders and the two
// outcomes for each participant. Gates control the production watchdog with
// simulated I/O, including a final clean sample while an earlier one is pending.
function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return {promise, resolve, reject};
}
const flush = () => new Promise(resolve => setImmediate(resolve));
async function checkJoin(guard) {
  let schedules = 0;
  for (const first of ['work', 'sample'])
    for (const workOk of [true, false]) for (const sampleOk of [true, false]) {
      const work = deferred();
      const pending = deferred();
      let calls = 0, closes = 0, outcome;
      const settlements = {
        work: () => workOk ? work.resolve(9) : work.reject(new Error('fixture work failure')),
        sample: () => sampleOk ? pending.resolve() : pending.reject(new Error('fixture sample rejected')),
      };
      const result = guard('fixture', () => work.promise, () => { closes++; }, 60_000,
        () => ++calls === 2 ? pending.promise : Promise.resolve())
        .then(value => { outcome = {value}; }, error => { outcome = {error}; });
      // Let preflight complete and perform start, then release one gate.
      await flush();
      settlements[first]();
      await flush();
      const settledEarly = outcome !== undefined;
      settlements[first === 'work' ? 'sample' : 'work']();
      await result;
      assert.equal(settledEarly, false, `settled with a gate pending: ${first}/${workOk}/${sampleOk}`);
      assert.equal(closes, 1);
      if (workOk && sampleOk) assert.equal(outcome.value, 9);
      else assert.match(outcome.error.message, /fixture (sample rejected|work failure)/);
      schedules++;
    }
  return schedules;
}
const budgetUrl = new URL('../tools/upstream/download-budget.mjs', import.meta.url);
const budgetSource = readFileSync(budgetUrl, 'utf8')
  .replace("'./source.mjs'", JSON.stringify(new URL('./source.mjs', budgetUrl).href));
const schedules = await checkJoin(watchDownload);
let rejectedMutants = 0;
for (const token of ['await monitoring;', ', monitoring]);']) {
  assert.ok(budgetSource.includes(token));
  const mutant = budgetSource.replace(token, token === 'await monitoring;' ? '' : ']);');
  const {watchDownload: mutated} = await import('data:text/javascript,' + encodeURIComponent(mutant));
  await assert.rejects(checkJoin(mutated), /settled with a gate pending/);
  rejectedMutants++;
}
console.log(`PASS: ${schedules} completion schedules; ${rejectedMutants} skipped-join mutants rejected`);
