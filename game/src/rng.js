// rng.js — one tiny seeded generator (mulberry32) so screenshots and the
// demo attract mode are reproducible. Nothing else in the game depends on it.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a number in [min, max) from a generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
