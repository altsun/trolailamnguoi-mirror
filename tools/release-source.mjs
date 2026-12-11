import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FILE, LIMIT } from './upstream/source.mjs';

const REPO = 'altsun/trolailamnguoi-mirror';

export function selectAsset(event) {
  const release = event?.release;
  if (event?.action !== 'published' || event?.repository?.full_name !== REPO ||
      !release || !Number.isSafeInteger(release.id) || release.id < 1 ||
      release.draft !== false || release.prerelease !== false ||
      typeof release.tag_name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(release.tag_name)) {
    throw new Error('Expected a published stable release event from the mirror repo');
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
  return {url: expected, sha256: a.digest.slice(7), releaseId: release.id};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(selectAsset(JSON.parse(readFileSync(process.argv[2], 'utf8')))));
}
