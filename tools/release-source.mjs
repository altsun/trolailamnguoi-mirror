import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validReleaseTag, validDigest } from './workflow-mode.mjs';
import { FILE, LIMIT } from './upstream/source.mjs';

const REPO = 'altsun/trolailamnguoi-mirror';

export function selectAsset(release, tag, reviewedDigest) {
  if (!validDigest(reviewedDigest)) throw new Error('Missing or invalid reviewed ZIP SHA-256');
  if (!validReleaseTag(tag) || release?.tag_name !== tag ||
      !Number.isSafeInteger(release.id) || release.id < 1 ||
      release.draft !== false || release.prerelease !== false) {
    throw new Error('Expected the exact published stable Release on the mirror repo');
  }
  const expected = `https://github.com/${REPO}/releases/download/${release.tag_name}/${FILE}`;
  const matches = (Array.isArray(release.assets) ? release.assets : []).filter(a => a?.name === FILE);
  if (matches.length !== 1) throw new Error('Expected exactly one backup ZIP on this release');
  const a = matches[0];
  if (a.state !== 'uploaded' || a.browser_download_url !== expected ||
      !Number.isSafeInteger(a.size) || a.size < 1 || a.size > LIMIT ||
      typeof a.digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(a.digest)) {
    throw new Error('Backup asset fails URL, upload state, size or digest validation');
  }
  if (a.digest !== 'sha256:' + reviewedDigest) throw new Error('Release ZIP differs from the reviewed SHA-256');
  return {url: expected, sha256: reviewedDigest, releaseId: release.id};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(selectAsset(JSON.parse(readFileSync(process.argv[2], 'utf8')), process.argv[3], process.argv[4])));
}
