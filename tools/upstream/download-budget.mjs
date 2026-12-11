import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { LIMIT } from './source.mjs';

export function exceedsBudget(sizes, limit = LIMIT) {
  let total = 0;
  for (const size of sizes) {
    if (!Number.isSafeInteger(size) || size < 0 || size > limit - total) return true;
    total += size;
  }
  return false;
}

async function fileSizes(dir) {
  const sizes = [];
  for (const file of await readdir(dir)) {
    try {
      const entry = await stat(join(dir, file));
      if (!entry.isFile()) throw new Error('Unexpected entry in Chromium download directory');
      sizes.push(entry.size);
    } catch (error) {
      // Chromium can rename its temporary file between readdir and stat.
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return sizes;
}

export async function watchDownload(dir, done, cancel, interval = 100) {
  let stopped = false;
  let timer;
  let wake;
  const monitor = async () => {
    while (!stopped) {
      if (exceedsBudget(await fileSizes(dir))) {
        if (stopped) return;
        await cancel();
        throw new Error('Chromium download exceeded storage budget');
      }
      if (!stopped) await new Promise(resolve => { wake = resolve; timer = setTimeout(resolve, interval); });
    }
  };
  try {
    return await Promise.race([monitor(), done]);
  } finally {
    stopped = true;
    clearTimeout(timer);
    wake?.();
  }
}
