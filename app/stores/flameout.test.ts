import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import type { GameMode } from '~/types/flameout'
import { useFlameoutStore } from './flameout'

function freshStore() {
  setActivePinia(createPinia())
  const store = useFlameoutStore()
  store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: 'classic' })
  return store
}

function playRound(store: ReturnType<typeof useFlameoutStore>, opts: { bet?: number, cashoutAt?: number | null } = {}) {
  const { bet = 100, cashoutAt = null } = opts
  store.startRound(2.0)
  store.placeBet(bet)
  if (cashoutAt !== null) store.cashOut(cashoutAt)
  store.settleRound()
}

describe('flameout store', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('round ids', () => {
    it('assigns monotonically increasing ids', () => {
      const store = freshStore()
      playRound(store)
      playRound(store)
      playRound(store)
      expect(store.roundHistory.map(r => r.id)).toEqual([1, 2, 3])
    })

    it('does not reuse ids after the 1000-round history trim', () => {
      const store = freshStore()
      store.bankroll.balance = 10_000_000
      for (let i = 0; i < 1005; i++) {
        playRound(store, { bet: 100, cashoutAt: 1.5 })
      }
      expect(store.roundHistory.length).toBe(1000)
      const ids = store.roundHistory.map(r => r.id)
      expect(new Set(ids).size).toBe(1000)
      expect(ids[ids.length - 1]).toBe(1005)
    })
  })

  describe('side game accounting', () => {
    it('keeps side-game results out of totalReturned and empirical RTP', () => {
      const store = freshStore()
      store.startRound(2.0)
      store.placeBet(100)
      store.applySideGameDelta(5000)
      store.settleRound()

      expect(store.bankroll.sideGameNet).toBe(5000)
      expect(store.bankroll.totalReturned).toBe(0)
      expect(store.empiricalRTP).toBe(0)
      // Balance still moved: 100000 - 100 bet + 5000 bonus
      expect(store.bankroll.balance).toBe(104_900)
    })

    it('splits P&L into the crash game and the side game, through a re-buy too', () => {
      const store = freshStore() // $1,000
      expect(store.showProfitSplit).toBe(false)

      playRound(store, { bet: 1000 }) // lose $10 on the crash game
      store.applySideGameDelta(2500) // win $25 in the side game
      expect(store.showProfitSplit).toBe(true)
      expect(store.profitLoss).toBe(1500)
      expect(store.crashProfitLoss).toBe(-1000)
      expect(store.crashProfitLoss).toBe(store.bankroll.totalReturned - store.bankroll.totalWagered)

      playRound(store, { bet: 2000, cashoutAt: 1.5 }) // win $10
      expect(store.crashProfitLoss).toBe(0)

      store.rebuy()
      expect(store.crashProfitLoss).toBe(0)
      expect(store.profitLoss).toBe(2500)
    })

    it('refuses a hazard the balance cannot cover instead of trimming it', () => {
      // Trimming made hazards free for an all-in player while bonuses paid
      const store = freshStore()
      store.bankroll.balance = 300
      expect(store.applySideGameDelta(-5000)).toBe(false)
      expect(store.bankroll.balance).toBe(300)
      expect(store.bankroll.sideGameNet).toBe(0)

      expect(store.applySideGameDelta(-300)).toBe(true)
      expect(store.bankroll.balance).toBe(0)
      expect(store.bankroll.sideGameNet).toBe(-300)
    })

    it('a jackpot spin takes the stake at once and pays only at the reveal', () => {
      const store = freshStore()
      store.startRound(5)
      store.placeBet(1000)
      const before = store.bankroll.balance

      expect(store.startJackpotSpin(200, 1000)).toBe(true)
      expect(store.jackpotSpinActive).toBe(true)
      expect(store.bankroll.balance).toBe(before - 200) // result not visible yet
      expect(store.startJackpotSpin(200, 1000)).toBe(false) // one spin at a time

      store.revealJackpotSpin()
      store.revealJackpotSpin() // idempotent
      expect(store.bankroll.balance).toBe(before + 800)
      expect(store.bankroll.sideGameNet).toBe(800)
      expect(store.bankroll.totalReturned).toBe(0)

      store.endJackpotSpin()
      expect(store.jackpotSpinActive).toBe(false)
      expect(store.pendingSpin).toBeNull()
      expect(store.bankroll.balance).toBe(before + 800)
    })

    it('refuses a spin the balance cannot stake', () => {
      const store = freshStore()
      store.startRound(5)
      store.placeBet(1000)
      store.bankroll.balance = 150
      expect(store.startJackpotSpin(200, 1000)).toBe(false)
      expect(store.bankroll.balance).toBe(150)
      expect(store.jackpotSpinActive).toBe(false)
    })

    it('a reload mid-spin keeps the payout and the full time freeze', () => {
      const store = freshStore()
      store.startRound(5)
      store.placeBet(1000)
      store.setPhase('RUNNING')
      store.beginRun()
      const startedAt = store.currentRound!.startedAt
      const before = store.bankroll.balance
      store.startJackpotSpin(200, 400) // persists

      const reloaded = useFlameoutStore(createPinia())
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.jackpotSpinActive).toBe(false)
      expect(reloaded.pendingSpin).toBeNull()
      expect(reloaded.bankroll.balance).toBe(before + 200)
      // The freeze the spin was due (elapsed, capped at the spin length)
      const frozen = reloaded.currentRound!.startedAt - startedAt
      expect(frozen).toBeGreaterThanOrEqual(0)
      expect(frozen).toBeLessThanOrEqual(2500)
    })

    it('persists side-game deltas the moment they apply', () => {
      const store = freshStore()
      store.startRound(2.0)
      store.placeBet(100)
      store.applySideGameDelta(700)

      // A reload right now must not roll the collected item back
      const saved = JSON.parse(localStorage.getItem('flameout-session')!)
      expect(saved.bankroll.sideGameNet).toBe(700)
      expect(saved.bankroll.balance).toBe(store.bankroll.balance)
    })

    it('endJackpotSpin clears the freeze flag and persists the shifted clock', () => {
      const store = freshStore()
      store.startRound(3.0)
      store.placeBet(100)
      store.setPhase('RUNNING')
      store.saveToLocalStorage()

      store.jackpotSpinActive = true
      store.shiftRoundStart(2500)
      store.endJackpotSpin()

      expect(store.jackpotSpinActive).toBe(false)
      const saved = JSON.parse(localStorage.getItem('flameout-session')!)
      expect(saved.currentRound.startedAt).toBe(store.currentRound!.startedAt)
    })
  })

  describe('bet validation', () => {
    it('reports success from placeBet and rejects invalid bets without mutating state', () => {
      const store = freshStore()
      store.startRound(2.0)
      const balance = store.bankroll.balance

      expect(store.placeBet(0)).toBe(false) // below minBet
      expect(store.placeBet(store.settings.maxBet + 1)).toBe(false)
      expect(store.bankroll.balance).toBe(balance)
      expect(store.currentRound!.betAmount).toBe(0)

      expect(store.placeBet(1000)).toBe(true)
      expect(store.bankroll.balance).toBe(balance - 1000)
    })
  })

  describe('instant-crash flag', () => {
    it('carries the instant flag from startRound into the round record', () => {
      const store = freshStore()
      store.startRound(1.0, true)
      store.placeBet(100)
      store.settleRound()
      expect(store.roundHistory[0]!.instant).toBe(true)
    })

    it('records instant: false for ordinary rounds', () => {
      const store = freshStore()
      playRound(store, { cashoutAt: 1.5 })
      expect(store.roundHistory[0]!.instant).toBe(false)
    })

    it('persists the flag on in-flight rounds', () => {
      const store = freshStore()
      store.startRound(1.0, true)
      store.placeBet(100)
      store.setPhase('RUNNING')
      store.saveToLocalStorage()

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.currentRound!.instant).toBe(true)
    })
  })

  describe('cashout guards', () => {
    it('blocks cashout while a jackpot spin is active', () => {
      const store = freshStore()
      store.startRound(5.0)
      store.placeBet(100)
      store.setPhase('RUNNING')
      expect(store.canCashOut).toBe(true)
      store.jackpotSpinActive = true
      expect(store.canCashOut).toBe(false)
    })
  })

  describe('cashout multiplier guard', () => {
    it('refuses a multiplier the round never reached', () => {
      const store = freshStore()
      store.startRound(2.0)
      store.placeBet(100)
      const balance = store.bankroll.balance

      expect(store.cashOut(2.01)).toBe(false)
      expect(store.cashOut(Number.NaN)).toBe(false)
      expect(store.cashOut(0.5)).toBe(false)
      expect(store.currentRound!.cashedOut).toBe(false)
      expect(store.bankroll.balance).toBe(balance)

      expect(store.cashOut(2.0)).toBe(true) // a tie still wins
    })

    it('rejects fractional-cent bets', () => {
      const store = freshStore()
      store.startRound(2.0)
      expect(store.placeBet(100.5)).toBe(false)
      expect(store.bankroll.balance).toBe(100_000)
    })
  })

  describe('re-buy and drawdown accounting', () => {
    it('keeps the lost bankroll in P&L after a re-buy', () => {
      const store = freshStore() // $1,000
      store.pendingBet = 100_000
      playRound(store, { bet: 100_000 }) // all-in, lost
      expect(store.phase).toBe('BUSTED')
      expect(store.profitLoss).toBe(-100_000)

      store.rebuy()
      expect(store.bankroll.balance).toBe(100_000)
      expect(store.bankroll.initialBalance).toBe(200_000)
      expect(store.profitLoss).toBe(-100_000) // not reset to zero
    })

    it('reports the worst drawdown, not the current distance from the peak', () => {
      const store = freshStore() // $1,000
      playRound(store, { bet: 40_000 }) // lose $400 → $600
      expect(store.maxDrawdown).toBe(40_000)

      playRound(store, { bet: 60_000, cashoutAt: 2 }) // win → $1,200, new peak
      expect(store.bankroll.peakBalance).toBe(120_000)
      expect(store.maxDrawdown).toBe(40_000) // the old drop is still the max
    })

    it('carries the bust through a re-buy as the max drawdown', () => {
      const store = freshStore()
      playRound(store, { bet: 100_000 })
      store.rebuy()
      expect(store.maxDrawdown).toBe(100_000)
    })

    it('does not count a bet in flight as a drop', () => {
      const store = freshStore()
      store.startRound(5)
      store.setPhase('RUNNING')
      store.placeBet(50_000)
      expect(store.maxDrawdown).toBe(0)
      store.cashOut(2)
      store.settleRound()
      expect(store.maxDrawdown).toBe(0)
    })
  })

  describe('bet problem message', () => {
    it('says why Place Bet is disabled, and nothing when it is not', () => {
      const store = freshStore() // $1,000, pending $10
      expect(store.betProblem).toBeNull()

      store.pendingBet = 0
      expect(store.betProblem).toBe('Minimum bet is $1.00')

      store.pendingBet = 100_001
      expect(store.betProblem).toBe('Bet is more than your balance ($1000.00)')

      store.bankroll.balance = 500_000
      expect(store.betProblem).toBe('Maximum bet is $1000.00')
    })
  })

  describe('session held by another tab', () => {
    it('blocks betting and cashing out until this tab is chosen again', () => {
      const store = freshStore()
      store.startRound(5.0)
      store.heldByOtherTab = true
      expect(store.canPlaceBet).toBe(false)
      expect(store.placeBet(100)).toBe(false)

      store.heldByOtherTab = false
      expect(store.placeBet(100)).toBe(true)
      store.setPhase('RUNNING')
      store.heldByOtherTab = true
      expect(store.canCashOut).toBe(false)
    })

    it('is never persisted', () => {
      const store = freshStore()
      store.heldByOtherTab = true
      store.saveToLocalStorage()
      expect(JSON.parse(localStorage.getItem('flameout-session')!).heldByOtherTab).toBeUndefined()
    })
  })

  describe('round timing', () => {
    it('shiftRoundStart pushes the start timestamp forward (freezes elapsed)', () => {
      const store = freshStore()
      store.startRound(2.0)
      const before = store.currentRound!.startedAt
      store.shiftRoundStart(1234)
      expect(store.currentRound!.startedAt).toBe(before + 1234)
    })
  })

  describe('persistence', () => {
    it('round-trips a session through localStorage', () => {
      const store = freshStore()
      playRound(store, { bet: 200, cashoutAt: 1.8 })
      store.applySideGameDelta(700)
      store.saveToLocalStorage()

      const reloaded = useFlameoutStore(createPinia())
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.roundHistory.length).toBe(1)
      expect(reloaded.bankroll.sideGameNet).toBe(700)
      expect(reloaded.nextRoundId).toBe(2)
      expect(reloaded.currentRound).toBeNull()
    })

    it('migrates v1 payloads (no version, sideGameNet, or nextRoundId)', () => {
      const v1 = {
        settings: { houseEdgePercent: 5, startingBankroll: 50_000, speedFactor: 2, gameMode: 'classic' },
        bankroll: {
          balance: 42_000,
          initialBalance: 50_000,
          peakBalance: 51_000,
          totalWagered: 9000,
          totalReturned: 1000,
          roundsPlayed: 9,
          roundsWon: 2,
          roundsLost: 7,
          currentStreak: -3,
          longestWinStreak: 2,
          longestLossStreak: 4
        },
        roundHistory: [
          { id: 8, crashPoint: 1.5, bet: 100, cashoutMultiplier: null, payout: 0, profit: -100, balanceAfter: 42_100, timestamp: 1 },
          { id: 9, crashPoint: 2.5, bet: 100, cashoutMultiplier: 2.0, payout: 200, profit: 100, balanceAfter: 42_000, timestamp: 2 }
        ],
        pendingBet: 500,
        phase: 'WAITING'
      }
      localStorage.setItem('flameout-session', JSON.stringify(v1))

      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.bankroll.balance).toBe(42_000)
      expect(store.bankroll.sideGameNet).toBe(0)
      expect(store.nextRoundId).toBe(10)
      expect(store.settings.houseEdgePercent).toBe(5)
    })

    it('rejects corrupt payloads without poisoning state', () => {
      localStorage.setItem('flameout-session', '{"bankroll": "not an object"')
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(false)
      expect(store.phase).toBe('SETUP')
    })

    it('rebuilds hostile history rows instead of trusting them', () => {
      localStorage.setItem('flameout-session', JSON.stringify({
        version: 3,
        settings: {},
        bankroll: { balance: 1234.5 },
        pendingBet: -50.4,
        nextRoundId: 1, // lower than the history's own ids
        roundHistory: [
          { id: 7, crashPoint: 2.5, bet: 100, cashoutMultiplier: 2, payout: 200, profit: 100, balanceAfter: 1100, timestamp: 1 },
          { id: 'x', crashPoint: 2 }, // non-numeric id
          { id: 8, crashPoint: 0.5 }, // impossible crash point
          { id: 9, crashPoint: 3, bet: 'lots', profit: null, cashoutMultiplier: '<img>' },
          null
        ]
      }))

      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)

      expect(store.roundHistory.map(r => r.id)).toEqual([7, 9])
      expect(store.roundHistory[1]).toMatchObject({ bet: 0, profit: 0, payout: 0, cashoutMultiplier: null })
      expect(store.nextRoundId).toBe(10) // past every surviving id, never NaN
      expect(store.pendingBet).toBe(0)
      expect(store.bankroll.balance).toBe(1235)
    })

    it('persists and restores an in-flight round with its phase', () => {
      const store = freshStore()
      store.startRound(2.5)
      store.placeBet(500)
      store.setPhase('RUNNING')
      store.saveToLocalStorage()

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.phase).toBe('RUNNING')
      expect(reloaded.currentRound).not.toBeNull()
      expect(reloaded.currentRound!.crashPoint).toBe(2.5)
      expect(reloaded.currentRound!.betAmount).toBe(500)
      expect(reloaded.currentRound!.startedAt).toBe(store.currentRound!.startedAt)
    })

    it('pulls a round start from the future back to now, so the round can end', () => {
      const payload = {
        version: 4,
        settings: {},
        bankroll: { balance: 50_000 },
        roundHistory: [],
        phase: 'RUNNING',
        currentRound: { crashPoint: 2, betAmount: 1000, startedAt: Date.now() + 1e12 }
      }
      localStorage.setItem('flameout-session', JSON.stringify(payload))
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.currentRound!.startedAt).toBeLessThanOrEqual(Date.now())
    })

    it('parks at WAITING when an in-flight phase has no usable round', () => {
      const payload = {
        version: 3,
        settings: {},
        bankroll: { balance: 50_000 },
        roundHistory: [],
        pendingBet: 1000,
        phase: 'RUNNING',
        currentRound: { crashPoint: 'corrupt' }
      }
      localStorage.setItem('flameout-session', JSON.stringify(payload))
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.phase).toBe('WAITING')
      expect(store.currentRound).toBeNull()
    })

    it('applies the current minimum bet to an older session, and offers a re-buy if it is stranded', () => {
      const payload = {
        version: 3,
        settings: { minBet: 10 }, // saved when the minimum was $0.10
        bankroll: { balance: 60 }, // 60¢ — playable then, not now
        roundHistory: [],
        pendingBet: 50,
        phase: 'WAITING'
      }
      localStorage.setItem('flameout-session', JSON.stringify(payload))
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.settings.minBet).toBe(100)
      expect(store.phase).toBe('BUSTED')
    })

    it('initializeGame persists the fresh session immediately', () => {
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: 'classic' })

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.phase).toBe('WAITING')
      expect(reloaded.bankroll.balance).toBe(100_000)
    })

    it('clamps hostile settings payloads to the documented ranges', () => {
      const payload = {
        version: 3,
        settings: {
          houseEdgePercent: -50,
          startingBankroll: -5,
          minBet: 'ten',
          maxBet: 1e12,
          speedFactor: 999,
          autoCashoutTarget: 0.5,
          autoBet: 'yes',
          gameMode: 'bogus'
        },
        bankroll: {},
        roundHistory: [],
        pendingBet: 1000,
        phase: 'WAITING'
      }
      localStorage.setItem('flameout-session', JSON.stringify(payload))

      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.settings.houseEdgePercent).toBe(0.5)
      expect(store.settings.startingBankroll).toBe(100)
      expect(store.settings.minBet).toBe(100)
      expect(store.settings.maxBet).toBe(100_000_000)
      expect(store.settings.speedFactor).toBe(10)
      expect(store.settings.autoCashoutTarget).toBeNull()
      expect(store.settings.autoBet).toBe(false)
      expect(store.settings.gameMode).toBe('classic')
    })

    it('coerces non-numeric bankroll fields to safe defaults', () => {
      const payload = {
        version: 2,
        settings: {},
        bankroll: { balance: 'NaN-city', totalWagered: null },
        roundHistory: [],
        pendingBet: 1000,
        phase: 'WAITING'
      }
      localStorage.setItem('flameout-session', JSON.stringify(payload))
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      expect(store.loadFromLocalStorage()).toBe(true)
      expect(store.bankroll.balance).toBe(0)
      expect(store.bankroll.totalWagered).toBe(0)
      expect(store.empiricalRTP).toBe(0)
    })
  })

  describe('setup validation', () => {
    it('clamps out-of-range setup values to safe bounds', () => {
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      store.initializeGame({
        houseEdgePercent: -5,
        startingBankroll: 0,
        speedFactor: 99,
        gameMode: 'nonsense' as GameMode
      })
      expect(store.settings.houseEdgePercent).toBe(0.5)
      expect(store.settings.startingBankroll).toBe(100) // $1 floor, in cents
      expect(store.settings.speedFactor).toBe(10)
      expect(store.settings.gameMode).toBe('classic')
    })

    it('falls back to defaults for non-numeric setup values', () => {
      setActivePinia(createPinia())
      const store = useFlameoutStore()
      store.initializeGame({
        houseEdgePercent: Number.NaN,
        startingBankroll: Number.NaN,
        speedFactor: Number.NaN,
        gameMode: 'classic'
      })
      expect(store.settings.houseEdgePercent).toBe(3)
      expect(store.settings.startingBankroll).toBe(100_000) // $1,000 default
      expect(store.settings.speedFactor).toBe(1)
    })
  })

  describe('streak bookkeeping', () => {
    it('flips streaks correctly across wins and losses', () => {
      const store = freshStore()
      playRound(store, { cashoutAt: null })
      playRound(store, { cashoutAt: null })
      expect(store.bankroll.currentStreak).toBe(-2)
      playRound(store, { cashoutAt: 1.5 })
      expect(store.bankroll.currentStreak).toBe(1)
      expect(store.bankroll.longestLossStreak).toBe(2)
    })
  })
})
