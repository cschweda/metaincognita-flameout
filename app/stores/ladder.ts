import { defineStore } from 'pinia'
import { DEFAULT_SETTINGS, dollarsToCents } from '~/types/flameout'
import { calculatePayoutCents, clampNumber } from '~/utils/flameout-math'
import { TOP_RUNG, bestValue, climbValue, drawBall, rungPays } from '~/utils/flameout-ladder'
import type { RandomFn } from '~/utils/flameout-rng'
import { goalCents, openingBet, sanitizeGoal } from '~/utils/session-goal'
import { addRound, sanitizeOwnHistory } from '~/utils/own-history'
import type { OwnRound } from '~/utils/own-history'

export const LADDER_STORAGE_KEY = 'flameout-ladder'

type LadderPhase = 'ready' | 'climbing' | 'fell' | 'cashed'

function freshSession() {
  return {
    active: false,
    houseEdgePercent: DEFAULT_SETTINGS.houseEdgePercent,
    buyIn: 0, // cents, the size of a re-buy
    invested: 0, // cents, everything bought in
    balance: 0,
    goal: null as number | null, // cents to go home with; null for practice, with re-buys
    cashedOut: false, // gone home: only the results are left
    pendingBet: 1000,
    phase: 'ready' as LadderPhase,
    bet: 0, // cents riding on this run
    rung: 0,
    lastPayout: 0,
    runs: 0,
    runsCashed: 0,
    wagered: 0,
    returned: 0,
    // Expected cents given up, per run and in total: what perfect play would
    // cost, and what the player's own choices added on top.
    edgeCost: 0,
    choiceCost: 0,
    runChoiceCost: 0,
    history: [] as OwnRound[]
  }
}

const PHASES: LadderPhase[] = ['ready', 'climbing', 'fell', 'cashed']

/**
 * The Ladder keeps its own session. It has no crash points, and its return
 * depends on how it is played, so sharing the crash game's books would make
 * both sets of statistics wrong.
 */
export const useLadderStore = defineStore('ladder', {
  state: freshSession,

  getters: {
    canBet: (s): boolean => s.active && !s.cashedOut && s.phase !== 'climbing' && Number.isInteger(s.pendingBet)
      && s.pendingBet >= DEFAULT_SETTINGS.minBet && s.pendingBet <= Math.min(DEFAULT_SETTINGS.maxBet, s.balance),
    busted: (s): boolean => s.active && s.phase !== 'climbing' && s.balance < DEFAULT_SETTINGS.minBet,
    profitLoss: (s): number => s.balance + (s.phase === 'climbing' ? s.bet : 0) - s.invested,
    cashValue: (s): number => calculatePayoutCents(s.bet, rungPays(s.rung, s.houseEdgePercent))
  },

  actions: {
    start(houseEdgePercent: number, bankrollDollars: number, goalMultiple: number | null = null) {
      const cents = dollarsToCents(clampNumber(bankrollDollars, 1, 1_000_000, 1000))
      this.$patch({
        ...freshSession(),
        active: true,
        houseEdgePercent: clampNumber(houseEdgePercent, 0.5, 10, DEFAULT_SETTINGS.houseEdgePercent),
        buyIn: cents,
        invested: cents,
        balance: cents,
        goal: goalCents(cents, goalMultiple),
        pendingBet: Math.min(goalMultiple === null ? 1000 : openingBet(cents), cents)
      })
      this.save()
    },

    /** Place the bet and draw the first ball: there is nothing to cash on the ground. */
    begin(random: RandomFn = Math.random): boolean {
      if (!this.canBet) return false
      this.bet = this.pendingBet
      this.balance -= this.bet
      this.wagered += this.bet
      this.rung = 0
      this.lastPayout = 0
      this.runChoiceCost = 0
      this.edgeCost += this.bet * (1 - climbValue(0, this.houseEdgePercent))
      this.phase = 'climbing'
      this.draw(random)
      return true
    },

    climb(random: RandomFn = Math.random): boolean {
      if (this.phase !== 'climbing' || this.rung < 1) return false
      this.chargeChoice(climbValue(this.rung, this.houseEdgePercent))
      this.draw(random)
      return true
    },

    cash(): boolean {
      if (this.phase !== 'climbing' || this.rung < 1) return false
      this.chargeChoice(rungPays(this.rung, this.houseEdgePercent))
      this.lastPayout = this.cashValue
      this.balance += this.lastPayout
      this.returned += this.lastPayout
      this.runs++
      this.runsCashed++
      this.phase = 'cashed'
      this.log()
      this.save()
      return true
    },

    /** Book what this choice gives up against the best one. */
    chargeChoice(valueOfChoice: number) {
      const cost = this.bet * (bestValue(this.rung, this.houseEdgePercent) - valueOfChoice)
      this.runChoiceCost += cost
      this.choiceCost += cost
    },

    draw(random: RandomFn) {
      if (drawBall(this.rung, random) === 'red') {
        this.runs++
        this.phase = 'fell'
        this.log()
      } else {
        this.rung++
        if (this.rung === TOP_RUNG) {
          this.cash()
          return
        }
      }
      // Saved after every ball, so reloading can't undo one
      this.save()
    },

    log() {
      this.history = addRound(this.history, {
        id: this.runs, bet: this.bet, steps: this.rung, lost: this.phase === 'fell', payout: this.lastPayout, balanceAfter: this.balance
      })
    },

    /** Take what's left and end the session. Only between runs, once one has been played. */
    goHome(): boolean {
      if (!this.active || this.cashedOut || this.phase === 'climbing' || this.runs === 0) return false
      this.cashedOut = true
      this.save()
      return true
    },

    rebuy() {
      if (this.goal !== null || this.cashedOut) return
      if (!this.busted) return
      this.invested += this.buyIn - this.balance
      this.balance = this.buyIn
      this.pendingBet = Math.min(1000, this.balance)
      this.phase = 'ready'
      this.save()
    },

    save() {
      try {
        localStorage.setItem(LADDER_STORAGE_KEY, JSON.stringify(this.$state))
      } catch {
        // localStorage may be full or unavailable
      }
    },

    /** Restore a saved session. False when there is none worth resuming. */
    load(): boolean {
      try {
        const data = JSON.parse(localStorage.getItem(LADDER_STORAGE_KEY) ?? 'null')
        if (!data || typeof data !== 'object' || data.active !== true) return false
        const clean = freshSession()
        const numbers = clean as unknown as Record<string, unknown>
        for (const [key, value] of Object.entries(clean)) {
          if (typeof value === 'number') numbers[key] = clampNumber(data[key], 0, 1e12, value)
        }
        clean.active = true
        clean.goal = sanitizeGoal(data.goal)
        clean.cashedOut = data.cashedOut === true
        for (const key of ['buyIn', 'invested', 'balance', 'bet', 'pendingBet', 'runs'] as const) clean[key] = Math.round(clean[key])
        clean.houseEdgePercent = clampNumber(clean.houseEdgePercent, 0.5, 10, DEFAULT_SETTINGS.houseEdgePercent)
        clean.buyIn = Math.max(DEFAULT_SETTINGS.minBet, clean.buyIn)
        clean.rung = Math.min(TOP_RUNG - (data.phase === 'climbing' ? 1 : 0), Math.floor(clean.rung))
        clean.phase = PHASES.includes(data.phase) ? data.phase : 'ready'
        if (clean.phase === 'climbing' && (clean.rung < 1 || clean.bet < 1)) clean.phase = 'ready'
        clean.history = sanitizeOwnHistory(data.history, TOP_RUNG)
        this.$patch(clean)
        return true
      } catch {
        return false
      }
    }
  }
})
