import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mode } from '../tools/workflow-mode.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const ci = read('.github/workflows/ci.yml'), pages = read('.github/workflows/pages.yml');
const suite = read('verification/run.sh');
const main = 'refs/heads/main', repo = 'altsun/trolailamnguoi-mirror';

// Closed trigger grammar, rejecting extra triggers and indented trigger filters.
const events = yaml => yaml.match(/^on:\n([\s\S]*?)^permissions:/m)?.[1];
function audit(ciYaml, pagesYaml, runner, route = mode) {
  assert.equal(events(ciYaml), '  pull_request:\n  push:\n    branches: [main]\n');
  assert.match(events(pagesYaml) ?? '', /^  workflow_dispatch:\n(?:(?: {4,12}[^\n]*)\n)+  schedule:\n    - cron: '23 3 \* \* 1'[^\n]*\n$/);
  assert.match(ciYaml, /permissions:\n  contents: read\njobs:\n  verify:/);
  assert.deepEqual([...ciYaml.matchAll(/^  (\w+):$/gm)].filter(m => ciYaml.indexOf(m[0], ciYaml.indexOf('jobs:')) !== -1).map(m => m[1]), ['verify']);
  assert.match(ciYaml, /ref: \$\{\{ github.sha \}\}/);
  assert.match(ciYaml, /test "\$\(git rev-parse HEAD\)" = "\$GITHUB_SHA"\n +bash verification\/run\.sh/);
  assert.doesNotMatch(ciYaml, /curl|deploy|upload|npm ci|permissions:\s*write|needs:/);
  assert.match(pagesYaml, /bash verification\/run\.sh/);
  assert.doesNotMatch(pagesYaml, /github\.event_name == 'push'/);
  const commands = runner.trimEnd().split('\n').slice(3);
  assert.equal(commands.length, 9);
  assert.equal(new Set(commands).size, 9);
  assert.ok(commands.every(command => /^(python3|node) verification\/[a-z.-]+\.(py|mjs)$/.test(command)));

  // Exhaustive bounded trigger matrix against the actual JavaScript router.
  let states = 0;
  for (const event of ['pull_request','push','schedule','workflow_dispatch','release'])
    for (const ref of [main,'refs/heads/dev','refs/pull/1/merge','refs/tags/test'])
      for (const repository of [repo,'other/fork'])
        for (const paused of [false,true]) for (const tagged of [false,true]) {
          const eligible = ref === main && repository === repo;
          const expected = (eligible && event === 'workflow_dispatch' && tagged) ? 'release' :
            (eligible && !paused && ['schedule','workflow_dispatch'].includes(event)) ? 'upstream' : 'verify-only';
          const actual = route({event,ref,repository,paused,tag:tagged?'snapshot-v1':'',releaseDigest:tagged?'a'.repeat(64):''});
          assert.equal(actual,expected);
          states++;
        }
  return states;
}
const cases = audit(ci,pages,suite);
const variants = [
  [ci, pages.replace('on:\n','on:\n  pull_request:\n'), suite],
  [ci, pages.replace('on:\n','on:\n  push:\n    branches: [main]\n'), suite],
  [ci.replace('    branches: [main]','    branches: [dev]'),pages,suite],
  [ci.replace('  contents: read','  contents: write'),pages,suite],
  [ci,pages.replace('23 3','24 3'),suite],
  [ci,pages,suite+'curl https://example.invalid\n'],
  [ci,pages,suite,(a)=> a.event === 'push' ? 'upstream' : mode(a)],
];
for (const variant of variants) assert.throws(() => audit(...variant), {name:'AssertionError'});
console.log(`PASS: ${cases} workflow separation states; ${variants.length} negative controls rejected`);
