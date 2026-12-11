import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectAsset } from '../tools/release-source.mjs';

const path = 'https://github.com/altsun/trolailamnguoi-mirror/releases/download/';
const mk = (tag, id) => ({
  id, tag_name: tag, draft: false, prerelease: false, assets: [{
    name: 'giainen.zip', size: 19520504, state: 'uploaded', digest: 'sha256:' + 'a'.repeat(64),
    browser_download_url: path + tag + '/giainen.zip',
  }],
});
const expectedDigest = 'a'.repeat(64);
const normal = mk('snapshot-2026-12-11', 10);
const rollback = mk('rollback-2026-12-11', 9);
assert.equal(selectAsset(normal, 'snapshot-2026-12-11', expectedDigest).releaseId, 10);
assert.equal(selectAsset(rollback, 'rollback-2026-12-11', expectedDigest).url, path + 'rollback-2026-12-11/giainen.zip');
const mutators = [
  e => {e.tag_name = 'snapshot-2026-12-11';},
  e => {e.draft = true;},
  e => {e.prerelease = true;},
  e => {e.id = 0;},
  e => {e.tag_name = '../wrong';},
  e => {e.assets = [];},
  e => {e.assets.push(e.assets[0]);},
  e => {e.assets[0].browser_download_url = normal.assets[0].browser_download_url;},
  e => {e.assets[0].browser_download_url = 'https://example.org/giainen.zip';},
  e => {e.assets[0].state = 'new';},
  e => {e.assets[0].digest = null;},
  e => {e.assets[0].size = 64 * 1024 * 1024 + 1;},
];
for (const mutate of mutators) {
  const copy = structuredClone(rollback);
  mutate(copy);
  assert.throws(() => selectAsset(copy, 'rollback-2026-12-11', expectedDigest));
}
assert.throws(() => selectAsset(rollback, '../invalid', expectedDigest));
console.log(`PASS: two exact release fixtures and ${mutators.length + 1} invalid event/asset controls`);

// Compare operator-reviewed, API-reported and subsequently downloaded bytes.
const wrong = 'b'.repeat(64);
let bindingCases = 0;
for (const reviewed of [expectedDigest, wrong, '', undefined])
  for (const reported of [expectedDigest, wrong, '', undefined])
    for (const downloaded of [expectedDigest, wrong, 'c'.repeat(64)]) {
      const metadata = structuredClone(rollback);
      metadata.assets[0].digest = reported && 'sha256:' + reported;
      let accepted = false;
      try {
        accepted = selectAsset(metadata, rollback.tag_name, reviewed).sha256 === downloaded;
      } catch { /* fail closed */ }
      assert.equal(accepted, Boolean(reviewed) && reviewed === reported && reported === downloaded);
      bindingCases++;
    }
const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
function hasDigestChain(text) {
  // The declared operator input must reach both gates, and the independently
  // pinned digest must be verified after transfer before any build can run.
  const assignment = 'MIRROR_RELEASE_SHA256: '+ '$' + '{{ inputs.release_sha256 }}';
  return text.split(assignment).length === 3 &&
    /release-source\.mjs .*"\$MIRROR_RELEASE_TAG" "\$MIRROR_RELEASE_SHA256"/.test(text) &&
    text.includes('digest=$(jq -r .sha256 /tmp/release-asset.json)') &&
    text.indexOf('echo "$digest  /tmp/giainen.zip" | sha256sum -c -') > text.indexOf('curl -fsSL') &&
    text.indexOf('python3 tools/build.py') > text.indexOf('echo "$digest  /tmp/giainen.zip" | sha256sum -c -');
}
assert.ok(hasDigestChain(workflow));
assert.equal(hasDigestChain(workflow.replace(' | sha256sum -c -', '')), false);
assert.equal(hasDigestChain(workflow.replace(' "$MIRROR_RELEASE_SHA256" >', ' >')), false);
console.log(`PASS: ${bindingCases} reviewed/API/download digest states; two broken wiring controls rejected`);
