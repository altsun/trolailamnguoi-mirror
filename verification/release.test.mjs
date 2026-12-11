import assert from 'node:assert/strict';
import { selectAsset } from '../tools/release-source.mjs';

const path = 'https://github.com/altsun/trolailamnguoi-mirror/releases/download/';
const mk = (tag, id) => ({
  id, tag_name: tag, draft: false, prerelease: false, assets: [{
    name: 'giainen.zip', size: 19520504, state: 'uploaded', digest: 'sha256:' + 'a'.repeat(64),
    browser_download_url: path + tag + '/giainen.zip',
  }],
});
const normal = mk('snapshot-2026-12-11', 10);
const rollback = mk('rollback-2026-12-11', 9);
assert.equal(selectAsset(normal, 'snapshot-2026-12-11').releaseId, 10);
assert.equal(selectAsset(rollback, 'rollback-2026-12-11').url, path + 'rollback-2026-12-11/giainen.zip');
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
  assert.throws(() => selectAsset(copy, 'rollback-2026-12-11'));
}
assert.throws(() => selectAsset(rollback, '../invalid'));
console.log(`PASS: two exact release fixtures and ${mutators.length + 1} invalid event/asset controls`);
