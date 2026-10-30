/** A stable shuffle: the same seed always gives the same order, so it can be recomputed any time. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const next = mulberry32(fnv1a(seed));
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/**
 * Shuffles the positions 0..count-1 but never returns the original order (when count > 1);
 * used to scramble a puzzle whose answer is the original order.
 */
export function scrambledPositions(count: number, seed: string): number[] {
  const identity = Array.from({ length: count }, (_, index) => index);
  const shuffled = seededShuffle(identity, seed);
  const isIdentity = (order: number[]) => order.every((value, index) => value === index);
  // A rotation by one is a safe fallback for the unlucky seed that keeps the original order.
  return count > 1 && isIdentity(shuffled)
    ? identity.map((_, index) => (index + 1) % count)
    : shuffled;
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
