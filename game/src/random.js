// A tiny seeded random number generator (mulberry32), so a screenshot scene and a
// fresh game can be replayed exactly from one seed.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from `items` using `rng`. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** An integer from 0 to `max - 1` using `rng`. */
export function rollInt(rng, max) {
  return Math.floor(rng() * max);
}
