import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useLadderStore } from './ladder'
import { bestValue, climbValue, rungPays } from '~/utils/flameout-ladder'

const green = () => 0
const red = () => 0.999

describe('ladder store', () => {
  let store: ReturnType<typeof useLadderStore>
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    store = useLadderStore()
    store.start(3, 1000)
  })

  it('takes the bet, climbs, and pays the rung', () => {
    store.begin(green)
    expect(store.balance).toBe(99_000)
    store.climb(green)
    store.cash()
    const paid = Math.floor(1000 * rungPays(2, 3) + 1e-6)
    expect(store.balance).toBe(99_000 + paid)
    expect(store.returned).toBe(paid)
    expect([store.runs, store.runsCashed]).toEqual([1, 1])
  })

  it('logs every run, and keeps the log over a reload', () => {
    store.begin(green)
    expect(store.history).toEqual([])
    store.cash()
    store.begin(green)
    store.climb(red)
    expect(store.history.map(round => [round.steps, round.lost])).toEqual([[1, false], [1, true]])
    const saved = store.history
    setActivePinia(createPinia())
    const again = useLadderStore()
    again.load()
    expect(again.history).toEqual(saved)
  })

  it('loses the bet on red and cannot cash afterwards', () => {
    store.begin(green)
    store.climb(red)
    expect(store.phase).toBe('fell')
    expect(store.cash()).toBe(false)
    expect(store.balance).toBe(99_000)
  })

  it('charges bad choices and not good ones', () => {
    store.begin(green)
    store.climb(green)
    store.climb(green)
    store.climb(green)
    expect(store.choiceCost).toBeCloseTo(0, 6) // climbing to rung 4 is right
    store.climb(green)
    expect(store.choiceCost).toBeCloseTo(1000 * (bestValue(4, 3) - climbValue(4, 3)), 6)
  })

  it('pays automatically on the top rung', () => {
    store.begin(green)
    while (store.phase === 'climbing') store.climb(green)
    expect(store.rung).toBe(12)
    expect(store.phase).toBe('cashed')
    expect(store.lastPayout).toBeGreaterThan(0)
  })

  it('resumes mid-run after a reload, and never undoes a red ball', () => {
    store.begin(green)
    setActivePinia(createPinia())
    const again = useLadderStore()
    expect(again.load()).toBe(true)
    expect([again.phase, again.rung, again.bet, again.balance]).toEqual(['climbing', 1, 1000, 99_000])
    again.climb(red)
    setActivePinia(createPinia())
    const third = useLadderStore()
    third.load()
    expect([third.phase, third.balance]).toEqual(['fell', 99_000])
  })

  it('refuses bets outside the limits, and re-buys only when broke', () => {
    store.pendingBet = 99
    expect(store.begin(green)).toBe(false)
    store.pendingBet = 100_001
    expect(store.begin(green)).toBe(false)
    store.rebuy()
    expect(store.balance).toBe(100_000)
    store.pendingBet = 100_000
    store.begin(red)
    expect(store.busted).toBe(true)
    store.rebuy()
    expect(store.balance).toBe(100_000)
    expect(store.profitLoss).toBe(-100_000)
  })
})
