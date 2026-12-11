import { pathToFileURL } from 'node:url';

export function mode({event, ref, repository, prerelease}) {
  if (repository !== 'altsun/trolailamnguoi-mirror') return 'verify-only';
  if (event === 'release' && prerelease === false && /^refs\/tags\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(ref)) {
    return 'release';
  }
  if (ref === 'refs/heads/main' && ['push', 'schedule', 'workflow_dispatch'].includes(event)) {
    return 'upstream';
  }
  return 'verify-only';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_REPOSITORY, RELEASE_PRERELEASE} = process.env;
  console.log(mode({
    event: GITHUB_EVENT_NAME,
    ref: GITHUB_REF,
    repository: GITHUB_REPOSITORY,
    prerelease: RELEASE_PRERELEASE === 'false' ? false : RELEASE_PRERELEASE,
  }));
}
