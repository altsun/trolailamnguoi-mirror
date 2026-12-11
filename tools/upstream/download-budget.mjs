import { readdir, lstat } from 'node:fs/promises';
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
      const entry = await lstat(join(dir, file));
      if (!entry.isFile()) throw new Error('Unexpected entry in Chromium download directory');
      sizes.push(entry.size);
    } catch (error) {
      // Chromium can rename its temporary file between readdir and stat.
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return sizes;
}

async function assertBudget(dir) {
  if (exceedsBudget(await fileSizes(dir))) {
    throw new Error('Chromium downloads exceeded storage budget');
  }
}

// Own the whole browser lifetime, not just the selected download promise.
// The caller only promotes the staged file after this guard returns.
export async function watchDownload(dir, perform, closeBrowser, interval = 100, sample = assertBudget) {
  const controller = new AbortController();
  let stopped = false;
  let timer;
  let wake;
  let close;
  const closeOnce = () => close ??= Promise.resolve().then(closeBrowser);
  const stopMonitor = () => {
    stopped = true;
    clearTimeout(timer);
    wake?.();
  };
  const monitor = async () => {
    while (!stopped) {
      await sample(dir);
      if (!stopped) await new Promise(resolve => { wake = resolve; timer = setTimeout(resolve, interval); });
    }
  };
  const work = (async () => {
    await sample(dir);
    controller.signal.throwIfAborted();
    const result = await perform(controller.signal);
    await sample(dir);
    await closeOnce();
    await sample(dir);
    return result;
  })();
  const monitoring = monitor();
  try {
    const result = await Promise.race([monitoring, work]);
    stopMonitor();
    // A sample already in flight can still reject after the final scan passes.
    await monitoring;
    return result;
  } catch (error) {
    stopMonitor();
    controller.abort(error);
    // Shutdown cancels all context downloads, including unselected ones.
    await Promise.allSettled([closeOnce(), work, monitoring]);
    throw error;
  }
}
