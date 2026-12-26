import { describe, expect, it } from 'vitest'
import type { GameChoice } from '~/types/flameout'
import { GOAL_PLANS, createGoalRun } from './goal-odds'
import { GOAL_MULTIPLES, goalCents, openingBet, sanitizeGoal } from './session-goal'

const play = (game: GameChoice, i: number, people: number, edge = 3, bankroll = 100_000) => {
  const run = createGoalRun(game, GOAL_PLANS[game][i]![1], edge, bankroll)
  while (run.people() < people) run.playOne()
  return run.results()
}

describe('the goal', () => {
  it('is a multiple of the bankroll, and none means practice', () => {
    expect(goalCents(100_000, 1.5)).toBe(150_000)
    expect(goalCents(100_000, null)).toBeNull()
  })

  it('opens on a twentieth of the money, within the bet limits', () => {
    expect([100, 10_000, 100_000, 100_000_000].map(openingBet)).toEqual([100, 500, 5000, 100_000])
  })

  it('takes only a real amount from a saved session', () => {
    expect([150_000, 0, -5, NaN, '150000', null, undefined].map(sanitizeGoal)).toEqual([150_000, null, null, null, null, null, null])
  })
})

describe('the odds of getting there', () => {
  it('match the exact answer for even bets', () => {
    // 2x pays even money at 48.5%, so this is the gambler's ruin: 20 bets in
    // hand, 25, 30 or 40 to reach
    const r = 0.515 / 0.485
    const exact = GOAL_MULTIPLES.map(m => (r ** 20 - 1) / (r ** (20 * m) - 1) * 100)
    const people = 6000
    play('classic', 1, people).forEach(({ made }, i) => {
      const error = Math.sqrt(exact[i]! * (100 - exact[i]!) / people)
      expect(Math.abs(made - exact[i]!)).toBeLessThan(4 * error + 0.5)
    })
  })

  it('never beat what a game with no edge would allow, and a bigger goal is always harder', () => {
    for (const game of Object.keys(GOAL_PLANS) as GameChoice[]) {
      GOAL_PLANS[game].forEach((_, i) => {
        const made = play(game, i, 600).map(o => o.made)
        expect(made).toEqual(made.toSorted((a, b) => b - a))
        made.forEach((share, g) => expect(share, `${game} ${i}`).toBeLessThanOrEqual(100 / GOAL_MULTIPLES[g]! + 6))
      })
    }
  }, 30_000)
})
