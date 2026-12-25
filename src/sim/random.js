/** Seeded randomness. Any string is a valid seed. */
export function hashSeed(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D value noise in [-1, 1]; `rnd(i)` is derived from the seed and lattice index. */
export function noise1(seed, x) {
  const i = Math.floor(x), f = x - i;
  const at = (n) => mulberry((seed ^ Math.imul(n, 0x9e3779b1)) >>> 0)() * 2 - 1;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return at(i) * (1 - u) + at(i + 1) * u;
}
