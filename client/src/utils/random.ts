/** Deterministic PRNG so the demo dataset is identical on every reset. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = ReturnType<typeof mulberry32>;

export const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
export const between = (rng: Rng, min: number, max: number) => Math.floor(min + rng() * (max - min + 1));
export const chance = (rng: Rng, p: number) => rng() < p;

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/** Cryptographically random opaque token (used for QR pass tokens). */
export function secureToken(length = 22): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function seededToken(rng: Rng, length = 22): string {
  return Array.from({ length }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join('');
}

export function uid(prefix: string): string {
  return `${prefix}_${secureToken(10)}`;
}
