import type { RandomFn } from './flameout-rng'

/**
 * Fountain Pigeon: ten fountains in a row, each a separate draw at the same
 * odds. Land after any of them and the expected return is the same, so there
 * is no best place to stop.
 *
 * The next fountain gurgles now and then, and it looks as if the quiet moments
 * are the safe ones. They are not: the draw never hears about the gurgling.
 * The game keeps score of both, so players can see that for themselves.
 */

export const FOUNTAINS = 10

export type Weather = 'calm' | 'breezy' | 'stormy'
/** Chance of getting past any one fountain. */
export const CLEAR_CHANCE: Record<Weather, number> = { calm: 0.92, breezy: 0.85, stormy: 0.7 }
export const WEATHERS = Object.keys(CLEAR_CHANCE) as Weather[]

/** Chance of getting past the first `cleared` fountains. */
export function crossChance(cleared: number, weather: Weather): number {
  return CLEAR_CHANCE[weather] ** cleared
}

/** What landing after `cleared` fountains pays, as a multiple of the bet. */
export function landingPays(cleared: number, weather: Weather, houseEdgePercent: number): number {
  if (cleared < 1) return 0
  return Math.floor((1 - houseEdgePercent / 100) / crossChance(cleared, weather) * 100 + 1e-9) / 100
}

export function clearsFountain(weather: Weather, random: RandomFn = Math.random): boolean {
  return random() < CLEAR_CHANCE[weather]
}

/** Whether the next fountain is gurgling at this moment. For show only. */
export function isGurgling(ms: number): boolean {
  return Math.sin(ms / 760) + Math.sin(ms / 1130) > 0.1
}
