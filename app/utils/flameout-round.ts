import { currentMultiplier, timeToMultiplier, toHundredths, calculatePayoutCents, shortPayoutCents } from './flameout-math'
import { formatMultiplier } from '~/types/flameout'
import type { CurrentRound, RoundRecord } from '~/types/flameout'

/**
 * The one place a round's state is decided.
 *
 * The live loop, a manual cashout, a page re-entered mid-round and a page
 * that only wants the books settled all ask the same question — "given the
 * clock, what has happened to this round?" — and they used to answer it in
 * four separate copies. The copies drifted: auto-cashout won an exact tie
 * with the crash point while a manual cashout lost it, which cost manual
 * players about 0.01/m of extra, unadvertised edge.
 *
 * Rules, in game-time order:
 *  1. An auto-cashout target that the multiplier reached, and that the round
 *     survived to (target <= crash point), wins at exactly the target.
 *  2. The round crashes once the multiplier has moved PAST the crash point.
 *     While the display still reads the crash point itself the bet is alive,
 *     so a cashout at m wins exactly when crashPoint >= m — for both manual
 *     and automatic play. That makes P(win at m) = rtp/m everywhere.
 *  3. Otherwise the round is still flying.
 */

export interface RoundSnapshot {
  crashPoint: number
  /** Round time in ms (wall clock minus any jackpot freeze). */
  elapsedMs: number
  speedFactor: number
  autoCashoutTarget: number | null
  /** A bet is at risk: placed and not yet cashed out. */
  betLive: boolean
}

export interface RoundOutcome {
  kind: 'cashout' | 'crash' | 'flying'
  /** Cashout target, crash point, or the live multiplier. */
  multiplier: number
  /** Round time at which that multiplier was (or is being) shown. */
  elapsedMs: number
}

/** Round time at which a round with this crash point ends. */
export function crashElapsedMs(crashPoint: number, speedFactor: number): number {
  return Math.round(timeToMultiplier((toHundredths(crashPoint) + 1) / 100, speedFactor))
}

export function resolveRound(snapshot: RoundSnapshot): RoundOutcome {
  const { crashPoint, elapsedMs, speedFactor, autoCashoutTarget: target, betLive } = snapshot
  const live = Math.max(1, currentMultiplier(elapsedMs, speedFactor))

  if (betLive && target && toHundredths(target) <= toHundredths(crashPoint) && live >= target) {
    return { kind: 'cashout', multiplier: target, elapsedMs: Math.round(timeToMultiplier(target, speedFactor)) }
  }

  if (toHundredths(live) > toHundredths(crashPoint)) {
    return { kind: 'crash', multiplier: crashPoint, elapsedMs: crashElapsedMs(crashPoint, speedFactor) }
  }

  return { kind: 'flying', multiplier: live, elapsedMs }
}

/**
 * A Short It round: the bet wins if the round crashes below the target, and
 * is lost the moment the multiplier shows it. `cashout` here means the round
 * ended without a crash, at the target.
 */
export function resolveShort(snapshot: { crashPoint: number, elapsedMs: number, speedFactor: number, target: number }): RoundOutcome {
  const { crashPoint, elapsedMs, speedFactor, target } = snapshot
  return resolveRound({ crashPoint, elapsedMs, speedFactor, autoCashoutTarget: target, betLive: true })
}

// ── Money and labels, for every kind of round ───────────────────────────────

/** Everything staked on a round, both bets included. */
export function stakedCents(round: CurrentRound): number {
  return round.betAmount + (round.second?.betAmount ?? 0)
}

/** Everything a round has paid so far. */
export function paidCents(round: CurrentRound, houseEdgePercent: number): number {
  if (round.shortTarget) {
    return round.cashedOut ? shortPayoutCents(round.betAmount, round.shortTarget, houseEdgePercent) : 0
  }
  const one = (bet: { betAmount: number, cashedOut: boolean, cashoutMultiplier: number | null }) =>
    bet.cashedOut ? calculatePayoutCents(bet.betAmount, bet.cashoutMultiplier ?? 0) : 0
  return one(round) + (round.second ? one(round.second) : 0)
}

/**
 * Whether a settled round counts as a win. One bet: it was cashed out. Two
 * bets or a short: the round made money.
 */
export function roundWon(round: RoundRecord): boolean {
  return round.second || round.shortTarget ? round.profit > 0 : round.cashoutMultiplier !== null
}

/** How the player got out, for tables: `1.50×`, `1.50× / —`, `below 2.00×`. */
export function exitLabel(round: RoundRecord): string {
  const one = (m: number | null) => m ? formatMultiplier(m) : '—'
  if (round.shortTarget) return `below ${formatMultiplier(round.shortTarget)}`
  return round.second ? `${one(round.cashoutMultiplier)} / ${one(round.second.cashoutMultiplier)}` : one(round.cashoutMultiplier)
}

/** One line saying how a decided round ended. `exploded` as in the store. */
export function roundHeadline(round: CurrentRound, exploded: boolean): string {
  const crash = formatMultiplier(round.crashPoint)
  if (round.shortTarget) {
    const target = formatMultiplier(round.shortTarget)
    return exploded ? `Crashed at ${crash}, below your ${target}` : `Reached ${target} without crashing`
  }
  if (exploded) return `Crashed at ${crash}`
  if (round.second) {
    return `Cashed out at ${formatMultiplier(round.cashoutMultiplier ?? 0)} and ${formatMultiplier(round.second.cashoutMultiplier ?? 0)}`
  }
  return `Cashed out at ${formatMultiplier(round.cashoutMultiplier ?? 0)}`
}
