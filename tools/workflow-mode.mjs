import { pathToFileURL } from 'node:url';

const REPO = 'altsun/trolailamnguoi-mirror';
export const validReleaseTag = tag => typeof tag === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(tag);
// GitHub Actions expression string comparisons ignore case.
export const isUpstreamPaused = value => typeof value === 'string' && value.toLowerCase() === 'true';
export const validDigest = digest => typeof digest === 'string' && /^[0-9a-f]{64}$/.test(digest);
export const validRevision = sha => typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha);

export function mode({event, ref, repository, tag = '', releaseDigest = '', paused = false}) {
  if (repository !== REPO || ref !== 'refs/heads/main') return 'verify-only';
  if (event === 'workflow_dispatch' && (tag !== '' || releaseDigest !== '')) {
    if (!validReleaseTag(tag)) throw new Error('Invalid snapshot Release tag');
    if (!validDigest(releaseDigest)) throw new Error('Enter the reviewed ZIP SHA-256 as 64 lowercase hex characters');
    return 'release';
  }
  return !paused && ['push', 'schedule', 'workflow_dispatch'].includes(event) ? 'upstream' : 'verify-only';
}

export function alreadyCurrent(marker, digest, revision) {
  return validDigest(digest) && validRevision(revision) &&
    marker?.sha256 === digest && marker?.build_revision === revision;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_REPOSITORY, MIRROR_RELEASE_TAG, MIRROR_RELEASE_SHA256, MIRROR_PAUSE_UPSTREAM} = process.env;
  console.log(mode({
    event: GITHUB_EVENT_NAME,
    ref: GITHUB_REF,
    repository: GITHUB_REPOSITORY,
    tag: MIRROR_RELEASE_TAG,
    releaseDigest: MIRROR_RELEASE_SHA256,
    paused: isUpstreamPaused(MIRROR_PAUSE_UPSTREAM),
  }));
}
