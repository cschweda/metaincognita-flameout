import { clampNumber } from './flameout-math'

/** One finished run up the Ladder or flight past the fountains. */
export interface OwnRound {
  id: number
  bet: number // cents
  steps: number // rungs climbed or fountains passed
  lost: boolean
  payout: number // cents
  balanceAfter: number // cents
  weather?: string // Fountain Pigeon
}

/** How many are kept: enough to be a sample, small enough to save after every move. */
export const OWN_HISTORY_CAP = 500

export function addRound(history: OwnRound[], round: OwnRound): OwnRound[] {
  return [...history, round].slice(-OWN_HISTORY_CAP)
}

/** Rebuild a saved list, dropping anything that is not a round. */
export function sanitizeOwnHistory(raw: unknown, maxSteps: number): OwnRound[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(-OWN_HISTORY_CAP).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const whole = (key: string, max: number) => Math.round(clampNumber(item[key], 0, max, -1))
    const round = { id: whole('id', 1e9), bet: whole('bet', 1e9), steps: whole('steps', maxSteps), payout: whole('payout', 1e12), balanceAfter: whole('balanceAfter', 1e12) }
    if (Object.values(round).some(n => n < 0) || round.bet < 1) return []
    return [{ ...round, lost: item.lost === true, ...(typeof item.weather === 'string' ? { weather: item.weather } : {}) }]
  })
}
