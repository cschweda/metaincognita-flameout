import type { CurrentRound, GamePhase, PredictorState, PredictorTally } from '~/types/flameout'
import { probabilityOfReaching } from './flameout-math'
import type { RandomFn } from './flameout-rng'

/**
 * The fake "crash predictor". Its calls are random numbers: they are made
 * before the round's crash point exists, so they cannot know anything. VIP
 * runs the same code and prints a bigger confidence figure.
 */

export const VIP_PRICE_CENTS = 2500

const emptyTally = (): PredictorTally => ({ calls: 0, hits: 0, claimed: 0, chance: 0 })

export function nextSignal(vip: boolean, random: RandomFn = Math.random): Pick<PredictorState, 'signal' | 'confidence'> {
  return {
    signal: Math.round(120 + random() * 130) / 100, // 1.20× to 2.50×
    confidence: Math.round(vip ? 95 + random() * 4 : 86 + random() * 7)
  }
}

export function createPredictor(random: RandomFn = Math.random): PredictorState {
  return { ...nextSignal(false, random), vip: false, free: emptyTally(), paid: emptyTally() }
}

const cameTrue = (signal: number, reached: number) => reached >= signal

/**
 * The verdict on the current call, or null while it is still open. In flight
 * it reads only the multiplier on screen, so the stamp can never give away a
 * crash; the crash point counts once the round is over and it is public.
 */
export function stampFor(
  signal: number, phase: GamePhase, round: Pick<CurrentRound, 'currentMultiplier' | 'crashPoint'> | null
): 'came true' | 'wrong' | null {
  if (!round) return null
  if (phase === 'RUNNING') return cameTrue(signal, round.currentMultiplier) ? 'came true' : null
  if (phase === 'CRASHED') return cameTrue(signal, round.crashPoint) ? 'came true' : 'wrong'
  return null
}

/** Score the call against the round it was made for. */
export function scoreSignal(state: PredictorState, crashPoint: number, houseEdgePercent: number): void {
  const tally = state.vip ? state.paid : state.free
  tally.calls++
  if (cameTrue(state.signal, crashPoint)) tally.hits++
  tally.claimed += state.confidence / 100
  tally.chance += probabilityOfReaching(state.signal, houseEdgePercent)
}

/** Rebuild a saved predictor; anything malformed starts over. */
export function sanitizePredictor(raw: unknown): PredictorState {
  const clean = createPredictor()
  if (!raw || typeof raw !== 'object') return clean
  const source = raw as Record<string, unknown>
  const number = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === 'number' && value >= min && value <= max ? value : fallback
  const tally = (value: unknown): PredictorTally => {
    const t = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
    const calls = Math.floor(number(t.calls, 0, 1e9, 0))
    return {
      calls,
      hits: Math.floor(number(t.hits, 0, calls, 0)),
      claimed: number(t.claimed, 0, calls, 0),
      chance: number(t.chance, 0, calls, 0)
    }
  }
  return {
    signal: number(source.signal, 1.01, 100, clean.signal),
    confidence: number(source.confidence, 0, 100, clean.confidence),
    vip: source.vip === true,
    free: tally(source.free),
    paid: tally(source.paid)
  }
}
