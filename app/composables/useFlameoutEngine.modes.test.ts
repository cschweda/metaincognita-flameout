import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useFlameoutStore } from '~/stores/flameout'
import { generateCrashPoint, maxShortTarget, shortPayoutCents, timeToMultiplier } from '~/utils/flameout-math'
import { exitLabel, roundWon } from '~/utils/flameout-round'
import { nextSignal, scoreSignal } from '~/utils/flameout-predictor'
import { mulberry32 } from '~/utils/flameout-rng'
import type { GameMode } from '~/types/flameout'
import { useFlameoutEngine } from './useFlameoutEngine'

describe('Two Bets, Short It and Predictor', () => {
  let store: ReturnType<typeof useFlameoutStore>
  let engine: ReturnType<typeof useFlameoutEngine>

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame']
    })
    localStorage.clear()
    setActivePinia(createPinia())
    store = useFlameoutStore()
    engine = useFlameoutEngine()
  })
  afterEach(() => {
    engine.cleanup()
    vi.useRealTimers()
  })

  function fly(mode: GameMode, crashPoint: number, bet = 1000) {
    store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: mode })
    store.startRound(crashPoint)
    engine.placeBetAndStart(bet)
  }
  function jumpTo(multiplier: number) {
    vi.setSystemTime(store.currentRound!.startedAt + Math.ceil(timeToMultiplier(multiplier)))
    vi.advanceTimersByTime(16)
  }

  it('stakes both bets and flies on after the first is out', () => {
    fly('double', 10)
    expect(store.bankroll.balance).toBe(98_000)
    jumpTo(1.6)
    expect(store.phase).toBe('RUNNING')
    expect(store.currentRound!.cashoutMultiplier).toBe(1.5)
    jumpTo(5.1)
    expect(store.phase).toBe('CRASHED')
    expect(store.exploded).toBe(false)
    store.settleRound()
    expect(store.bankroll.balance).toBe(98_000 + 1500 + 5000)
    expect(store.roundHistory[0]).toMatchObject({ bet: 2000, payout: 6500, profit: 4500 })
    expect(exitLabel(store.roundHistory[0]!)).toBe('1.50× / 5.00×')
  })

  it('counts "the safe bet won" as the loss it is', () => {
    fly('double', 3)
    jumpTo(3.2)
    expect(store.exploded).toBe(true)
    store.settleRound()
    expect(store.roundHistory[0]!.profit).toBe(-500)
    expect(roundWon(store.roundHistory[0]!)).toBe(false)
    expect(store.bankroll.roundsLost).toBe(1)
  })

  it('pays both targets when one frame gap spans them and the crash', () => {
    fly('double', 6)
    jumpTo(9)
    expect(store.exploded).toBe(false)
    expect(store.bankroll.totalReturned).toBe(6500)
  })

  it('cashes each bet by hand, once', () => {
    fly('double', 20)
    store.updateSettings({ autoCashoutTarget: null, secondCashoutTarget: null })
    jumpTo(1.3)
    expect(engine.cashOut('second')).toBe(true)
    expect(engine.cashOut('second')).toBe(false)
    expect(store.phase).toBe('RUNNING')
    jumpTo(2)
    expect(engine.cashOut()).toBe(true)
    expect(store.phase).toBe('CRASHED')
  })

  it('keeps a half-cashed round across a reload', () => {
    fly('double', 3)
    jumpTo(1.6)
    engine.cleanup()
    const started = store.currentRound!.startedAt
    setActivePinia(createPinia())
    const again = useFlameoutStore()
    again.loadFromLocalStorage()
    vi.setSystemTime(started + timeToMultiplier(4))
    useFlameoutEngine().resolveInterrupted()
    expect(again.roundHistory[0]).toMatchObject({ bet: 2000, payout: 1500 })
    expect(again.bankroll.totalReturned).toBe(1500)
  })

  it('refuses two bets the balance cannot cover, and plays one when the second is off', () => {
    fly('double', 3, 99_500)
    expect(store.phase).toBe('WAITING')
    store.updateSettings({ secondBet: 0 })
    expect(engine.placeBetAndStart(99_500)).toBe(true)
    expect(store.currentRound!.second).toBeUndefined()
  })

  it('pays a short when the round crashes below the target, and not at it', () => {
    fly('short', 1.99)
    expect(store.canCashOut).toBe(false)
    jumpTo(2.1)
    expect(store.currentRound!.cashedOut).toBe(true)
    expect(store.bankroll.totalReturned).toBe(1883)

    fly('short', 2)
    jumpTo(2.05)
    expect(store.phase).toBe('CRASHED')
    expect(store.exploded).toBe(false)
    expect(store.bankroll.totalReturned).toBe(0)
  })

  it('wins a short on an instant crash', () => {
    fly('short', 1)
    jumpTo(1.02)
    expect(store.roundResult!.won).toBe(true)
  })

  it('keeps the house edge on a short at every target', () => {
    const random = mulberry32(5)
    const targets = [1.1, 1.5, 2, 5, maxShortTarget(3)]
    const returned = targets.map(() => 0)
    const N = 1_000_000
    for (let i = 0; i < N; i++) {
      const { crashPoint } = generateCrashPoint(3, random)
      targets.forEach((t, k) => {
        if (crashPoint < t) returned[k]! += shortPayoutCents(100_000, t, 3)
      })
    }
    returned.forEach(r => expect(Math.abs(r / (N * 100_000) - 0.97)).toBeLessThan(0.012))
    for (const edge of [0.5, 3, 10]) expect(shortPayoutCents(100, maxShortTarget(edge), edge)).toBeGreaterThan(100)
  })

  it('scores predictor calls, sells VIP once, and calls no better for it', () => {
    fly('predictor', 5)
    const { signal } = store.predictor
    jumpTo(5.2)
    store.settleRound()
    expect(store.predictor.free).toMatchObject({ calls: 1, hits: 1 })
    expect(store.predictor.free.chance).toBeCloseTo(0.97 / signal, 10)

    store.setPhase('WAITING')
    const before = store.bankroll.balance
    expect(store.buyVip()).toBe(true)
    expect(store.buyVip()).toBe(false)
    expect(before - store.bankroll.balance).toBe(2500)
    expect(store.bankroll.sideGameNet).toBe(-2500)

    // Score the calls directly: settling 20,000 full rounds proves no more
    const predictor = { ...store.predictor, paid: { calls: 0, hits: 0, claimed: 0, chance: 0 } }
    const random = mulberry32(9)
    for (let i = 0; i < 20_000; i++) {
      scoreSignal(predictor, generateCrashPoint(3, random).crashPoint, 3)
      Object.assign(predictor, nextSignal(true, random))
    }
    const { calls, hits, chance } = predictor.paid
    expect(calls).toBe(20_000)
    expect(Math.abs(hits - chance) / calls).toBeLessThan(0.018)
  })
})
