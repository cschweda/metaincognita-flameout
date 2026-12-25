import type { Mood } from './bird'

/** How long a hop past one fountain takes, in ms. */
export const HOP_MS = 840
/** The pigeon hangs there, and knows. */
export const HANG_MS = 620
/** When the water gets it: the round is decided on screen from here on. */
export const SOAK_MS = HOP_MS / 2 + HANG_MS
const TUMBLE_MS = 1050
const UNDER_MS = 380
/** It is back up, with a sign. */
export const SURFACE_MS = SOAK_MS + TUMBLE_MS + UNDER_MS

export interface Pose {
  /** Perches from the start; the fountains stand halfway between two */
  x: number
  /** Share of the scene's height below the perch, negative above it */
  y: number
  turn: number
  mood: Mood
  part: 'perched' | 'hopping' | 'hanging' | 'tumbling' | 'under' | 'floating'
  /** 0 to 1 through this part */
  t: number
}

const WATER_LINE = 0.29

/**
 * Where the pigeon is, `elapsed` ms after leaving perch `from`. Until it is
 * over the fountain, a hop that will end badly looks exactly like one that won't.
 */
export function flightPose(elapsed: number, from: number, soaked: boolean): Pose {
  const hop = elapsed / HOP_MS
  if (hop < 0.5 || (!soaked && hop < 1)) {
    return { x: from + hop, y: -0.15 * Math.sin(Math.PI * hop), turn: -0.22 * Math.cos(Math.PI * hop), mood: 'serious', part: 'hopping', t: hop }
  }
  if (!soaked) return { x: from + 1, y: 0, turn: 0, mood: 'serious', part: 'perched', t: 1 }

  const x = from + 0.5
  if (elapsed < SOAK_MS) return { x, y: -0.15, turn: 0, mood: 'worried', part: 'hanging', t: (elapsed - HOP_MS / 2) / HANG_MS }
  const u = (elapsed - SOAK_MS) / TUMBLE_MS
  if (u < 1) return { x: x + 0.27 * u, y: -0.15 - 1.1 * u + (1.1 + 0.15 + WATER_LINE) * u * u, turn: u * 13, mood: 'dizzy', part: 'tumbling', t: u }
  const down = (elapsed - SOAK_MS - TUMBLE_MS) / UNDER_MS
  if (down < 1) return { x: x + 0.27, y: WATER_LINE, turn: 0, mood: 'soggy', part: 'under', t: down }
  return { x: x + 0.27, y: WATER_LINE, turn: 0, mood: 'soggy', part: 'floating', t: Math.min(1, (elapsed - SURFACE_MS) / 400) }
}
