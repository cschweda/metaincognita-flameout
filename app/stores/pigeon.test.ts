import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { PIGEON_STORAGE_KEY, usePigeonStore } from './pigeon'

const clear = () => 0
const soak = () => 0.999

describe('pigeon store', () => {
  let store: ReturnType<typeof usePigeonStore>
  const reload = () => {
    setActivePinia(createPinia())
    const again = usePigeonStore()
    return { again, found: again.load() }
  }
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    store = usePigeonStore()
    store.start(3, 1000)
  })

  it('logs every flight, and keeps the log over a reload', () => {
    store.takeOff(false, clear)
    expect(store.history).toEqual([])
    store.land()
    store.takeOff(false, soak)
    expect(store.history.map(round => [round.steps, round.lost, round.payout > 0])).toEqual([[1, false, true], [0, true, false]])
    expect(store.history.at(-1)!.balanceAfter).toBe(store.balance)
    expect(reload().again.history).toEqual(store.history)
  })

  it('takes the bet, clears fountains and pays the landing', () => {
    store.takeOff(false, clear)
    expect([store.balance, store.cleared]).toEqual([99_000, 1])
    store.fly(false, clear)
    store.fly(false, clear)
    expect(store.land()).toBe(true)
    expect(store.lastPayout).toBe(1570)
    expect(store.balance).toBe(100_570)
    expect(store.land()).toBe(false)
  })

  it('loses the bet to a fountain, and the pigeon can go again', () => {
    store.takeOff(false, soak)
    expect(store.phase).toBe('soaked')
    expect(store.land()).toBe(false)
    expect(store.balance).toBe(99_000)
    expect(store.takeOff(false, clear)).toBe(true)
    expect(store.flights).toBe(2)
  })

  it('lands by itself after the tenth fountain', () => {
    store.takeOff(false, clear)
    while (store.phase === 'flying') store.fly(false, clear)
    expect([store.phase, store.cleared, store.lastPayout]).toEqual(['landed', 10, 4920])
  })

  it('draws the same whether or not the fountain gurgles, and scores the two apart', () => {
    for (const gurgling of [true, false]) {
      for (const [draw, phase] of [[0.849, 'flying'], [0.851, 'soaked']] as const) {
        store.start(3, 1000)
        store.takeOff(gurgling, () => draw)
        expect(store.phase).toBe(phase)
      }
    }
    store.start(3, 1000)
    store.takeOff(true, clear)
    store.fly(false, soak)
    expect(store.gurgling).toEqual({ hops: 1, cleared: 1, expected: 0.85 })
    expect(store.quiet).toEqual({ hops: 1, cleared: 0, expected: 0.85 })
  })

  it('keeps the weather a bet was made in', () => {
    store.takeOff(false, clear)
    store.setWeather('stormy')
    expect(store.weather).toBe('breezy')
    store.land()
    store.setWeather('stormy')
    expect(store.weather).toBe('stormy')
  })

  it('resumes mid-flight after a reload, and never undoes a soaking', () => {
    store.takeOff(false, clear)
    const { again, found } = reload()
    expect(found).toBe(true)
    expect([again.phase, again.cleared, again.bet, again.balance]).toEqual(['flying', 1, 1000, 99_000])
    again.fly(false, soak)
    expect(reload().again.phase).toBe('soaked')
  })

  it('repairs a damaged save', () => {
    localStorage.setItem(PIGEON_STORAGE_KEY, JSON.stringify({ active: true, phase: 'flying', cleared: 99, bet: 'x', weather: 'hail', balance: 500, quiet: { hops: 2, cleared: 9 }, gurgling: null }))
    const { again } = reload()
    expect([again.phase, again.weather, again.balance]).toEqual(['ready', 'breezy', 500])
    expect(again.quiet.cleared).toBe(2)
    expect(again.gurgling.hops).toBe(0)
  })

  it('refuses bets outside the limits, and re-buys only when broke', () => {
    store.pendingBet = 99
    expect(store.takeOff(false, clear)).toBe(false)
    store.rebuy()
    expect(store.balance).toBe(100_000)
    store.pendingBet = 100_000
    store.takeOff(false, soak)
    store.rebuy()
    expect([store.balance, store.invested]).toEqual([100_000, 200_000])
  })
})
