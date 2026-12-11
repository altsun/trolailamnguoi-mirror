import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alreadyCurrent, mode } from '../tools/workflow-mode.mjs';

const owner = 'altsun/trolailamnguoi-mirror';
const main = 'refs/heads/main';
const refs = [main, 'refs/heads/feature', 'refs/pull/1/merge', 'refs/tags/snapshot-v1', 'refs/tags/../invalid'];
const table = {schedule:'upstream', workflow_dispatch:'upstream'};
const events = ['pull_request', 'pull_request_target', 'push', 'schedule', 'workflow_dispatch', 'release', 'unknown'];
let count = 0;
for (const ref of refs) for (const event of events) for (const repository of [owner, 'fork/mirror'])
  for (const tag of ['', 'snapshot-v1', '../invalid']) for (const paused of [true, false]) {
    const args = {event, ref, repository, tag, releaseDigest: tag ? 'a'.repeat(64) : '', paused};
    const eligible = ref === main && repository === owner;
    if (eligible && event === 'workflow_dispatch' && tag === '../invalid') {
      assert.throws(() => mode(args));
    } else {
      const expected = !eligible ? 'verify-only' : event === 'workflow_dispatch' && tag === 'snapshot-v1'
        ? 'release' : paused ? 'verify-only' : table[event] ?? 'verify-only';
      assert.equal(mode(args), expected);
    }
    count++;
  }

const digest = 'a'.repeat(64), revision = 'b'.repeat(40);
let freshnessStates = 0;
for (const sha256 of [digest, 'c'.repeat(64), undefined])
  for (const build_revision of [revision, 'd'.repeat(40), undefined])
    for (const hasMarker of [true, false]) {
      const marker = hasMarker ? {sha256, build_revision} : undefined;
      assert.equal(alreadyCurrent(marker, digest, revision), hasMarker && sha256 === digest && build_revision === revision);
      freshnessStates++;
    }
assert.equal(alreadyCurrent({sha256: '', build_revision: ''}, '', ''), false);

const config = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
function validWiring(workflow) {
  const [fixtures, publishing] = workflow.split('\n  snapshot:');
  const snapshot = publishing?.split('\n  deploy:')[0] ?? '';
  return [fixtures, snapshot].every(job =>
    job.includes('ref: ${{ github.sha }}') && job.includes('test "$(git rev-parse HEAD)" = "$GITHUB_SHA"')) &&
    fixtures.includes('node tools/workflow-mode.mjs') &&
    !/curl |npm ci|upstream\/download\.mjs|pages: write|id-token: write/.test(fixtures) &&
    !/^  release:/m.test(workflow) && fixtures.includes('release_tag:') &&
    snapshot.includes("if: github.run_attempt == 1 && (needs.verify.outputs.mode == 'upstream' || needs.verify.outputs.mode == 'release')") &&
    snapshot.includes('alreadyCurrent(marker, MIRROR_SHA256, GITHUB_SHA)') &&
    snapshot.includes('dist "$digest" "$GITHUB_SHA"') &&
    workflow.includes("if: github.run_attempt == 1 && needs.snapshot.outputs.publish == 'true'");
}
assert.ok(validWiring(config));
const mutants = [
  config.replace('ref: ${{ github.sha }}', 'ref: main'),
  config.replaceAll(' = "$GITHUB_SHA"', ' = main'),
  config.replace('  workflow_dispatch:', '  release:\n  workflow_dispatch:'),
  config.replace('alreadyCurrent(marker, MIRROR_SHA256, GITHUB_SHA)', 'marker.sha256 === MIRROR_SHA256'),
];
mutants.forEach(mutant => assert.equal(validWiring(mutant), false));
console.log(`PASS: ${count} routing states, ${freshnessStates} freshness states, ${mutants.length} weakened workflow controls rejected`);

// Exercise the shipped shell fragment under Actions' explicit Bash semantics.
const route = config.match(/^      - id: route\n[\s\S]*?^        shell: bash\n        run: \|\n((?: {10}[^\n]*\n)+)/m);
assert.ok(route, 'missing Bash routing step');
const shipped = route[1].replace(/^ {10}/gm, '');
const legacy = 'echo "mode=$(node tools/workflow-mode.mjs)" >> "$GITHUB_OUTPUT"';
const shellCases = [
  ['workflow_dispatch', main, '', false, 'upstream'],
  ['workflow_dispatch', main, 'snapshot-2026-12-11', false, 'release'],
  ['workflow_dispatch', main, 'rollback-2026-12-11', true, 'release'],
  ['workflow_dispatch', main, 'snapshot/2026', false, null],
  ['workflow_dispatch', main, 'a'.repeat(101), false, null],
  ['workflow_dispatch', main, 'snapshot-v1', false, null, ''],
  ['workflow_dispatch', main, 'snapshot-v1', false, null, 'A'.repeat(64)],
  ['workflow_dispatch', main, '', false, null, 'a'.repeat(64)],
  ['schedule', main, '', true, 'verify-only'],
  ['schedule', main, '', 'TRUE', 'verify-only'],
  ['workflow_dispatch', main, 'rollback-2026-12-11', 'TrUe', 'release'],
  ['pull_request', 'refs/pull/1/merge', '', false, 'verify-only'],
  ['push', main, '', false, 'verify-only'],
  ['workflow_dispatch', 'refs/tags/snapshot-v1', 'snapshot-v1', false, 'verify-only'],
];
const temp = mkdtempSync(join(tmpdir(), 'mirror-route-'));
try {
  const output = join(temp, 'github-output');
  function run(body, [event, ref, tag, paused, , digestInput = tag ? 'a'.repeat(64) : '']) {
    writeFileSync(output, 'existing=value\n');
    const result = spawnSync('bash', ['--noprofile', '--norc', '-e', '-o', 'pipefail', '-c', body], {
      cwd: new URL('..', import.meta.url),
      env: {
        PATH: process.env.PATH, GITHUB_OUTPUT: output, GITHUB_REPOSITORY: owner,
        GITHUB_EVENT_NAME: event, GITHUB_REF: ref, MIRROR_RELEASE_TAG: tag,
        MIRROR_PAUSE_UPSTREAM: String(paused), MIRROR_RELEASE_SHA256: digestInput,
      },
      encoding: 'utf8',
    });
    assert.ifError(result.error);
    assert.ok(Number.isInteger(result.status), result.signal ?? 'Bash did not exit normally');
    return [result.status, readFileSync(output, 'utf8')];
  }
  for (const scenario of shellCases) {
    const [status, outputText] = run(shipped, scenario);
    const expected = scenario[4];
    assert.equal(status === 0, expected !== null, JSON.stringify(scenario));
    assert.equal(outputText, 'existing=value\n' + (expected === null ? '' : 'mode=' + expected + '\n'));
  }
  const bad = shellCases.find(scenario => scenario[4] === null);
  assert.deepEqual(run(legacy, bad), [0, 'existing=value\nmode=\n']);
  console.log('PASS: 14 Bash workflow cases; legacy masked-error negative control detected');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
