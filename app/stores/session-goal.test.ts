import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useFlameoutStore } from './flameout'
import { useLadderStore } from './ladder'
import { usePigeonStore } from './pigeon'

const crash = (goalMultiple: number | null, gameMode: 'classic' | 'double' = 'classic') => {
  const store = useFlameoutStore()
  store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode, goalMultiple })
  return store
}
function round(store: ReturnType<typeof crash>, bet: number, cashAt: number | null) {
  store.setPhase('WAITING')
  store.startRound(cashAt ?? 1)
  expect(store.placeBet(bet)).toBe(true)
  store.setPhase('RUNNING')
  if (cashAt) store.cashOut(cashAt)
  store.setPhase('SETTLING')
  store.settleRound()
  if (store.phase !== 'BUSTED') store.setPhase('WAITING')
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('a crash session with a goal', () => {
  it('starts with the goal and the bet the odds were worked out for', () => {
    expect([crash(1.5).goal, crash(1.5).pendingBet]).toEqual([150_000, 5000])
    const two = crash(1.5, 'double')
    expect([two.pendingBet, two.settings.secondBet]).toEqual([2500, 2500])
    expect([crash(null).goal, crash(null).pendingBet]).toEqual([null, 1000])
  })

  it('stops auto-bet once, when the money first reaches the goal', () => {
    const store = crash(1.25)
    store.updateSettings({ autoBet: true })
    round(store, 10_000, 2)
    expect(store.settings.autoBet).toBe(true)
    round(store, 20_000, 2)
    expect(store.bankroll.balance).toBeGreaterThanOrEqual(125_000)
    expect(store.settings.autoBet).toBe(false)
    store.updateSettings({ autoBet: true })
    round(store, 1000, 2)
    expect(store.settings.autoBet).toBe(true)
  })

  it('ends when you go home, and stays ended after a reload', () => {
    const store = crash(1.5)
    expect(store.goHome()).toBe(false) // nothing played yet
    round(store, 5000, 2)
    store.setPhase('RUNNING')
    expect(store.goHome()).toBe(false) // not in the air
    store.setPhase('WAITING')
    expect(store.goHome()).toBe(true)
    expect(store.canPlaceBet).toBe(false)
    store.startRound(5)
    expect(store.placeBet(1000)).toBe(false)

    setActivePinia(createPinia())
    const again = useFlameoutStore()
    again.loadFromLocalStorage()
    expect([again.cashedOut, again.goal, again.bankroll.balance]).toEqual([true, 150_000, 105_000])
    again.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: 'classic', goalMultiple: 2 })
    expect([again.cashedOut, again.goal]).toEqual([false, 200_000])
  })

  it('has no re-buy with a goal, and still has one without', () => {
    for (const [goal, after] of [[1.5, 0], [null, 100_000]] as const) {
      const store = crash(goal)
      round(store, 100_000, null)
      expect(store.phase).toBe('BUSTED')
      store.rebuy()
      expect(store.bankroll.balance).toBe(after)
    }
  })

  it('reads a session saved before goals as practice', () => {
    crash(1.5).saveToLocalStorage()
    const saved = JSON.parse(localStorage.getItem('flameout-session')!)
    delete saved.goal
    delete saved.cashedOut
    localStorage.setItem('flameout-session', JSON.stringify(saved))
    setActivePinia(createPinia())
    const store = useFlameoutStore()
    store.loadFromLocalStorage()
    expect([store.goal, store.cashedOut]).toEqual([null, false])
  })
})

describe('the Ladder and Fountain Pigeon with a goal', () => {
  it('climbs, goes home and stays home', () => {
    const store = useLadderStore()
    store.start(3, 1000, 1.5)
    expect([store.goal, store.pendingBet]).toEqual([150_000, 5000])
    expect(store.goHome()).toBe(false)
    store.begin(() => 0)
    if (store.phase === 'climbing') {
      expect(store.goHome()).toBe(false)
      store.cash()
    }
    expect(store.goHome()).toBe(true)
    setActivePinia(createPinia())
    const again = useLadderStore()
    again.load()
    expect([again.goal, again.cashedOut, again.canBet]).toEqual([150_000, true, false])
  })

  it('flies, goes home and stays home', () => {
    const store = usePigeonStore()
    store.start(3, 1000, 2)
    expect([store.goal, store.pendingBet]).toEqual([200_000, 5000])
    store.takeOff(false, () => 0)
    expect(store.goHome()).toBe(false)
    store.land()
    expect(store.goHome()).toBe(true)
    setActivePinia(createPinia())
    const again = usePigeonStore()
    again.load()
    expect([again.goal, again.cashedOut, again.canBet]).toEqual([200_000, true, false])
  })

  it('has no re-buy with a goal', () => {
    for (const store of [useLadderStore(), usePigeonStore()]) {
      store.start(3, 1000, 1.5)
      store.balance = 0
      store.rebuy()
      expect(store.balance).toBe(0)
      store.goal = null
      store.rebuy()
      expect(store.balance).toBe(100_000)
    }
  })
})
