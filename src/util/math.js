/** Small pure math helpers. No game knowledge, no side effects. */

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** A uniformly random number between min and max (uses Math.random). */
export const randomBetween = (min, max) => min + Math.random() * (max - min);

/**
 * A deterministic random generator (Park–Miller). The same seed always gives
 * the same sequence, so the world looks the same on every load.
 */
export function createSeededRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
