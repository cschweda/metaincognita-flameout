import type { RandomFn } from './flameout-rng'

export interface CrashOutcome {
  crashPoint: number
  /**
   * True when the house-edge mechanism forced this crash (R < houseEdge).
   * Distinct from `crashPoint === 1.00`: the two-decimal floor also rounds
   * organic crashes in [1.00, 1.01) down to a displayed 1.00×, so the
   * displayed rate runs ~1pp above the edge. The flag is what converges to
   * the house edge; the display converges to 1 − rtp/1.01.
   */
  instant: boolean
}

/**
 * Generate a crash point from the inverse distribution.
 *
 * P(crash >= m) = rtp / m
 *
 * When R < (1 - rtp), instant crash at 1.00×.
 * Otherwise: crashPoint = floor(100 × rtp / (1 - R)) / 100
 */
export function generateCrashPoint(houseEdgePercent: number, random: RandomFn = Math.random): CrashOutcome {
  const rtp = 1 - houseEdgePercent / 100
  const R = random()

  // Instant crash — frequency equals house edge
  if (R < (1 - rtp)) return { crashPoint: 1.00, instant: true }

  const crashPoint = Math.floor((100 * rtp) / (1 - R)) / 100
  return { crashPoint: Math.max(1.00, crashPoint), instant: false }
}

/** Exponential growth rate of the multiplier, per second at 1× speed. */
export const GROWTH_RATE = 0.15

/**
 * Lowest multiplier a bet can be cashed out at, manually or automatically.
 * Below it a cashout is a refund, and a refund on a forced-instant round
 * would hand back a bet the house edge is supposed to keep.
 */
export const MIN_CASHOUT = 1.01

/** A multiplier as whole hundredths — exact comparisons and exact payouts. */
export function toHundredths(multiplier: number): number {
  return Math.round(multiplier * 100)
}

/**
 * A free-typed cashout target as the game uses it: two decimals (crash
 * points and payouts are hundredths) and at least MIN_CASHOUT, else off.
 */
export function normalizeCashoutTarget(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const target = toHundredths(value) / 100
  return target >= MIN_CASHOUT ? target : null
}

/**
 * The multiplier before it is rounded, for drawing only. The curve drawn from
 * the two-decimal figure climbs in visible steps of 0.01.
 */
export function smoothMultiplier(elapsedMs: number, speedFactor: number = 1): number {
  return Math.exp(GROWTH_RATE * (elapsedMs / 1000) * speedFactor)
}

/**
 * Multiplier at a given elapsed time, as shown and paid: two decimals, floored.
 * Exponential growth: m = e^(growthRate × t × speedFactor)
 * Calibrated so 2.00× is reached in ~5s at 1× speed.
 */
export function currentMultiplier(elapsedMs: number, speedFactor: number = 1): number {
  return Math.floor(smoothMultiplier(elapsedMs, speedFactor) * 100) / 100
}

/**
 * Time in ms to reach a given multiplier at a given speed.
 * Inverse of currentMultiplier: t = ln(m) / (growthRate × speedFactor)
 */
export function timeToMultiplier(multiplier: number, speedFactor: number = 1): number {
  return (Math.log(multiplier) / (GROWTH_RATE * speedFactor)) * 1000
}

/**
 * Probability of the multiplier reaching at least `m`.
 * P(crash >= m) = rtp / m
 */
export function probabilityOfReaching(multiplier: number, houseEdgePercent: number): number {
  const rtp = 1 - houseEdgePercent / 100
  return Math.min(1, rtp / multiplier)
}

/**
 * Expected value per $1 bet at any cashout target.
 * EV = rtp - 1 (invariant — does not depend on cashout target).
 */
export function expectedValuePerDollar(houseEdgePercent: number): number {
  return (1 - houseEdgePercent / 100) - 1
}

/**
 * Payout in cents, floored, in integer math. The multiplier is taken as
 * whole hundredths first: `Math.floor(bet × multiplier)` in floating point
 * paid a cent short on about 3% of bet/multiplier pairs (100 × 1.15 is
 * 114.99999999999999). This is the only place a payout is computed.
 */
export function calculatePayoutCents(betCents: number, multiplier: number): number {
  const scaled = betCents * toHundredths(multiplier)
  return (scaled - (scaled % 100)) / 100
}

/** The highest Short It target that still pays more than MIN_CASHOUT. */
export function maxShortTarget(houseEdgePercent: number): number {
  const rtp = 1 - houseEdgePercent / 100
  return Math.floor((100 * rtp) / (1 - rtp / MIN_CASHOUT)) / 100
}

export function normalizeShortTarget(value: unknown, houseEdgePercent: number): number {
  const target = normalizeCashoutTarget(value) ?? 2
  return Math.min(target, maxShortTarget(houseEdgePercent))
}

/**
 * What a winning "crashes below m" bet pays, as a multiple of the stake.
 * P(crash < m) = 1 − rtp/m, and paying rtp ÷ P leaves the same house edge as
 * a bet on the climb. Even money at 2× would return 103% at a 3% edge.
 */
export function shortMultiple(target: number, houseEdgePercent: number): number {
  const rtp = 1 - houseEdgePercent / 100
  return rtp / (1 - rtp / target)
}

/** That payout in cents, floored. The nudge absorbs floating-point error. */
export function shortPayoutCents(betCents: number, target: number, houseEdgePercent: number): number {
  return Math.floor(betCents * shortMultiple(target, houseEdgePercent) + 1e-6)
}

/**
 * Break-even win rate for a given cashout target.
 * breakEven = 1 / multiplier
 */
export function breakEvenRate(multiplier: number): number {
  return 1 / multiplier
}

/**
 * Clamp a free-typed input into [min, max]; non-finite or non-numeric
 * values fall back. HTML min/max attributes don't constrain typed values,
 * so every custom numeric input goes through this before it reaches game
 * settings or a simulation.
 */
export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

/**
 * Distribution bins for crash point histogram.
 */
export const DISTRIBUTION_BINS = [
  { label: '1.00×', min: 1.00, max: 1.00 },
  { label: '1.01–1.20×', min: 1.01, max: 1.20 },
  { label: '1.20–1.50×', min: 1.20, max: 1.50 },
  { label: '1.50–2.00×', min: 1.50, max: 2.00 },
  { label: '2.00–3.00×', min: 2.00, max: 3.00 },
  { label: '3.00–5.00×', min: 3.00, max: 5.00 },
  { label: '5.00–10.0×', min: 5.00, max: 10.00 },
  { label: '10.0–50.0×', min: 10.00, max: 50.00 },
  { label: '50.0×+', min: 50.00, max: Infinity }
] as const

/**
 * Theoretical probability of a *displayed* crash point falling in a bin.
 * P(min <= crash < max) = rtp/min - rtp/max
 *
 * The 1.00× bin is the forced instants (house edge) PLUS the organic mass in
 * [1.00, 1.01) that the two-decimal floor rounds down: 1 − rtp/1.01. Using
 * the bare house edge here would leave the observed bar permanently ~1pp
 * above its marker — the opposite of the convergence lesson the chart teaches.
 */
export function binProbability(min: number, max: number, houseEdgePercent: number): number {
  const rtp = 1 - houseEdgePercent / 100
  if (min === 1.00 && max === 1.00) {
    return 1 - rtp / 1.01
  }
  const pMin = max === Infinity ? 0 : rtp / max
  return (rtp / min) - pMin
}

/** "1 round", "2 rounds". */
export function countRounds(count: number): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'round' : 'rounds'}`
}

/**
 * A count as a whole percentage. Never says 0% or 100% about something that
 * did, or did not always, happen.
 */
export function formatShare(count: number, total: number): string {
  if (total <= 0) return '—'
  if (count > 0 && count / total < 0.01) return '<1%'
  if (count < total && count / total > 0.99) return '>99%'
  return `${Math.round((count / total) * 100)}%`
}
