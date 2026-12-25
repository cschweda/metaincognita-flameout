import { describe, expect, it } from 'vitest'
import { GAME_MODES } from '~/types/flameout'
import { LAB_GAMES, createLab } from './game-lab'
import type { Plan } from './game-lab'
import { gameMath, luckOf, luckWords, ownDraws } from './game-math'

const run = (game: keyof typeof LAB_GAMES, plans: Plan[], over = {}) => {
  const lab = createLab({ game, plans, bet: 1000, bankroll: 10_000_000, rounds: 200, edge: 3, seed: 7, ...over })
  for (let i = 0; i < 300; i++) lab.playSession()
  return lab.results()
}

describe('the Sim Lab', () => {
  it.each(GAME_MODES.map(mode => mode.id))('%s: both plans land where the odds say', (game) => {
    for (const r of run(game, [...LAB_GAMES[game].plans])) {
      expect(Math.abs(r.average - r.expected)).toBeLessThan(4 * r.error)
      expect(r.busts + r.ahead + r.behind).toBe(300)
      expect(r.expected).toBeLessThan(0)
      expect(r.bands).toHaveLength(51)
    }
  })

  it('charges the house edge on every flat plan except the bad rungs', () => {
    const price = (game: keyof typeof LAB_GAMES, plan: Plan) => {
      const [r] = run(game, [plan])
      return -r!.expected / r!.wagered
    }
    expect(price('classic', { target: 5 })).toBeCloseTo(0.03, 6)
    expect(price('double', { target: 1.5, second: 5 })).toBeCloseTo(0.03, 6)
    expect(price('short', { target: 2 })).toBeCloseTo(0.03, 3)
    expect(price('jackpot', { target: 2, spins: 'all' })).toBeCloseTo(0.03, 6)
    expect(price('pigeon', { weather: 'stormy', land: 5 })).toBeCloseTo(0.03, 2)
    expect(price('ladder', { stop: 12 })).toBeGreaterThan(0.15)
    expect(price('gauntlet', { target: 2, crates: 'all' })).toBeGreaterThan(0.05)
  })

  it('gives both plans the same luck, and the same seed the same answer', () => {
    const [a, b] = run('gauntlet', [{ target: 2, crates: 'none' }, { target: 2, crates: 'none' }])
    expect(a).toEqual(b)
    expect(run('gauntlet', [{ target: 2, crates: 'none' }])[0]).toEqual(a)
  })

  it('goes bust, stays bust, and never bets more than it has', () => {
    const [r] = run('classic', [{ target: 2, system: 'martingale' }], { bankroll: 5000, rounds: 500 })
    expect(r!.busts).toBeGreaterThan(250)
    expect(r!.finals[0]).toBeGreaterThanOrEqual(0)
  })
})

describe('the math tables', () => {
  it.each(GAME_MODES.map(mode => mode.id))('%s: has a full table', (game) => {
    const { head, rows, note } = gameMath(game, 3)
    expect(rows.length).toBeGreaterThan(2)
    for (const row of rows) expect(row).toHaveLength(head.length)
    expect(JSON.stringify(rows) + note).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('knows the numbers the README gives', () => {
    expect(gameMath('double', 3).rows.map(r => [r[1], r[3]])).toEqual([['35.3%', '-$20.00'], ['45.3%', '-$5.00'], ['19.4%', '+$45.00']])
    expect(gameMath('ladder', 3).best).toBe(3)
    expect(gameMath('short', 3).rows[2]!.slice(1, 4)).toEqual(['51.5%', '1.88×', '97.0%'])
    expect(gameMath('gauntlet', 3).note).toContain('$0.39')
  })
})

describe('luck', () => {
  it('counts every draw in the log with the chance it had', () => {
    const draws = ownDraws('ladder', [{ id: 1, bet: 100, steps: 2, lost: true, payout: 0, balanceAfter: 0 }])
    expect(draws.map(d => d.hit)).toEqual([true, true, false])
    expect(draws[0]!.chance).toBeCloseTo(20 / 28)
    expect(luckOf(draws)).toMatchObject({ tries: 3, hits: 2 })
  })

  it('does not call ordinary luck remarkable', () => {
    expect(luckWords({ tries: 5, hits: 5, expected: 2, spread: 1 })).toContain('Too few')
    expect(luckWords({ tries: 100, hits: 52, expected: 50, spread: 5 })).toContain('Right where')
    expect(luckWords({ tries: 100, hits: 30, expected: 50, spread: 5 })).toContain('Remarkably bad')
  })
})
