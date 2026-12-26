import { DEFAULT_SETTINGS } from '~/types/flameout'
import { clampNumber } from './flameout-math'

/**
 * What you'd like to go home with, as a multiple of what you brought, and how
 * often people get there. Without a goal a session never has to end, and the
 * money stops meaning anything.
 */
export const GOAL_MULTIPLES = [1.25, 1.5, 2] as const
export const DEFAULT_MULTIPLE = 1.5

export function goalCents(bankroll: number, multiple: number | null): number | null {
  return multiple === null ? null : Math.round(bankroll * multiple)
}

/** A saved goal, or null when there is none worth keeping. */
export function sanitizeGoal(raw: unknown): number | null {
  const goal = Math.round(clampNumber(raw, 0, 1e12, 0))
  return typeof raw === 'number' && goal > 0 ? goal : null
}

/** A session with a goal opens on a twentieth of the money, in whole dollars. */
export function openingBet(bankroll: number): number {
  return Math.min(DEFAULT_SETTINGS.maxBet, Math.max(DEFAULT_SETTINGS.minBet, Math.round(bankroll / 2000) * 100))
}
