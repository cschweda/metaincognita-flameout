import { describe, it, expect } from 'vitest'
import { TOP_RUNG, bestRung, bestValue, climbValue, drawBall, planReturn, reachChance, rungPays } from './flameout-ladder'
import { mulberry32 } from './flameout-rng'

describe('ladder paytable', () => {
  it.each([0.5, 1, 3, 5, 10])('charges about a %s%% edge for the best plan and more for every other', (edge) => {
    const best = bestRung(edge)
    expect(best).toBe(4)
    // Payouts floor to two decimals, which can only cost the player
    expect(climbValue(0, edge)).toBeLessThanOrEqual(1 - edge / 100)
    expect(climbValue(0, edge)).toBeGreaterThan(1 - edge / 100 - 0.003)
    for (let rung = 1; rung <= TOP_RUNG; rung++) {
      if (rung !== best) expect(planReturn(rung, edge)).toBeLessThan(planReturn(best, edge))
      expect(rungPays(rung, edge)).toBeGreaterThan(1)
    }
  })

  it('reaches rung 12 as often as 12 greens in a row come out of the bag', () => {
    expect(reachChance(12)).toBeCloseTo(125970 / 30421755, 10) // C(20,12) / C(28,12)
    expect(bestValue(TOP_RUNG, 3)).toBe(rungPays(TOP_RUNG, 3))
  })

  it('returns what the plan says when it is actually played', () => {
    const random = mulberry32(42)
    const N = 400_000
    let returned = 0
    for (let i = 0; i < N; i++) {
      let rung = 0
      while (rung < 4 && drawBall(rung, random) === 'green') rung++
      if (rung === 4) returned += rungPays(4, 3)
    }
    expect(returned / N).toBeCloseTo(planReturn(4, 3), 1)
    expect(Math.abs(returned / N - planReturn(4, 3))).toBeLessThan(0.012)
  })
})
