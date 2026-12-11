import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alreadyCurrent, mode } from '../tools/workflow-mode.mjs';

const owner = 'altsun/trolailamnguoi-mirror';
const main = 'refs/heads/main';
const refs = [main, 'refs/heads/feature', 'refs/pull/1/merge', 'refs/tags/snapshot-v1', 'refs/tags/../invalid'];
const table = {push:'upstream', schedule:'upstream', workflow_dispatch:'upstream'};
const events = ['pull_request', 'pull_request_target', 'push', 'schedule', 'workflow_dispatch', 'release', 'unknown'];
let count = 0;
for (const ref of refs) for (const event of events) for (const repository of [owner, 'fork/mirror'])
  for (const tag of ['', 'snapshot-v1', '../invalid']) for (const paused of [true, false]) {
    const args = {event, ref, repository, tag, paused};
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
    snapshot.includes("if: needs.verify.outputs.mode == 'upstream' || needs.verify.outputs.mode == 'release'") &&
    snapshot.includes('alreadyCurrent(marker, MIRROR_SHA256, GITHUB_SHA)') &&
    snapshot.includes('dist "$digest" "$GITHUB_SHA"') &&
    workflow.includes("if: needs.snapshot.outputs.publish == 'true'");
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
