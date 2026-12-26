import { useFlameoutStore } from '~/stores/flameout'
import { generateCrashPoint, MIN_CASHOUT } from '~/utils/flameout-math'
import { resolveRound, resolveShort } from '~/utils/flameout-round'
import type { RoundOutcome } from '~/utils/flameout-round'
import { track, roundsBand, SESSION_MILESTONES } from '~/utils/analytics'
import type { BetSlot, GamePhase } from '~/types/flameout'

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

  /**
   * Bring the round up to the wall clock: pay every bet whose auto-cashout
   * was reached, then say where the round stands. `cashout` and `crash` mean
   * it is over; a Two Bets round flies on until both bets are out.
   */
  function advance(): RoundOutcome | null {
    const round = store.currentRound
    if (!round) return null
    const clock = {
      crashPoint: round.crashPoint,
      elapsedMs: Date.now() - round.startedAt,
      speedFactor: store.settings.speedFactor
    }

    if (round.shortTarget) {
      const outcome = resolveShort({ ...clock, target: round.shortTarget })
      if (outcome.kind === 'crash') store.payShort()
      return outcome
    }

    const first = resolveRound({
      ...clock,
      autoCashoutTarget: store.settings.autoCashoutTarget,
      betLive: round.betAmount > 0 && !round.cashedOut
    })
    const second = resolveRound({
      ...clock,
      autoCashoutTarget: store.settings.secondCashoutTarget,
      betLive: !!round.second && !round.second.cashedOut
    })
    const paid = [
      first.kind === 'cashout' && store.cashOut(first.multiplier, 'first') ? first : null,
      second.kind === 'cashout' && store.cashOut(second.multiplier, 'second') ? second : null
    ].filter(outcome => outcome !== null)

    if (paid.length > 0) {
      // The round ends at the later of the two exits
      if (!store.betsLive) return paid.reduce((last, o) => o.multiplier > last.multiplier ? o : last)
      store.saveToLocalStorage()
    }
    return resolveRound({ ...clock, autoCashoutTarget: null, betLive: false })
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

    const outcome = advance()!
    if (outcome.kind !== 'flying') {
      endRound(outcome)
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
  function cashOut(slot?: BetSlot): boolean {
    // Space cashes the first bet still riding; the Two Bets buttons say which
    const which = slot ?? (store.canCashOut ? 'first' : 'second')
    if (which === 'first' ? !store.canCashOut : !store.canCashOutSecond) return false

    const outcome = advance()
    if (!outcome) return false
    if (outcome.kind !== 'flying') {
      endRound(outcome)
      return outcome.kind === 'cashout'
    }
    // The bet's own auto-cashout got there first
    if (which === 'first' ? !store.canCashOut : !store.canCashOutSecond) return true
    // Nothing to cash yet — below MIN_CASHOUT a cashout would be a refund
    if (outcome.multiplier < MIN_CASHOUT) return false
    if (!store.cashOut(outcome.multiplier, which)) return false

    if (store.betsLive) {
      store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
      store.saveToLocalStorage()
    } else {
      endRound(outcome)
    }
    return true
  }

  /** Every bet is decided: show the result, then settle. */
  function endRound(outcome: RoundOutcome) {
    store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
    stopAnimation()
    store.setPhase('CRASHED') // reuse CRASHED phase to show result
    store.saveToLocalStorage() // the credited win survives a closed tab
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
    const outcome = advance()
    if (!outcome) return

    if (outcome.kind !== 'flying') {
      endRound(outcome)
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
    const outcome = advance()
    if (!outcome || outcome.kind === 'flying') return // still in flight — the game page's job

    store.updateMultiplier(outcome.multiplier, outcome.elapsedMs)
    settle(false)
  }

  function stopAnimation() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  function rebuy() {
    if (store.goal !== null || store.cashedOut) return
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
