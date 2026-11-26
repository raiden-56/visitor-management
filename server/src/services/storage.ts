import { mkdir, readFile, unlink, writeFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { hmac, safeEqual } from '../utils/crypto';
import { ApiError } from '../utils/http';

/**
 * Storage abstraction for visitor images. Files are referenced by key; clients only ever
 * receive short-lived signed URLs, never permanent public links.
 */
export interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  signedUrl(key: string, ttlSeconds?: number): string;
  healthy(): Promise<boolean>;
}

const root = resolve(env.UPLOAD_DIR);

const localDriver: StorageDriver = {
  async put(key, data) {
    const p = join(root, key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  },
  async get(key) {
    const p = resolve(root, key);
    if (!p.startsWith(root)) throw ApiError.badRequest('Invalid key');
    return readFile(p);
  },
  async remove(key) {
    await unlink(join(root, key)).catch(() => undefined);
  },
  signedUrl(key, ttl = 3600) {
    const exp = Math.floor(Date.now() / 1000) + ttl;
    // Absolute when the API is on a different origin from the web app (API_PUBLIC_URL)
    return `${env.API_PUBLIC_URL}/api/files/${encodeURIComponent(key)}?exp=${exp}&sig=${hmac(env.FILE_URL_SECRET, `${key}:${exp}`)}`;
  },
  async healthy() {
    try {
      await mkdir(root, { recursive: true });
      await access(root);
      return true;
    } catch {
      return false;
    }
  },
};

const notConfigured = (name: string): StorageDriver => {
  const fail = () => {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', `${name} storage driver is not implemented yet — set STORAGE_DRIVER=local or add the driver in services/storage.ts`);
  };
  return { put: async () => fail(), get: async () => fail(), remove: async () => fail(), signedUrl: () => fail(), healthy: async () => false };
};

export const storage: StorageDriver = env.STORAGE_DRIVER === 'local' ? localDriver : notConfigured(env.STORAGE_DRIVER);

export function verifySignedUrl(key: string, exp: string, sig: string) {
  if (!exp || !sig || Number(exp) * 1000 < Date.now()) return false;
  return safeEqual(sig, hmac(env.FILE_URL_SECRET, `${key}:${exp}`));
}

const MAGIC: [string, number[]][] = [
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  ['image/webp', [0x52, 0x49, 0x46, 0x46]],
];

/** Validates by content (magic bytes), not by the client-provided filename or MIME type. */
export function sniffImage(buf: Buffer): string | null {
  for (const [type, sig] of MAGIC) if (sig.every((b, i) => buf[i] === b)) return type;
  return null;
}

export const newPhotoKey = (orgId: string, ext: string) => `${orgId}/visitors/${randomUUID()}.${ext}`;
