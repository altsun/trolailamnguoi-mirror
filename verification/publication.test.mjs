import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { isUpstreamPaused, mode as route } from '../tools/workflow-mode.mjs';

const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
const main = 'refs/heads/main';
const repo = 'altsun/trolailamnguoi-mirror';
const trueCases = [''];
for (const letter of 'true') {
  const next = trueCases.flatMap(prefix => [prefix + letter, prefix + letter.toUpperCase()]);
  trueCases.splice(0, trueCases.length, ...next);
}
const truth = new Set(trueCases);

// Only evaluate this repo's own expressions. The modeled GitHub context is
// restricted to strings and comparisons used by the three tested conditions.
function policy(config) {
  const group = config.match(/^  group: >-\n    \$\{\{([\s\S]*?)\}\}/m)?.[1];
  const jobCondition = name => config.split('\n  ' + name + ':\n')[1]?.match(/^    if: (.*)$/m)?.[1];
  assert.ok(group);
  return [group, jobCondition('snapshot'), jobCondition('deploy')].map(expression => {
    assert.ok(expression);
    return Function('github', 'inputs', 'vars', 'needs', 'format', 'return (' + expression + ')');
  });
}

function check(config, pauseParser = isUpstreamPaused) {
  const [group, snapshot, deploy] = policy(config);
  const format = (template, id) => template.replace('{0}', id);
  let states = 0;
  for (const run_attempt of ['1', '2', '3']) {
    for (const event_name of ['push', 'schedule', 'workflow_dispatch', 'pull_request', 'release', 'unknown']) {
      for (const ref of [main, 'refs/heads/feature', 'refs/tags/snapshot', 'refs/pull/1/merge']) {
        for (const pause of [...truth, 'false', '', ' true', 'true ']) for (const tag of ['', 'snapshot-2026-12-11']) {
          const github = {run_attempt, event_name, ref, run_id: '411'};
          const actual = group(github, {release_tag: tag}, {MIRROR_PAUSE_UPSTREAM: pause.toLowerCase()}, {}, format);
          const expectProduction = run_attempt === '1' && ref === main && (
            event_name === 'workflow_dispatch' && tag !== '' ||
            !truth.has(pause) && ['push', 'schedule', 'workflow_dispatch'].includes(event_name)
          );
          assert.equal(actual, expectProduction ? 'mirror-production' : 'mirror-verify-411');
          const routeMode = route({event: event_name, ref, repository: repo, tag, releaseDigest: tag ? 'a'.repeat(64) : '', paused: pauseParser(pause)});
          if (run_attempt === '1') assert.equal(routeMode !== 'verify-only', expectProduction);
          states++;
        }
      }
    }
    // Include retained outputs from a prior successful job, including publish=true.
    for (const mode of ['', 'verify-only', 'upstream', 'release']) for (const publish of ['', 'false', 'true']) {
      const needs = {verify: {outputs: {mode}}, snapshot: {outputs: {publish}}};
      assert.equal(snapshot({run_attempt}, {}, {}, needs, format), run_attempt === '1' && ['upstream','release'].includes(mode));
      assert.equal(deploy({run_attempt}, {}, {}, needs, format), run_attempt === '1' && publish === 'true');
      states++;
    }
  }
  return states;
}

const mutants = [
  workflow.replace("    if: github.run_attempt == 1 && (needs.verify", "    if: (needs.verify"),
  workflow.replace("    if: github.run_attempt == 1 && needs.snapshot", "    if: needs.snapshot"),
  workflow.replace("vars.MIRROR_PAUSE_UPSTREAM != 'true'", "vars.MIRROR_PAUSE_UPSTREAM != 'disabled'"),
];
const states = check(workflow);
for (const mutant of mutants) assert.throws(() => check(mutant), {name: 'AssertionError'});
assert.throws(() => check(workflow, v => v === 'true'), {name: 'AssertionError'});
console.log(`PASS: ${states} publication states; ${mutants.length + 1} weakened policies rejected`);

// GitHub documents two admission policies: single replaces the pending run;
// max keeps up to 100 pending and rejects new arrivals when full.
function admit(pending, incoming, style) {
  if (style === 'single') return [incoming];
  assert.equal(style, 'max');
  return pending.length < 100 ? [...pending, incoming] : pending;
}
function verifyQueue(config) {
  const concurrency = config.split('\nconcurrency:\n')[1]?.split('\njobs:\n')[0] ?? '';
  assert.match(concurrency, /^  cancel-in-progress: false$/m);
  const style = concurrency.match(/^  queue: (\w+)$/m)?.[1] ?? 'single';
  let cases = 0;
  for (let size = 1; size <= 100; size++) for (let position = 0; position < size; position++) {
    const waiting = Array.from({length: size}, (_, i) => i === position ? 'rollback' : i);
    for (const arrival of ['malformed-tag', 'another-valid-request']) {
      const admitted = admit(waiting, arrival, style);
      assert.deepEqual(admitted.slice(0, size), waiting);
      assert.equal(admitted.length, Math.min(100, size + 1));
      assert.equal(admitted.includes(arrival), size < 100);
      cases++;
    }
  }
  return cases;
}
const queueCases = verifyQueue(workflow);
assert.throws(() => verifyQueue(workflow.replace('  queue: max\n', '')), {name: 'AssertionError'});
console.log(`PASS: ${queueCases} queue states; default replacement policy rejected`);
