import { useFlameoutStore } from '~/stores/flameout'
import { generateCrashPoint, MIN_CASHOUT } from '~/utils/flameout-math'
import { resolveRound, crashElapsedMs } from '~/utils/flameout-round'
import type { RoundOutcome } from '~/utils/flameout-round'
import { track, roundsBand, SESSION_MILESTONES } from '~/utils/analytics'
import type { GamePhase } from '~/types/flameout'

/**
 * Round driver for the crash game.
 *
 * State is module-scoped: every component that calls useFlameoutEngine()
 * shares the same loop and timers, so cleanup() cancels work scheduled from
 * anywhere (game page, controls, layout).
 *
 * Time is derived from currentRound.startedAt (wall clock), not from an
 * accumulator owned by the animation loop. A round therefore keeps "flowing"
 * while the page is unmounted, and resumeFromInterruption() can resolve
 * exactly what happened in the meantime — there is no way to freeze a round
 * mid-flight and cash out risk-free.
 */

let animationFrameId: number | null = null
let settleTimerId: ReturnType<typeof setTimeout> | null = null
let nextRoundTimerId: ReturnType<typeof setTimeout> | null = null
let lastTickPerf = 0

export function useFlameoutEngine() {
  const store = useFlameoutStore()

  function startBettingPhase() {
    store.setPhase('WAITING')

    // No crash point exists yet — it is drawn when the bet is placed (see
    // placeBetAndStart). Auto-bet places it right away; a rejected bet
    // (cleared input, over max, over balance) parks at the betting screen
    // instead of launching a betless flight that auto-bet would loop forever.
    if (store.settings.autoBet) placeBetAndStart(store.pendingBet)

    // Otherwise wait for the player — the round starts on "Place Bet".
  }

  function placeBetAndStart(amountCents: number) {
    if (store.phase !== 'WAITING') return false

    // The crash point is drawn here, at the moment of the bet, rather than
    // staged while the player is still deciding. A staged outcome sat in the
    // store — and in localStorage, once anything saved — where it could be
    // read before betting. (A round staged by an older saved session, or by a
    // test, is honoured as-is.)
    const staged = store.currentRound !== null
    if (!staged) {
      const { crashPoint, instant } = generateCrashPoint(store.settings.houseEdgePercent)
      store.startRound(crashPoint, instant)
    }

    // A rejected bet must not start the round — nothing would be at stake —
    // and must not leave the outcome it just drew lying around.
    if (!store.placeBet(amountCents)) {
      if (!staged) store.discardRound()
      return false
    }
    // Only one bet can be placed before the first round settles
    if (store.bankroll.roundsPlayed === 0) track('First Bet', { mode: store.settings.gameMode })
    startRunningPhase()
    return true
  }

  function startRunningPhase() {
    if (!store.currentRound) return

    store.setPhase('RUNNING')
    store.beginRun()
    // Persist the live round: a reload or closed tab resolves it from the
    // wall clock instead of silently rolling the bet back.
    store.saveToLocalStorage()
    lastTickPerf = performance.now()
    stopAnimation()
    tick()
  }

  /** What the wall clock says has happened to the round in flight. */
  function resolveNow(): RoundOutcome | null {
    const round = store.currentRound
    if (!round) return null
    return resolveRound({
      crashPoint: round.crashPoint,
      elapsedMs: Date.now() - round.startedAt,
      speedFactor: store.settings.speedFactor,
      autoCashoutTarget: store.settings.autoCashoutTarget,
      betLive: round.betAmount > 0 && !round.cashedOut
    })
  }

  function tick() {
    if (store.phase !== 'RUNNING' || !store.currentRound) {
      stopAnimation()
      return
    }

    const nowPerf = performance.now()
    const dt = nowPerf - lastTickPerf
    lastTickPerf = nowPerf

    // Jackpot spin: freeze round time by pushing the start timestamp forward.
    // The multiplier holds and nothing resolves, so a spin can never carry
    // the round past its crash point (cashout is blocked while spinning).
    if (store.jackpotSpinActive) {
      store.shiftRoundStart(dt)
      animationFrameId = requestAnimationFrame(tick)
      return
    }

    const outcome = resolveNow()!
    if (outcome.kind === 'cashout') {
      payOut(outcome)
      return
    }
    if (outcome.kind === 'crash') {
      crash()
      return
    }

    store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
    animationFrameId = requestAnimationFrame(tick)
  }

  /**
   * Manual cashout. Resolved against the wall clock, never against the last
   * painted frame: the loop only runs while the tab is being rendered, so
   * when frames stop (hidden, occluded, or throttled tab) the displayed
   * multiplier goes stale while the round keeps flowing — and a keypress
   * landing before the next frame would otherwise cash out a round that has
   * already crashed. resolveRound() applies the same game-time order as the
   * loop: auto-cashout first, then the crash, else pay what the clock says.
   */
  function cashOut(): boolean {
    if (!store.canCashOut) return false

    const outcome = resolveNow()
    if (!outcome) return false
    if (outcome.kind === 'crash') {
      crash()
      return false
    }
    // Nothing to cash yet — below MIN_CASHOUT a cashout would be a refund
    if (outcome.multiplier < MIN_CASHOUT) return false

    return payOut(outcome)
  }

  function payOut(outcome: RoundOutcome): boolean {
    store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
    if (!store.cashOut(outcome.multiplier)) return false

    // Stop the round immediately — don't keep running to the crash
    stopAnimation()
    store.setPhase('CRASHED') // reuse CRASHED phase to show result
    store.saveToLocalStorage() // the credited win survives a closed tab
    scheduleSettle()

    return true
  }

  function crash() {
    if (!store.currentRound) return

    const { crashPoint } = store.currentRound
    store.updateMultiplier(crashPoint, crashElapsedMs(crashPoint, store.settings.speedFactor))
    store.setPhase('CRASHED')
    stopAnimation()
    scheduleSettle()
  }

  function scheduleSettle(delayMs = 1500) {
    if (settleTimerId) clearTimeout(settleTimerId)
    settleTimerId = setTimeout(() => {
      settleTimerId = null
      settle()
    }, delayMs)
  }

  function settle(startNext = true) {
    // The session may have been ended (New Game / Leave) while settling
    if (store.phase === 'SETUP' || store.phase === 'BUSTED') return

    store.setPhase('SETTLING')
    const roundsBefore = store.bankroll.roundsPlayed
    store.settleRound()
    store.saveToLocalStorage()

    // The count moves by one per settled round, so each milestone is
    // reported exactly once (a betless round does not move it).
    const rounds = store.bankroll.roundsPlayed
    if (rounds > roundsBefore && SESSION_MILESTONES.includes(rounds)) {
      track('Session Milestone', { rounds, mode: store.settings.gameMode })
    }

    // settleRound() may flip the phase to BUSTED (TS can't see the mutation)
    if ((store.phase as GamePhase) === 'BUSTED') {
      track('Busted', { rounds: roundsBand(rounds), mode: store.settings.gameMode })
      return
    }

    if (!startNext) {
      // Resolved from outside the game page: park at the betting screen
      // without staging the next round — the game page stages one on mount.
      store.setPhase('WAITING')
      store.saveToLocalStorage()
      return
    }

    // Auto-start next round after brief pause
    if (nextRoundTimerId) clearTimeout(nextRoundTimerId)
    nextRoundTimerId = setTimeout(() => {
      nextRoundTimerId = null
      if (store.phase !== 'BUSTED' && store.phase !== 'SETUP') {
        startBettingPhase()
      }
    }, 500)
  }

  /**
   * Re-enter a session after the game page was unmounted (navigation away)
   * or reloaded mid-round. Resolves whatever happened while the loop was
   * down, in the game-time order resolveRound() defines, else resume ticking.
   */
  function resumeFromInterruption() {
    // The canvas animating any spin died with the component — settle it
    store.finishInterruptedSpin()

    if (store.phase === 'SETTLING') {
      // Settle was interrupted — finish it now
      stopAnimation()
      store.setPhase('CRASHED')
      scheduleSettle(300)
      return
    }

    if (store.phase === 'CRASHED') {
      // Interrupted during the result pause — give it a short beat, then settle
      scheduleSettle(800)
      return
    }

    if (store.phase !== 'RUNNING') return
    const outcome = resolveNow()
    if (!outcome) return

    if (outcome.kind === 'cashout') {
      payOut(outcome)
      return
    }
    if (outcome.kind === 'crash') {
      crash()
      return
    }

    lastTickPerf = performance.now()
    stopAnimation()
    tick()
  }

  /**
   * Resolve an interrupted session from OUTSIDE the game page — the History,
   * Analysis, and setup pages call this on mount so their numbers include a
   * round that crashed or auto-cashed while no loop was running. Unlike
   * resumeFromInterruption it never resumes ticking and never starts the next
   * round; a round that is genuinely still in flight is left alone.
   */
  function resolveInterrupted() {
    store.finishInterruptedSpin()

    if (store.phase === 'CRASHED' || store.phase === 'SETTLING') {
      stopAnimation()
      settle(false)
      return
    }

    if (store.phase !== 'RUNNING') return
    const outcome = resolveNow()
    if (!outcome || outcome.kind === 'flying') return // still in flight — the game page's job

    store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
    if (outcome.kind === 'cashout') store.cashOut(outcome.multiplier)
    settle(false)
  }

  function stopAnimation() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  function rebuy() {
    track('Rebuy')
    store.rebuy()
    startBettingPhase()
  }

  /** Cancel the loop and every pending timer — nothing survives unmount. */
  function cleanup() {
    stopAnimation()
    if (settleTimerId) {
      clearTimeout(settleTimerId)
      settleTimerId = null
    }
    if (nextRoundTimerId) {
      clearTimeout(nextRoundTimerId)
      nextRoundTimerId = null
    }
  }

  return {
    startBettingPhase,
    placeBetAndStart,
    cashOut,
    rebuy,
    resumeFromInterruption,
    resolveInterrupted,
    cleanup
  }
}
