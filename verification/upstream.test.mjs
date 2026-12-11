import assert from 'node:assert/strict';
import { SHARE, FILE, LIMIT, assertShare, assertDownload, checkedSize } from '../tools/upstream/source.mjs';

const transports = [
  ['https://icedrive.net/download', true],
  ['https://cdn.example.test/file', true],
  ['blob:https://icedrive.net/id', true],
  ['blob:https://example.test/id', false],
  ['http://icedrive.net/download', false],
  ['https://user:pass@icedrive.net/id', false],
  ['file:///tmp/giainen.zip', false],
  ['data:text/plain,fixture', false],
];
const names = [
  [FILE, true], ['other.zip', false], ['Giainen.zip', false], ['', false],
];
const sizes = [
  [0, false], [1, true], [LIMIT, true], [LIMIT + 1, false], [NaN, false],
];
const pages = [
  [SHARE, true], [SHARE + '/other', false], [SHARE.replace('https:', 'http:'), false],
];
let count = 0;
for (const [page, p] of pages) for (const [url, u] of transports)
  for (const [name, n] of names) for (const [bytes, b] of sizes) {
    const eligible = () => { assertShare(page); assertDownload(url, name); checkedSize(bytes); };
    if (p && u && n && b) assert.doesNotThrow(eligible);
    else assert.throws(eligible);
    count++;
  }
console.log(`PASS: ${count} upstream location, transport, filename and size combinations`);
