import { currentMultiplier, timeToMultiplier, toHundredths } from './flameout-math'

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
