export const SHARE = 'https://icedrive.net/s/h22aSGYXgFP6y8hfYZTF4hPWW7fN';
export const FILE = 'giainen.zip';
export const LIMIT = 64 * 1024 * 1024;

export function assertShare(url) {
  if (url !== SHARE) throw new Error('The public Icedrive share moved; review the source');
}

export function assertDownload(url, filename) {
  const source = new URL(url);
  const validTransport = source.protocol === 'https:' ||
    (source.protocol === 'blob:' && source.origin === 'https://icedrive.net');
  if (!validTransport || source.username || source.password || filename !== FILE) {
    throw new Error('Unexpected backup filename or download transport');
  }
}

export function checkedSize(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > LIMIT) {
    throw new Error('Backup exceeds the checked size bound or is empty');
  }
  return bytes;
}
