import type { RandomFn } from './flameout-rng'

/**
 * The Ladder: 28 balls in a bag, 20 green and 8 red, drawn without putting
 * any back. Each green climbs a rung; a red ends the run and takes the bet.
 *
 * In a crash game every exit has the same expected value. Here the paytable
 * is uneven on purpose, so where you stop decides how much edge you pay. The
 * best plan costs about the house edge; every other plan costs more.
 */

export const GREEN_BALLS = 20
export const RED_BALLS = 8
export const TOP_RUNG = 12

/** Each rung's payout as a share of the best rung's return, rung 1 first. */
const RUNG_VALUE = [0.90, 0.93, 0.97, 1, 0.985, 0.96, 0.935, 0.91, 0.89, 0.87, 0.85, 0.83]

/** Chance that the next ball is green, standing on `rung`. */
export function climbChance(rung: number): number {
  return (GREEN_BALLS - rung) / (GREEN_BALLS + RED_BALLS - rung)
}

/** Chance of reaching `rung` from the ground. */
export function reachChance(rung: number): number {
  let chance = 1
  for (let k = 0; k < rung; k++) chance *= climbChance(k)
  return chance
}

/** What cashing out on a rung pays, as a multiple of the bet. */
export function rungPays(rung: number, houseEdgePercent: number): number {
  if (rung < 1) return 0
  const fair = (1 - houseEdgePercent / 100) / reachChance(rung)
  return Math.floor(fair * RUNG_VALUE[rung - 1]! * 100 + 1e-9) / 100
}

/** Return to player for the plan "always stop on this rung". */
export function planReturn(rung: number, houseEdgePercent: number): number {
  return reachChance(rung) * rungPays(rung, houseEdgePercent)
}

/** What a run standing on `rung` is worth with perfect play from here, per $1 bet. */
export function bestValue(rung: number, houseEdgePercent: number): number {
  if (rung >= TOP_RUNG) return rungPays(TOP_RUNG, houseEdgePercent)
  return Math.max(rungPays(rung, houseEdgePercent), climbValue(rung, houseEdgePercent))
}

/** The same, if the player climbs once more first. */
export function climbValue(rung: number, houseEdgePercent: number): number {
  return climbChance(rung) * bestValue(rung + 1, houseEdgePercent)
}

export function shouldClimb(rung: number, houseEdgePercent: number): boolean {
  return rung < TOP_RUNG && climbValue(rung, houseEdgePercent) > rungPays(rung, houseEdgePercent)
}

/** The rung a perfect player stops on. */
export function bestRung(houseEdgePercent: number): number {
  let rung = 1
  while (shouldClimb(rung, houseEdgePercent)) rung++
  return rung
}

export function drawBall(rung: number, random: RandomFn = Math.random): 'green' | 'red' {
  return random() < climbChance(rung) ? 'green' : 'red'
}
