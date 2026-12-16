import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readlinkSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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
  const check = `printf '%s  %s\\n' "$digest" "$tmp" | sha256sum -c -`;
  return text.split(assignment).length === 3 &&
    /release-source\.mjs .*"\$MIRROR_RELEASE_TAG" "\$MIRROR_RELEASE_SHA256"/.test(text) &&
    text.includes('digest=$(jq -r .sha256 /tmp/release-asset.json)') &&
    text.includes(check) && text.indexOf(check) > text.indexOf('curl -q -fsSL') &&
    text.indexOf('mv -T -- "$tmp" "$out"') > text.indexOf(check) &&
    text.indexOf('python3 tools/build.py') > text.indexOf('mv -T -- "$tmp" "$out"');
}
assert.ok(hasDigestChain(workflow));
assert.equal(hasDigestChain(workflow.replace(' | sha256sum -c -', '')), false);
assert.equal(hasDigestChain(workflow.replace(' "$MIRROR_RELEASE_SHA256" >', ' >')), false);
console.log(`PASS: ${bindingCases} reviewed/API/download digest states; two broken wiring controls rejected`);

// Execute the actual Release/rollback workflow step, not a rewritten download
// algorithm. Relocate only the fixed /tmp paths to an isolated fixture dir.
const step = workflow.split('      - name: Pick explicitly uploaded Release asset\n')[1]
  ?.split('      - name: Validate and build snapshot\n')[0];
assert.ok(step);
assert.match(step, /if: needs\.verify\.outputs\.mode == 'release'\n        shell: bash\n        run: \|\n/);
const body = step.split('        run: |\n')[1].trimEnd().split('\n')
  .map(line => { assert.ok(line.startsWith('          ')); return line.slice(10); }).join('\n');
const root = mkdtempSync(join(tmpdir(), 'mirror-release-'));
const bin = join(root, 'bin');
const limit = 64 * 1024 * 1024;
const repoRoot = fileURLToPath(new URL('../', import.meta.url));
const bytes = Buffer.from('release fixture\n');
const hash = data => createHash('sha256').update(data).digest('hex');
// GNU sha256sum in the shipped step is checked against independently generated
// known synthetic payloads, including a sparse all-zero file of exactly B bytes.
const exactHash = createHash('sha256');
for (let i = 0; i < 64; i++) exactHash.update(Buffer.alloc(1024 * 1024));
const digests = {small: hash(bytes), exact: exactHash.digest('hex'), empty: hash(Buffer.alloc(0))};

const ghStub = `#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('node:fs');
const expected = 'repos/altsun/trolailamnguoi-mirror/releases/tags/' + process.env.MIRROR_RELEASE_TAG;
assert.deepEqual(process.argv.slice(2), ['api', '--method', 'GET', expected]);
process.stdout.write(fs.readFileSync(process.env.FIX_METADATA));
`;
const curlStub = `#!/usr/bin/env node
const fs = require('node:fs');
const a = process.argv.slice(2), at = key => a[a.indexOf(key)+1];
const expected = ['-q', '-fsSL', '--proto', '=https', '--proto-redir', '=https',
  '--max-redirs', '4', '--max-time', '90', '--max-filesize', '67108864',
  '--output', at('--output'), '--write-out', '%{http_code}', '--', process.env.FIX_URL];
if (JSON.stringify(a) !== JSON.stringify(expected)) {
  process.stderr.write('transport-policy\\n'); process.exit(97);
}
const fd = fs.openSync(at('--output'), 'w');
const kind = process.env.FIX_KIND;
if (kind === 'probe') {
  const byte = Buffer.from('x');
  fs.writeSync(fd, byte, 0, 1, 67108863);
  try { fs.writeSync(fd, byte, 0, 1, 67108864); }
  catch (e) {
    process.stderr.write('kernel:' + e.code + ':' + fs.fstatSync(fd).size + '\\n');
    process.exit(74);
  }
  process.stderr.write('uncapped:' + fs.fstatSync(fd).size + '\\n');
} else if (kind === 'exact') fs.ftruncateSync(fd, 67108864);
else if (kind === 'small') fs.writeSync(fd, 'release fixture\\n');
else if (kind !== 'empty') throw Error('unknown fixture');
fs.closeSync(fd);
process.stderr.write('transfer:' + kind + '\\n');
process.stdout.write(process.env.FIX_CODE);
process.exit(Number(process.env.FIX_EXIT));
`;

try {
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), ghStub, {mode: 0o755});
  writeFileSync(join(bin, 'curl'), curlStub, {mode: 0o755});
  function observe(script, tag, fixture, posix = false) {
    const dir = mkdtempSync(join(root, 'case-'));
    const out = join(dir, 'giainen.zip');
    const metadata = mk(fixture.otherTag ?? tag, 10);
    const reviewed = digests[fixture.reviewed ?? fixture.kind] ?? digests.small;
    metadata.assets[0].digest = 'sha256:' + (fixture.reported ?? reviewed);
    metadata.assets[0].size = fixture.advertisedSize ?? (fixture.kind === 'exact' ? limit : bytes.length);
    const meta = join(dir, 'metadata.json');
    writeFileSync(meta, JSON.stringify(metadata));
    if (fixture.present === 'file') writeFileSync(out, 'original');
    if (fixture.present === 'symlink') symlinkSync(join(dir, 'absent'), out);
    const r = spawnSync('bash', ['-c', (fixture.lowLimit ? 'ulimit -f 1024 || exit 99\n' : '') +
      script.replaceAll('/tmp/', dir + '/')], {
      cwd: repoRoot,
      env: {PATH: bin + delimiter + process.env.PATH,
        ...(posix ? {POSIXLY_CORRECT: '1'} : {}),
        GH_TOKEN: 'synthetic-token', MIRROR_RELEASE_TAG: tag, MIRROR_RELEASE_SHA256: reviewed,
        FIX_METADATA: meta, FIX_URL: path + tag + '/giainen.zip',
        FIX_KIND: fixture.kind, FIX_CODE: fixture.code ?? '200', FIX_EXIT: String(fixture.exit ?? 0)},
      timeout: 15000,
    });
    assert.equal(r.error, undefined);
    assert.equal(r.signal, null);
    const files = readdirSync(dir);
    assert.ok(!files.some(name => name.includes('.part.')), 'partial file leaked');
    if (fixture.present === 'file') assert.equal(readFileSync(out, 'utf8'), 'original');
    if (fixture.present === 'symlink') assert.equal(readlinkSync(out), join(dir, 'absent'));
    const exposed = !fixture.present && files.includes('giainen.zip');
    const result = {ok: r.status === 0, exposed, stderr: r.stderr.toString(),
      stdout: r.stdout.toString(), status: r.status};
    if (exposed) result.size = statSync(out).size;
    rmSync(dir, {recursive: true, force: true});
    return result;
  }

  // Explicit known-answer cases: observed byte counts and acceptance are not
  // computed with selectAsset or the shell's predicates.
  const fixtures = [
    {name:'small valid', kind:'small', accept:true, size:bytes.length, witness:'transfer:small'},
    {name:'exact ceiling', kind:'exact', accept:true, size:67108864, witness:'transfer:exact'},
    {name:'one byte beyond ceiling without Content-Length', kind:'probe', accept:false, witness:'kernel:EFBIG:67108864'},
    {name:'empty even with matching hash', kind:'empty', accept:false, witness:'transfer:empty'},
    {name:'partial HTTP response with matching hash', kind:'small', code:'206', accept:false, witness:'transfer:small'},
    {name:'unfinished redirect with matching hash', kind:'small', code:'302', accept:false, witness:'transfer:small'},
    {name:'curl error after matching bytes', kind:'small', exit:28, accept:false, witness:'transfer:small'},
    {name:'download differs from reviewed/API hash', kind:'small', reviewed:'exact', accept:false, witness:'FAILED'},
    {name:'API digest differs from review', kind:'small', reported:wrong, accept:false, witness:'differs from the reviewed SHA-256', noTransfer:true},
    {name:'different Release returned', kind:'small', otherTag:'different-tag', accept:false, witness:'exact published stable Release', noTransfer:true},
    {name:'oversized advertised asset', kind:'small', advertisedSize:67108865, accept:false, witness:'size or digest validation', noTransfer:true},
    {name:'existing output', kind:'small', present:'file', accept:false, noTransfer:true},
    {name:'dangling output symlink', kind:'small', present:'symlink', accept:false, noTransfer:true},
  ];
  let states = 0;
  for (const tag of [normal.tag_name, rollback.tag_name]) for (const posix of [false, true]) {
    for (const f of fixtures) {
      const r = observe(body, tag, f, posix);
      assert.equal(r.ok, f.accept, f.name + ': ' + r.stderr);
      assert.equal(r.exposed, f.accept, f.name);
      if (f.accept) assert.equal(r.size, f.size, f.name);
      if (f.witness) assert.ok((r.stderr + r.stdout).includes(f.witness), f.name + ': ' + r.stderr + r.stdout);
      if (f.noTransfer) assert.doesNotMatch(r.stderr, /transfer:|kernel:|uncapped:|transport-policy/);
      states++;
    }
    if (!posix) {
      const r = observe(body, tag, {kind:'small', lowLimit:true});
      assert.equal(r.ok, false);
      assert.equal(r.exposed, false);
      assert.match(r.stderr, /ulimit:.*cannot modify limit/);
      assert.doesNotMatch(r.stderr, /transfer:|kernel:|uncapped:|transport-policy/);
      states++;
    }
  }

  // Directed counterexamples with witnesses, not mere nonzero exit codes.
  const fixturesByName = name => fixtures.find(f => f.name === name);
  function mutate(from, to) {
    const mutant = body.replace(from, to);
    assert.notEqual(mutant, body);
    return mutant;
  }
  for (const tag of [normal.tag_name, rollback.tag_name]) {
    const over = fixturesByName('one byte beyond ceiling without Content-Length');
    for (const [from, to] of [
      ['ulimit -f 65536 || exit 1', ':'],
      ['ulimit -f 65536 || exit 1', 'ulimit -f 65537 || exit 1'],
    ]) {
      const r = observe(mutate(from, to), tag, over);
      assert.match(r.stderr, /uncapped:67108865/);
      assert.equal(r.ok, false); // final size guard alone cannot prevent disk growth
      assert.equal(r.exposed, false);
    }
    const low = observe(mutate('ulimit -f 65536', 'ulimit -f 65535'), tag, fixturesByName('exact ceiling'));
    assert.equal(low.ok, false); // known-valid boundary is no longer writable
    assert.equal(low.exposed, false);
    const noDigest = observe(mutate(' | sha256sum -c -', ''), tag, fixturesByName('download differs from reviewed/API hash'));
    assert.equal(noDigest.ok, true);
    assert.equal(noDigest.exposed, true);
    const noSize = observe(mutate('(( size > 0 && size <= 67108864 )) || exit 1', ':'), tag, fixturesByName('empty even with matching hash'));
    assert.equal(noSize.ok, true);
    assert.equal(noSize.size, 0);
    const noStatus = observe(mutate('[[ "$code" == 200 ]] || exit 1', ':'), tag, fixturesByName('partial HTTP response with matching hash'));
    assert.equal(noStatus.ok, true);
    assert.equal(noStatus.exposed, true);
    const redirect = observe(mutate("--proto-redir '=https'", "--proto-redir '=http,https'"), tag, fixturesByName('small valid'));
    assert.equal(redirect.status, 97);
    assert.match(redirect.stderr, /transport-policy/);
    const curlrc = observe(mutate('curl -q -fsSL', 'curl -fsSL'), tag, fixturesByName('small valid'));
    assert.equal(curlrc.status, 97);
    assert.match(curlrc.stderr, /transport-policy/);
    const posixUnits = observe(mutate('set +o posix', ':'), tag, fixturesByName('exact ceiling'), true);
    assert.equal(posixUnits.ok, false);
    assert.equal(posixUnits.exposed, false);
    const ignoredSetup = observe(mutate('ulimit -f 65536 || exit 1', 'ulimit -f 65536 || true'), tag, {kind:'small', lowLimit:true});
    assert.equal(ignoredSetup.ok, true);
    assert.match(ignoredSetup.stderr, /transfer:small/);
    assert.equal(ignoredSetup.exposed, true);
  }
  console.log(`PASS: ${states} executed Release/rollback shell cases; 10 targeted mutants detected per tag`);
  console.log('PASS: Linux kernel EFBIG at 67108864; real SHA-256, no exposed or partial ZIP on failed cases');
  console.log('LIMIT: gh/curl are synthetic; exact HTTPS arguments checked, no TLS/live GitHub transfer.');
} finally {
  rmSync(root, {recursive:true,force:true});
}

// Formal abstraction (see verification/release-disk-budget.md). Exhaust all
// reachable states, including arbitrarily many writes via a finite fixpoint.
// B=4 is a small-model bound, not a claim of exhaustive 64 MiB execution.
function explore({cap = 4, requireSetup = true, requireDigest = true, requireSize = true} = {}) {
  const B = 4;
  const initial = {phase:'start', size:0, setup:false, http:0, match:false, cause:''};
  const next = (s, phase, changes = {}) => ({...s, ...changes, phase});
  function successors(s) {
    switch (s.phase) {
      case 'start':
        return [next(s, 'writing', {setup:true}), next(s, requireSetup ? 'failed' : 'writing', {cause:'setup'})];
      case 'writing': {
        const states = [next(s, 'failed', {cause:'transport'}), next(s, 'received', {http:200}),
          next(s, 'received', {http:206}), next(s, 'received', {http:302})];
        // A failed crossing may leave the file at the limit before cleanup.
        for (let n = 1; n <= B + 1; n++) {
          const end = s.size + n;
          states.push(next(s, end > cap ? 'failed' : 'writing', {size:Math.min(end, cap), cause:end > cap ? 'overflow' : ''}));
        }
        return states;
      }
      case 'received':
        if (s.http !== 200) return [next(s, 'failed', {cause:'http'})];
        if (requireSize && s.size === 0) return [next(s, 'failed', {cause:'empty'})];
        return [next(s, 'checked', {match:true}), next(s, requireDigest ? 'failed' : 'checked', {cause:'digest'})];
      case 'checked':
        return [next(s, 'promoted')];
      default:
        return [];
    }
  }
  const key = s => JSON.stringify(s);
  const pending = [initial], seen = new Map([[key(initial), null]]);
  const witnesses = new Set();
  let transitions = 0;
  for (let i = 0; i < pending.length; i++) {
    const s = pending[i];
    const violation = s.size > B ? 'extent' :
      s.phase === 'writing' && !s.setup ? 'setup' :
      s.phase === 'promoted' && !s.match ? 'digest' :
      s.phase === 'promoted' && (s.size < 1 || s.http !== 200) ? 'eligibility' : null;
    if (violation) {
      const trace = [s];
      while (seen.get(key(trace.at(-1)))) trace.push(seen.get(key(trace.at(-1))));
      return {violation, trace:trace.reverse()};
    }
    if (s.phase === 'promoted') witnesses.add('valid');
    if (s.phase === 'promoted' && s.size === B) witnesses.add('exact');
    if (s.phase === 'failed' && !s.setup) witnesses.add('setup-failed');
    if (s.phase === 'failed' && s.size === B && s.cause === 'overflow') witnesses.add('failed-at-cap');
    if (s.phase === 'failed' && s.http === 206) witnesses.add('partial-http');
    if (s.phase === 'failed' && s.cause === 'digest') witnesses.add('mismatch');
    if (s.phase === 'failed' && s.cause === 'empty') witnesses.add('empty');
    for (const t of successors(s)) {
      transitions++;
      if (!seen.has(key(t))) {
        seen.set(key(t), s);
        pending.push(t);
      }
    }
  }
  return {states:pending.length, transitions, witnesses:[...witnesses].sort()};
}
const model = explore();
assert.deepEqual(model.witnesses, ['empty','exact','failed-at-cap','mismatch','partial-http','setup-failed','valid']);
for (const [variant, expected] of [
  [{cap:5}, 'extent'],
  [{requireSetup:false}, 'setup'],
  [{requireDigest:false}, 'digest'],
  [{requireSize:false}, 'eligibility'],
]) {
  const counterexample = explore(variant);
  assert.equal(counterexample.violation, expected);
  console.log('MODEL counterexample ' + expected + ': ' + counterexample.trace.map(s => s.phase + ':' + s.size).join(' -> '));
}
console.log(`PASS: formal finite-state model B=4: ${model.states} reachable states, ${model.transitions} transitions, ${model.witnesses.length} non-vacuity witnesses; four counterexamples`);
