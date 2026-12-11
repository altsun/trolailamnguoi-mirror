import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function matchesReviewedProfile(script, workflow) {
  // Deliberately narrow checks on this repo's literal launch and install lines.
  const calls = [...script.matchAll(/chromium\.launch\(([^\n]*)\)/g)];
  const install = workflow.split('\n').filter(line => line.includes('.bin/playwright install'));
  return calls.length === 1 &&
    calls[0][1] === "{ channel: 'chromium', headless: true, chromiumSandbox: true, downloadsPath: browserDownloads }" &&
    install.length === 1 &&
    install[0].trim() === './node_modules/.bin/playwright install --with-deps --no-shell chromium' &&
    !script.includes('--no-sandbox') && !workflow.includes('--no-sandbox');
}

const source = readFileSync(new URL('../tools/upstream/download.mjs', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
const profiles = [
  [source, workflow, true],
  [source.replace("channel: 'chromium', ", ''), workflow, false],
  [source.replace('chromiumSandbox: true', 'chromiumSandbox: false'), workflow, false],
  [source.replace('chromiumSandbox: true', 'chromiumSandbox: true, args: ["--no-sandbox"]'), workflow, false],
  [source, workflow.replace('--no-shell ', ''), false],
  [source, workflow.replace('--no-shell', '--only-shell'), false],
];
for (const [script, config, allowed] of profiles) {
  assert.equal(matchesReviewedProfile(script, config), allowed);
}
console.log('PASS: reviewed sandboxed full Chromium launch; five altered profiles rejected');
