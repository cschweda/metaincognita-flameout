import { describe, expect, it } from 'vitest'
import { OWN_HISTORY_CAP, addRound, sanitizeOwnHistory } from './own-history'
import type { OwnRound } from './own-history'

const round = (id: number): OwnRound => ({ id, bet: 1000, steps: 2, lost: false, payout: 1340, balanceAfter: 100_340 })

describe('the round log of the Ladder and Fountain Pigeon', () => {
  it('drops the oldest rounds once full', () => {
    let log: OwnRound[] = []
    for (let id = 1; id <= OWN_HISTORY_CAP + 5; id++) log = addRound(log, round(id)) ?? log
    expect(log).toHaveLength(OWN_HISTORY_CAP)
    expect(log.at(-1)!.id).toBe(OWN_HISTORY_CAP + 5)
  })

  it('survives storage, and drops what cannot be a round', () => {
    expect(sanitizeOwnHistory(JSON.parse(JSON.stringify([round(1)])), 12)).toEqual([round(1)])
    expect(sanitizeOwnHistory('junk', 12)).toEqual([])
    expect(sanitizeOwnHistory([null, { id: 1 }, { ...round(2), bet: 0 }], 12)).toEqual([])
    expect(sanitizeOwnHistory([{ ...round(2), steps: 99 }], 12)[0]!.steps).toBe(12)
  })
})
