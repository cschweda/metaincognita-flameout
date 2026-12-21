/**
 * Seeded PRNG — mulberry32 algorithm.
 * Produces deterministic sequences for reproducible strategy comparison.
 * NOT cryptographically secure — irrelevant for a simulator.
 */

export type RandomFn = () => number

/** mulberry32 adds this to its state on every draw. */
const STATE_STEP = 0x6D2B79F5

export function mulberry32(seed: number): RandomFn {
  let s = seed | 0
  return () => {
    s = (s + STATE_STEP) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createRng(seed?: number): RandomFn {
  if (seed !== undefined) {
    return mulberry32(seed)
  }
  return Math.random
}

/**
 * The seed that resumes `seed`'s sequence after `draws` draws.
 *
 * mulberry32 walks one cycle of 2^32 states, so two nearby seeds can land on
 * overlapping stretches of it. Giving each simulated session its own offset
 * keeps their draws disjoint, up to 2^32 draws in total.
 */
export function seedAtOffset(seed: number, draws: number): number {
  return ((seed | 0) + Math.imul(draws, STATE_STEP)) | 0
}
