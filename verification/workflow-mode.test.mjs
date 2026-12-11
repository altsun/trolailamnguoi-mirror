import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mode } from '../tools/workflow-mode.mjs';

const owner = 'altsun/trolailamnguoi-mirror';
const refs = ['refs/heads/main', 'refs/heads/feature', 'refs/pull/1/merge', 'refs/tags/snapshot-v1', 'refs/tags/../invalid'];
const events = ['pull_request', 'pull_request_target','push','schedule','workflow_dispatch','release','unknown'];
const allowed = new Map([
  ['push|refs/heads/main', 'upstream'],
  ['schedule|refs/heads/main', 'upstream'],
  ['workflow_dispatch|refs/heads/main', 'upstream'],
  ['release|refs/tags/snapshot-v1', 'release'],
]);
let count = 0;
for (const ref of refs) for (const event of events) for (const repository of [owner, 'fork/mirror'])
  for (const prerelease of [false, true, undefined]) {
    const type = allowed.get(event + '|' + ref);
    const expected = repository === owner && (type === 'upstream' || type === 'release' && prerelease === false)
      ? type : 'verify-only';
    assert.equal(mode({event, ref, repository, prerelease}), expected);
    count++;
  }
const config = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
const fixtures = config.split('\n  snapshot:').at(0);
assert.match(fixtures, /node tools\/workflow-mode\.mjs/);
assert.doesNotMatch(fixtures, /curl |npm ci|upstream\/download\.mjs|pages: write|id-token: write/);
assert.ok(config.includes("if: needs.verify.outputs.mode == 'upstream' || needs.verify.outputs.mode == 'release'"));
assert.match(config, /if: needs\.snapshot\.outputs\.publish == 'true'/);
console.log(`PASS: ${count} event/ref/repository cases; fixture job has no download or deploy permission`);
