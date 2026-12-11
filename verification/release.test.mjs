import assert from 'node:assert/strict';
import { selectAsset } from '../tools/release-source.mjs';

const path = 'https://github.com/altsun/trolailamnguoi-mirror/releases/download/';
const mk = (tag, id) => ({
  action: 'published', repository: {full_name: 'altsun/trolailamnguoi-mirror'},
  release: {id, tag_name: tag, draft: false, prerelease: false, assets: [{
    name: 'giainen.zip', size: 19520504, state: 'uploaded', digest: 'sha256:' + 'a'.repeat(64),
    browser_download_url: path + tag + '/giainen.zip',
  }]},
});
const normal = mk('snapshot-2026-12-11', 10);
const rollback = mk('rollback-2026-12-11', 9);
assert.equal(selectAsset(normal).releaseId, 10);
assert.equal(selectAsset(rollback).url, path + 'rollback-2026-12-11/giainen.zip');
const mutators = [
  e => {e.action = 'unpublished';},
  e => {e.repository.full_name = 'another-owner/trolailamnguoi-mirror';},
  e => {e.release.draft = true;},
  e => {e.release.prerelease = true;},
  e => {e.release.id = 0;},
  e => {e.release.tag_name = '../wrong';},
  e => {e.release.assets = [];},
  e => {e.release.assets.push(e.release.assets[0]);},
  e => {e.release.assets[0].browser_download_url = normal.release.assets[0].browser_download_url;},
  e => {e.release.assets[0].browser_download_url = 'https://example.org/giainen.zip';},
  e => {e.release.assets[0].state = 'new';},
  e => {e.release.assets[0].digest = null;},
  e => {e.release.assets[0].size = 64 * 1024 * 1024 + 1;},
];
for (const mutate of mutators) {
  const copy = structuredClone(rollback);
  mutate(copy);
  assert.throws(() => selectAsset(copy));
}
console.log(`PASS: two exact release fixtures and ${mutators.length} invalid event/asset controls`);
