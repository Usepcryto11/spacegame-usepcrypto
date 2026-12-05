// A tiny seeded random generator (mulberry32) so one seed always builds the
// same sector: screenshots and play-tests reproduce exactly.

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

/** Integer in [min, max] from the generator. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max) from the generator. */
export function randFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** One element of `items`, picked by the generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
