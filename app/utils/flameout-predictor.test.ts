import { describe, expect, it } from 'vitest'
import { createPredictor, scoreSignal, stampFor } from './flameout-predictor'

const round = (currentMultiplier: number, crashPoint: number) => ({ currentMultiplier, crashPoint })

describe('the stamp on a call', () => {
  it('never tells a flight in progress that it is about to crash', () => {
    expect(stampFor(2, 'RUNNING', round(1.5, 1.51))).toBeNull()
    expect(stampFor(2, 'RUNNING', round(1.5, 90))).toBeNull()
  })

  it('comes down as the flight passes the call', () => {
    expect(stampFor(2, 'RUNNING', round(2, 90))).toBe('came true')
  })

  it('judges the crash point, not the cashout, once the round is over', () => {
    expect(stampFor(2, 'CRASHED', round(1.2, 2))).toBe('came true')
    expect(stampFor(2, 'CRASHED', round(1.2, 1.99))).toBe('wrong')
  })

  it('leaves the next call unstamped', () => {
    expect(stampFor(2, 'WAITING', null)).toBeNull()
  })

  it('agrees with the scoreboard', () => {
    for (const crashPoint of [1, 1.99, 2, 2.01]) {
      const state = { ...createPredictor(), signal: 2 }
      scoreSignal(state, crashPoint, 3)
      expect(state.free.hits === 1).toBe(stampFor(2, 'CRASHED', round(1, crashPoint)) === 'came true')
    }
  })
})
