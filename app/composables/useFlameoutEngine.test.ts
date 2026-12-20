import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useFlameoutStore } from '~/stores/flameout'
import { timeToMultiplier } from '~/utils/flameout-math'
import { useFlameoutEngine } from './useFlameoutEngine'

/**
 * Drives the engine with faked rAF + Date so wall-clock scenarios
 * (frame gaps, background tabs, closed tabs) are reproducible.
 */

function elapsedFor(multiplier: number): number {
  return Math.ceil(timeToMultiplier(multiplier, 1))
}

describe('useFlameoutEngine', () => {
  let store: ReturnType<typeof useFlameoutStore>
  let engine: ReturnType<typeof useFlameoutEngine>

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame']
    })
    localStorage.clear()
    setActivePinia(createPinia())
    store = useFlameoutStore()
    store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: 'classic' })
    engine = useFlameoutEngine()
  })

  afterEach(() => {
    engine.cleanup()
    vi.useRealTimers()
  })

  function startRoundWithBet(crashPoint: number, bet = 1000) {
    store.startRound(crashPoint)
    engine.placeBetAndStart(bet)
  }

  describe('auto-cashout', () => {
    it('pays exactly the target when a frame lands past it', () => {
      store.updateSettings({ autoCashoutTarget: 2 })
      startRoundWithBet(10)

      // Next frame arrives late — the multiplier is ~2.5 by then
      vi.setSystemTime(Date.now() + elapsedFor(2.5))
      vi.advanceTimersByTime(16) // fire the single pending frame

      expect(store.currentRound!.cashedOut).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBe(2)
      // 1000 bet at exactly 2× → 2000 back, not the frame's overshoot
      expect(store.bankroll.totalReturned).toBe(2000)
    })

    it('wins in game-time order when one frame gap spans both target and crash', () => {
      store.updateSettings({ autoCashoutTarget: 2 })
      startRoundWithBet(3)

      // Background tab: the next frame lands past the crash point too
      vi.setSystemTime(Date.now() + elapsedFor(4.8))
      vi.advanceTimersByTime(16) // fire the single pending frame

      // The target (2×) was reached before the crash (3×) in game time → win
      expect(store.currentRound!.cashedOut).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBe(2)
    })

    it('wins an exact tie (target equals the crash point), like the Strategy Lab', () => {
      // P(win at target m) must be P(crash >= m) = rtp/m for the advertised
      // math to hold — a tie-loses rule quietly adds ~0.5pp of extra edge.
      store.updateSettings({ autoCashoutTarget: 3 })
      startRoundWithBet(3)

      vi.setSystemTime(Date.now() + elapsedFor(3.2))
      vi.advanceTimersByTime(16) // fire the single pending frame

      expect(store.currentRound!.cashedOut).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBe(3)
      expect(store.bankroll.totalReturned).toBe(3000)
    })

    it('still loses when the target sits above the crash point', () => {
      store.updateSettings({ autoCashoutTarget: 3.5 })
      startRoundWithBet(3)

      vi.setSystemTime(Date.now() + elapsedFor(4.8))
      vi.advanceTimersByTime(16) // fire the single pending frame

      expect(store.currentRound!.cashedOut).toBe(false)
      expect(store.phase).toBe('CRASHED')
      expect(store.currentRound!.currentMultiplier).toBe(3)
    })
  })

  describe('manual cashout', () => {
    it('cannot cash out a round that already crashed while no frame ran', () => {
      startRoundWithBet(1.5, 1000)
      const balanceAfterBet = store.bankroll.balance

      // Frames stop (hidden / occluded tab) but the clock keeps going: the
      // display still says ~1.00× long after the 1.5× crash point passed.
      vi.setSystemTime(Date.now() + elapsedFor(1.5) + 3000)

      expect(engine.cashOut()).toBe(false)
      expect(store.currentRound!.cashedOut).toBe(false)
      expect(store.phase).toBe('CRASHED')
      expect(store.bankroll.balance).toBe(balanceAfterBet)
      expect(store.bankroll.totalReturned).toBe(0)
    })

    it('pays the clock, not the stale frame, when the round is still alive', () => {
      startRoundWithBet(10, 1000)
      vi.setSystemTime(Date.now() + elapsedFor(2))

      expect(engine.cashOut()).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBeGreaterThanOrEqual(2)
      expect(store.currentRound!.cashoutMultiplier).toBeLessThan(2.05)
    })

    it('wins an exact tie with the crash point, like auto-cashout does', () => {
      startRoundWithBet(2, 1000)
      vi.setSystemTime(Date.now() + elapsedFor(2)) // display reads 2.00×

      expect(engine.cashOut()).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBe(2)
      expect(store.bankroll.totalReturned).toBe(2000)
    })

    it('refuses a 1.00× refund — on an instant round or any other', () => {
      startRoundWithBet(5, 1000)
      expect(engine.cashOut()).toBe(false) // nothing to cash at 1.00×
      expect(store.currentRound!.cashedOut).toBe(false)
      expect(store.phase).toBe('RUNNING')
      engine.cleanup()

      store.settleRound()
      store.setPhase('WAITING')
      startRoundWithBet(1, 1000) // forced instant
      expect(engine.cashOut()).toBe(false)
      vi.setSystemTime(Date.now() + elapsedFor(1.01))
      expect(engine.cashOut()).toBe(false)
      expect(store.phase).toBe('CRASHED')
      expect(store.bankroll.totalReturned).toBe(0)
    })

    it('honours an auto-cashout target the stalled loop never got to fire', () => {
      store.updateSettings({ autoCashoutTarget: 2 })
      startRoundWithBet(3, 1000)
      vi.setSystemTime(Date.now() + elapsedFor(3) + 3000)

      // Target was reached before the crash in game time — it wins, at 2×
      expect(engine.cashOut()).toBe(true)
      expect(store.currentRound!.cashoutMultiplier).toBe(2)
      expect(store.bankroll.totalReturned).toBe(2000)
    })
  })

  describe('bet gating', () => {
    it('refuses to start the run when the bet is rejected', () => {
      store.startRound(2.0)
      const balance = store.bankroll.balance

      // 0 is below minBet — placeBet rejects it, so no round may start
      expect(engine.placeBetAndStart(0)).toBe(false)
      expect(store.phase).toBe('WAITING')
      expect(store.currentRound!.betAmount).toBe(0)
      expect(store.bankroll.balance).toBe(balance)
    })

    it('auto-bet stays at the betting screen when the pending bet is invalid', () => {
      store.updateSettings({ autoBet: true })
      store.pendingBet = 0 // e.g. the bet input was cleared

      engine.startBettingPhase()

      // No ghost round: the phase parks at WAITING instead of launching a
      // betless flight (which auto-bet would then loop forever).
      expect(store.phase).toBe('WAITING')
      // …and the outcome drawn for the rejected bet is not left behind
      expect(store.currentRound).toBeNull()
    })

    it('draws the crash point with the bet, never while the player is deciding', () => {
      engine.startBettingPhase()

      // Betting screen: nothing to peek at, in memory or in storage
      expect(store.phase).toBe('WAITING')
      expect(store.currentRound).toBeNull()
      store.saveToLocalStorage()
      expect(JSON.parse(localStorage.getItem('flameout-session')!).currentRound).toBeNull()

      expect(engine.placeBetAndStart(1000)).toBe(true)
      expect(store.currentRound!.crashPoint).toBeGreaterThanOrEqual(1)
      expect(store.currentRound!.betAmount).toBe(1000)
    })

    it('auto-bet resumes the loop when the betting screen opens', () => {
      store.updateSettings({ autoBet: true })
      store.pendingBet = 1000

      engine.startBettingPhase()

      expect(store.currentRound!.betAmount).toBe(1000)
      expect(['RUNNING', 'CRASHED']).toContain(store.phase) // CRASHED on an instant
    })
  })

  describe('resolveInterrupted', () => {
    it('settles an overdue crash without starting the next round', () => {
      startRoundWithBet(1.5, 1000)
      const balanceAfterBet = store.bankroll.balance
      engine.cleanup()

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)

      vi.setSystemTime(Date.now() + elapsedFor(1.5) + 5000)
      const resumedEngine = useFlameoutEngine()
      resumedEngine.resolveInterrupted()

      // Settled immediately — no timers, no next round staged
      expect(reloaded.roundHistory.length).toBe(1)
      expect(reloaded.roundHistory[0]!.profit).toBe(-1000)
      expect(reloaded.bankroll.balance).toBe(balanceAfterBet)
      expect(reloaded.phase).toBe('WAITING')
      expect(reloaded.currentRound).toBeNull()

      vi.advanceTimersByTime(5000)
      expect(reloaded.currentRound).toBeNull() // still nothing auto-started
      expect(reloaded.phase).toBe('WAITING')
    })

    it('applies an overdue auto-cashout win without starting the next round', () => {
      store.updateSettings({ autoCashoutTarget: 2 })
      startRoundWithBet(10, 1000)
      engine.cleanup()

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)

      vi.setSystemTime(Date.now() + elapsedFor(3))
      const resumedEngine = useFlameoutEngine()
      resumedEngine.resolveInterrupted()

      expect(reloaded.roundHistory.length).toBe(1)
      expect(reloaded.roundHistory[0]!.cashoutMultiplier).toBe(2)
      expect(reloaded.roundHistory[0]!.payout).toBe(2000)
      expect(reloaded.phase).toBe('WAITING')

      vi.advanceTimersByTime(5000)
      expect(reloaded.currentRound).toBeNull()
    })

    it('leaves a genuinely live round untouched', () => {
      startRoundWithBet(100, 1000) // crash far in the future
      engine.cleanup()

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)

      vi.setSystemTime(Date.now() + elapsedFor(1.5))
      const resumedEngine = useFlameoutEngine()
      resumedEngine.resolveInterrupted()

      expect(reloaded.phase).toBe('RUNNING')
      expect(reloaded.roundHistory.length).toBe(0)
      expect(reloaded.currentRound!.cashedOut).toBe(false)
    })

    it('finishes a round interrupted during the result pause', () => {
      startRoundWithBet(10)
      vi.setSystemTime(Date.now() + elapsedFor(1.5))
      vi.advanceTimersByTime(16)
      engine.cashOut() // phase CRASHED, settle timer pending
      engine.cleanup() // …and killed

      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.phase).toBe('CRASHED')

      const resumedEngine = useFlameoutEngine()
      resumedEngine.resolveInterrupted()

      expect(reloaded.roundHistory.length).toBe(1)
      expect(reloaded.phase).toBe('WAITING')
      expect(reloaded.currentRound).toBeNull()
    })
  })

  describe('in-flight persistence', () => {
    it('persists the round the moment the bet starts', () => {
      startRoundWithBet(2.5, 700)

      const raw = localStorage.getItem('flameout-session')
      expect(raw).not.toBeNull()
      const saved = JSON.parse(raw!)
      expect(saved.phase).toBe('RUNNING')
      expect(saved.currentRound?.crashPoint).toBe(2.5)
      expect(saved.currentRound?.betAmount).toBe(700)
    })

    it('persists a manual cashout before the round settles', () => {
      startRoundWithBet(10)
      vi.setSystemTime(Date.now() + elapsedFor(1.5))
      vi.advanceTimersByTime(16) // fire the single pending frame
      engine.cashOut()

      const raw = localStorage.getItem('flameout-session')
      expect(raw).not.toBeNull()
      const saved = JSON.parse(raw!)
      expect(saved.phase).toBe('CRASHED')
      expect(saved.currentRound?.cashedOut).toBe(true)
    })

    it('resolves a crash that happened while the app was closed', () => {
      startRoundWithBet(1.5, 1000)
      const balanceAfterBet = store.bankroll.balance
      engine.cleanup() // tab closed — loop and timers die with it

      // Fresh app start: new pinia, state restored from localStorage,
      // and the crash point has long passed in wall-clock time.
      setActivePinia(createPinia())
      const reloaded = useFlameoutStore()
      expect(reloaded.loadFromLocalStorage()).toBe(true)
      expect(reloaded.phase).toBe('RUNNING')

      vi.setSystemTime(Date.now() + elapsedFor(1.5) + 5000)
      const resumedEngine = useFlameoutEngine()
      resumedEngine.resumeFromInterruption()
      vi.advanceTimersByTime(1600) // settle timer

      // The loss is recorded — closing the tab cannot roll it back
      expect(reloaded.roundHistory.length).toBe(1)
      expect(reloaded.roundHistory[0]!.profit).toBe(-1000)
      expect(reloaded.bankroll.balance).toBe(balanceAfterBet)
    })
  })

  describe('analytics events', () => {
    let plausible: ReturnType<typeof vi.fn>

    beforeEach(() => {
      plausible = vi.fn()
      window.plausible = plausible as unknown as typeof window.plausible
    })

    afterEach(() => {
      delete window.plausible
    })

    const eventNames = () => plausible.mock.calls.map(call => call[0])

    function playRound(crashPoint: number, bet: number) {
      startRoundWithBet(crashPoint, bet)
      vi.setSystemTime(Date.now() + elapsedFor(crashPoint + 1))
      vi.advanceTimersByTime(16) // the frame that sees the crash
      vi.advanceTimersByTime(1500) // settle
    }

    it('reports the first bet of a session once', () => {
      playRound(1.5, 100)
      vi.advanceTimersByTime(500)
      playRound(1.5, 100)

      expect(eventNames().filter(name => name === 'First Bet')).toHaveLength(1)
      expect(plausible).toHaveBeenCalledWith('First Bet', { props: { mode: 'classic' } })
    })

    it('reports a milestone on the round that reaches it, and a bust with a band', () => {
      // $1000 bankroll, $100 lost per round: the 10th round is both the
      // first milestone and the bust.
      for (let round = 1; round <= 10; round++) {
        expect(eventNames()).not.toContain('Session Milestone')
        playRound(1.5, 10000)
        vi.advanceTimersByTime(500)
      }

      expect(plausible).toHaveBeenCalledWith('Session Milestone', { props: { rounds: '10', mode: 'classic' } })
      expect(plausible).toHaveBeenCalledWith('Busted', { props: { rounds: '10-49', mode: 'classic' } })
      expect(store.phase).toBe('BUSTED')

      engine.rebuy()
      expect(eventNames()).toContain('Rebuy')
    })

    it('never sends money', () => {
      // A $123.45 bet: neither the amount nor a money-named prop goes out
      playRound(1.5, 12345)
      const props = plausible.mock.calls.map(call => call[1]?.props ?? {})
      expect(props.flatMap(Object.keys).every(key => ['mode', 'rounds'].includes(key))).toBe(true)
      expect(JSON.stringify(props)).not.toMatch(/123/)
    })
  })
})
