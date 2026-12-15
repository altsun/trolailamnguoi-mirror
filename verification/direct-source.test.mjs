import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = mkdtempSync(join(tmpdir(), 'mirror-direct-'));
const bin = join(root, 'bin');
const shell = fileURLToPath(new URL('../tools/upstream/download-direct.sh', import.meta.url));
const actual = readFileSync(shell, 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
const official = 'https://filedn.eu/l8YQKjW7UtQJD51KYcdgvzR/trolailamnguoihtml/giainen.zip';
const stub = `#!/usr/bin/env node
const fs = require('node:fs');
const a = process.argv.slice(2), at = key => a[a.indexOf(key)+1];
const approved = a[0] === '-q' && a.at(-2) === '--' && a.at(-1) === process.env.FIX_URL &&
  at('--proto') === '=https' && at('--max-redirs') === '0' && at('--max-time') === '90' &&
  at('--max-filesize') === '67108864' && !a.some(x => ['--location', '-L'].includes(x));
if (!approved) process.exit(97);
const fd = fs.openSync(at('--output'), 'w');
fs.ftruncateSync(fd, Number(process.env.FIX_SIZE));
if (process.env.FIX_SIZE === '1') fs.writeSync(fd, 'x');
fs.closeSync(fd);
process.stdout.write(process.env.FIX_CODE);
process.exit(Number(process.env.FIX_EXIT));
`;
try {
  mkdirSync(bin);
  writeFileSync(join(bin, 'curl'), stub, { mode: 0o755 });
  function observe(path, exit, code, size, present) {
    const dir = mkdtempSync(join(root, 'case-'));
    const dest = join(dir, 'giainen.zip');
    if (present === 'file') writeFileSync(dest, 'original');
    if (present === 'symlink') {
      const {status} = spawnSync('ln', ['-s', 'nonexistent', dest]);
      assert.equal(status, 0);
    }
    const r = spawnSync('bash', [path, dest], {
      env: {PATH: bin + delimiter + process.env.PATH,
        FIX_URL: official, FIX_EXIT: String(exit), FIX_CODE: code, FIX_SIZE: String(size)},
      timeout: 8000,
    });
    assert.equal(r.error, undefined);
    const entries = readdirSync(dir);
    const kept = present === 'file' ? readFileSync(dest, 'utf8') === 'original' :
      present === 'symlink' ? entries.length === 1 : true;
    assert.ok(kept);
    return {ok: r.status === 0, exposed: present === 'none' && entries.length !== 0,
      partial: entries.some(x => x.includes('.part.'))};
  }
  const oracle = [
    [0, '200', 1], [0, '200', 67108864],
  ].map(x => JSON.stringify(x));
  let states = 0;
  for (const exit of [0, 28]) for (const code of ['200','206','302','404'])
    for (const size of [0,1,67108864,67108865]) for (const present of ['none','file','symlink']) {
      const expected = present === 'none' && oracle.includes(JSON.stringify([exit,code,size]));
      assert.deepEqual(observe(shell,exit,code,size,present),{ok:expected,exposed:expected,partial:false});
      states++;
    }
  for (const [i, [search, replace, code, size]] of [
    ['[[ "$code" == 200 ]] || exit 1', ':', '206', 1],
    ['(( size > 0 && size <= limit )) || exit 1', ':', '200', 0],
    ['--max-redirs 0', '--location --max-redirs 4', '200', 1],
    ['filedn.eu', 'example.invalid', '200', 1],
  ].entries()) {
    const mutated = actual.replace(search, replace);
    assert.notEqual(mutated, actual);
    const path = join(root, `mutant-${i}.sh`);
    writeFileSync(path, mutated);
    const expected = oracle.includes(JSON.stringify([0,code,size]));
    assert.notEqual(observe(path,0,code,size,'none').ok,expected);
  }
  assert.match(workflow, /if: needs\.verify\.outputs\.mode == 'upstream'\n +timeout-minutes: 3\n +run: bash tools\/upstream\/download-direct\.sh \/tmp\/giainen\.zip/);
  assert.doesNotMatch(workflow, /playwright install|tools\/upstream\/download\.mjs/);
  console.log(`PASS: ${states} direct-acquisition states; four weakened variants rejected`);
  console.log('LIMIT: actual shell with synthetic curl; TLS/live runner availability not modeled.');
} finally {
  rmSync(root, {recursive:true,force:true});
}
