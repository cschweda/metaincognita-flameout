import { describe, it, expect } from 'vitest'
import { STRATEGY_OPTIONS, createSessionSampler, nextBet, nextFibPosition, runBatchSimulation } from './useFlameoutStrategy'
import type { StrategyType } from '~/types/flameout'

describe('nextBet', () => {
  it('flat: always returns base bet', () => {
    const config = { type: 'flat' as const, baseBet: 100, cashoutTarget: 2 }
    expect(nextBet(config, null, 100, 0, 0)).toBe(100)
    expect(nextBet(config, true, 100, 0, 1)).toBe(100)
    expect(nextBet(config, false, 100, 1, 0)).toBe(100)
  })

  it('martingale: doubles after loss, resets after win', () => {
    const config = { type: 'martingale' as const, baseBet: 100, cashoutTarget: 2 }
    expect(nextBet(config, null, 100, 0, 0)).toBe(100) // first bet
    expect(nextBet(config, false, 100, 1, 0)).toBe(200) // after loss
    expect(nextBet(config, false, 200, 2, 0)).toBe(400) // after 2nd loss
    expect(nextBet(config, true, 400, 0, 1)).toBe(100) // after win
  })

  it('martingale: respects max bet cap', () => {
    const config = { type: 'martingale' as const, baseBet: 100, cashoutTarget: 2, maxBet: 300 }
    expect(nextBet(config, false, 200, 2, 0)).toBe(300) // capped
  })

  it('dalembert: increases by base after loss, decreases after win', () => {
    const config = { type: 'dalembert' as const, baseBet: 100, cashoutTarget: 2 }
    expect(nextBet(config, null, 100, 0, 0)).toBe(100)
    expect(nextBet(config, false, 100, 1, 0)).toBe(200)
    expect(nextBet(config, false, 200, 2, 0)).toBe(300)
    expect(nextBet(config, true, 300, 0, 1)).toBe(200)
    expect(nextBet(config, true, 100, 0, 1)).toBe(100) // floor at base
  })

  it('fibonacci: stakes follow the sequence at the given position', () => {
    const config = { type: 'fibonacci' as const, baseBet: 100, cashoutTarget: 2 }
    // The 4th argument is the Fibonacci position, maintained by the caller
    // via nextFibPosition: positions 0,1,2,3,4 → stakes 1,1,2,3,5 × base.
    expect(nextBet(config, null, 100, 0, 0)).toBe(100)
    expect(nextBet(config, false, 100, 1, 0)).toBe(100)
    expect(nextBet(config, false, 100, 2, 0)).toBe(200)
    expect(nextBet(config, false, 200, 3, 0)).toBe(300)
    expect(nextBet(config, false, 300, 4, 0)).toBe(500)
    // Classic system: a win retreats two steps, it does NOT reset to base —
    // from position 4 a win moves to position 2, which stakes 2× base.
    expect(nextBet(config, true, 500, 2, 1)).toBe(200)
  })

  it('fibonacci: respects max bet cap', () => {
    const config = { type: 'fibonacci' as const, baseBet: 100, cashoutTarget: 2, maxBet: 400 }
    expect(nextBet(config, false, 300, 4, 0)).toBe(400) // 5× base capped
  })

  it('nextFibPosition: one step forward per loss, two back per win, floored at 0', () => {
    expect(nextFibPosition(0, false)).toBe(1)
    expect(nextFibPosition(4, false)).toBe(5)
    expect(nextFibPosition(4, true)).toBe(2)
    expect(nextFibPosition(1, true)).toBe(0)
    expect(nextFibPosition(0, true)).toBe(0)
  })

  it('paroli: doubles after win up to 3, resets after loss', () => {
    const config = { type: 'paroli' as const, baseBet: 100, cashoutTarget: 2 }
    expect(nextBet(config, null, 100, 0, 0)).toBe(100)
    expect(nextBet(config, true, 100, 0, 1)).toBe(200)
    expect(nextBet(config, true, 200, 0, 2)).toBe(400)
    expect(nextBet(config, true, 400, 0, 3)).toBe(100) // reset after 3 wins
    // …and the cycle starts again instead of sitting at base until a loss
    expect(nextBet(config, true, 100, 0, 4)).toBe(200)
    expect(nextBet(config, true, 200, 0, 5)).toBe(400)
    expect(nextBet(config, true, 400, 0, 6)).toBe(100)
    expect(nextBet(config, false, 200, 1, 0)).toBe(100) // reset after loss
  })
})

describe('runBatchSimulation', () => {
  it('runs specified number of rounds', () => {
    const result = runBatchSimulation({
      rounds: 100,
      houseEdgePercent: 3,
      startingBankroll: 100000,
      strategy: { type: 'flat', baseBet: 1000, cashoutTarget: 2 },
      seed: 42
    })

    expect(result.roundsPlayed).toBe(100)
    expect(result.roundsWon + result.roundsLost).toBe(100)
  })

  it('is deterministic with same seed', () => {
    const config = {
      rounds: 500,
      houseEdgePercent: 3,
      startingBankroll: 100000,
      strategy: { type: 'flat' as const, baseBet: 1000, cashoutTarget: 2 },
      seed: 42
    }

    const r1 = runBatchSimulation(config)
    const r2 = runBatchSimulation(config)

    expect(r1.finalBalance).toBe(r2.finalBalance)
    expect(r1.roundsWon).toBe(r2.roundsWon)
    expect(r1.balanceCurve).toEqual(r2.balanceCurve)
  })

  it('empirical RTP converges toward configured RTP over many rounds', () => {
    const result = runBatchSimulation({
      rounds: 50000,
      houseEdgePercent: 3,
      startingBankroll: 10_000_000, // large bankroll to avoid bust
      strategy: { type: 'flat', baseBet: 100, cashoutTarget: 2 },
      seed: 123
    })

    expect(result.empiricalRTP).toBeCloseTo(0.97, 1)
  })

  it('detects bust correctly', () => {
    const result = runBatchSimulation({
      rounds: 10000,
      houseEdgePercent: 3,
      startingBankroll: 500, // small bankroll
      strategy: { type: 'martingale', baseBet: 100, cashoutTarget: 2 },
      seed: 42
    })

    // Martingale with small bankroll should bust frequently
    if (result.busted) {
      expect(result.bustedAtRound).toBeGreaterThan(0)
      expect(result.roundsPlayed).toBeLessThan(10000)
    }
  })

  it('balance curve has correct length', () => {
    const result = runBatchSimulation({
      rounds: 50,
      houseEdgePercent: 3,
      startingBankroll: 100000,
      strategy: { type: 'flat', baseBet: 1000, cashoutTarget: 2 },
      seed: 42
    })

    // Initial balance + one entry per round played
    expect(result.balanceCurve.length).toBe(result.roundsPlayed + 1)
  })
})

describe('createSessionSampler', () => {
  const base = { rounds: 1000, houseEdgePercent: 3, startingBankroll: 100_000, seed: 1337 }
  const strategy = (type: StrategyType) => ({ type, baseBet: 100, cashoutTarget: 2 })
  const all = STRATEGY_OPTIONS.map(o => strategy(o.value))

  function sample(strategies = all, sessions = 1, overrides = {}) {
    const sampler = createSessionSampler({ ...base, ...overrides, strategies })
    for (let i = 0; i < sessions; i++) sampler.playSession()
    return sampler.summary()
  }

  it('session 1 is the run the chart shows, for every system', () => {
    // 10,000 rounds, so the systems that go bust are covered too
    const { systems } = sample(all, 1, { rounds: 10_000 })
    systems.forEach((system, i) => {
      const single = runBatchSimulation({ ...base, rounds: 10_000, strategy: all[i]! })
      expect(system.medianFinalBalance).toBe(single.finalBalance)
      expect(system.busts).toBe(single.busted ? 1 : 0)
      expect(system.lossShare).toBeCloseTo(1 - single.empiricalRTP, 12)
    })
    expect(systems.some(s => s.busts === 1)).toBe(true)
  })

  it('every session ends exactly one way', () => {
    for (const s of sample(all, 50).systems) expect(s.busts + s.behind + s.ahead).toBe(50)
  })

  it('gives a system the same results alone as in a comparison', () => {
    const together = sample(all, 30).systems.find(s => s.type === 'martingale')
    expect(sample([strategy('martingale')], 30).systems[0]).toEqual(together)
  })

  it('counts an unchanged bankroll as behind, not ahead', () => {
    // One flat $1 round at 2x: either +$1 or -$1. Zero rounds: unchanged.
    expect(sample([strategy('flat')], 3, { rounds: 0 }).systems[0]).toMatchObject({ busts: 0, behind: 3, ahead: 0 })
  })

  it('matches theory for one flat round', () => {
    // P(win) = 0.97 / 2 = 48.5%. Standard error over 20,000 sessions is 0.35 points.
    const [flat] = sample([strategy('flat')], 20_000, { rounds: 1 }).systems
    expect(Math.abs(flat!.ahead / 20_000 - 0.485)).toBeLessThan(0.015)
  })

  it('shows Fibonacci usually ahead over 1,000 rounds and still losing on average', () => {
    const fib = sample(all, 1000).systems.find(s => s.type === 'fibonacci')!
    expect(fib.ahead).toBeGreaterThan(600)
    expect(fib.averageResult).toBeLessThan(0)
  })

  it('is empty before the first session', () => {
    expect(sample(all, 0)).toMatchObject({ sessions: 0, roundsSimulated: 0 })
  })
})
