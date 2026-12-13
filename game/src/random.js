// Thornwood Garden — seeded random numbers, so every maze is reproducible.
// One file, one job: a small deterministic generator and its helpers.

// Mulberry32: a tiny seeded generator with a decent spread for maze work.
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// An integer in [min, max], both ends inclusive.
export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// One element of an array, uniformly.
export function rngPick(rng, array) {
  return array[Math.floor(rng() * array.length)];
}

// A shuffled copy of an array (Fisher-Yates).
export function rngShuffle(rng, array) {
  const out = array.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
