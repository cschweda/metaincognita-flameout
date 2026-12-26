import { defineStore } from 'pinia'
import { DEFAULT_SETTINGS, dollarsToCents } from '~/types/flameout'
import { calculatePayoutCents, clampNumber } from '~/utils/flameout-math'
import { CLEAR_CHANCE, FOUNTAINS, WEATHERS, clearsFountain, landingPays } from '~/utils/flameout-pigeon'
import type { Weather } from '~/utils/flameout-pigeon'
import type { RandomFn } from '~/utils/flameout-rng'
import { goalCents, openingBet, sanitizeGoal } from '~/utils/session-goal'
import { addRound, sanitizeOwnHistory } from '~/utils/own-history'
import type { OwnRound } from '~/utils/own-history'

export const PIGEON_STORAGE_KEY = 'flameout-pigeon'

export type PigeonPhase = 'ready' | 'flying' | 'soaked' | 'landed'
const PHASES: PigeonPhase[] = ['ready', 'flying', 'soaked', 'landed']

/** Hops made while the next fountain was in one state. */
export interface TimingTally {
  hops: number
  cleared: number
  expected: number // clears the odds alone give for those hops
}
const emptyTally = (): TimingTally => ({ hops: 0, cleared: 0, expected: 0 })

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
    weather: 'breezy' as Weather,
    phase: 'ready' as PigeonPhase,
    bet: 0, // cents riding on this flight
    cleared: 0,
    lastPayout: 0,
    flights: 0, // taken off, this one included
    wagered: 0,
    returned: 0,
    quiet: emptyTally(),
    gurgling: emptyTally(),
    history: [] as OwnRound[]
  }
}

/** Fountain Pigeon keeps its own session, as the Ladder does: it has no crash
 *  points, so it does not belong in the crash game's statistics. */
export const usePigeonStore = defineStore('pigeon', {
  state: freshSession,

  getters: {
    canBet: (s): boolean => s.active && !s.cashedOut && s.phase !== 'flying' && Number.isInteger(s.pendingBet)
      && s.pendingBet >= DEFAULT_SETTINGS.minBet && s.pendingBet <= Math.min(DEFAULT_SETTINGS.maxBet, s.balance)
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

    /** Place the bet and head for the first fountain: there is nothing to land with before it. */
    takeOff(gurgling: boolean, random: RandomFn = Math.random): boolean {
      if (!this.canBet) return false
      this.bet = this.pendingBet
      this.balance -= this.bet
      this.wagered += this.bet
      this.flights++
      this.cleared = 0
      this.lastPayout = 0
      this.phase = 'flying'
      this.hop(gurgling, random)
      return true
    },

    fly(gurgling: boolean, random: RandomFn = Math.random): boolean {
      if (this.phase !== 'flying' || this.cleared < 1) return false
      this.hop(gurgling, random)
      return true
    },

    /** `gurgling` only goes on the scoreboard. The draw does not look at it. */
    hop(gurgling: boolean, random: RandomFn) {
      const clears = clearsFountain(this.weather, random)
      const tally = gurgling ? this.gurgling : this.quiet
      tally.hops++
      tally.expected += CLEAR_CHANCE[this.weather]
      if (clears) {
        tally.cleared++
        this.cleared++
        if (this.cleared === FOUNTAINS) {
          this.land()
          return
        }
      } else {
        this.phase = 'soaked'
        this.log()
      }
      // Saved after every fountain, so reloading can't undo one
      this.save()
    },

    land(): boolean {
      if (this.phase !== 'flying' || this.cleared < 1) return false
      this.lastPayout = calculatePayoutCents(this.bet, landingPays(this.cleared, this.weather, this.houseEdgePercent))
      this.balance += this.lastPayout
      this.returned += this.lastPayout
      this.phase = 'landed'
      this.log()
      this.save()
      return true
    },

    log() {
      this.history = addRound(this.history, {
        id: this.flights, bet: this.bet, steps: this.cleared, lost: this.phase === 'soaked', payout: this.lastPayout, balanceAfter: this.balance, weather: this.weather
      })
    },

    setWeather(weather: Weather) {
      if (this.phase === 'flying') return // the bet was made on this one
      this.weather = weather
      this.save()
    },

    /** Take what's left and end the session. Only between flights, once one has been played. */
    goHome(): boolean {
      if (!this.active || this.cashedOut || this.phase === 'flying' || this.flights === 0) return false
      this.cashedOut = true
      this.save()
      return true
    },

    rebuy() {
      if (this.goal !== null || this.cashedOut) return
      if (this.phase === 'flying' || this.balance >= DEFAULT_SETTINGS.minBet) return
      this.invested += this.buyIn - this.balance
      this.balance = this.buyIn
      this.pendingBet = Math.min(1000, this.balance)
      this.phase = 'ready'
      this.save()
    },

    save() {
      try {
        localStorage.setItem(PIGEON_STORAGE_KEY, JSON.stringify(this.$state))
      } catch {
        // localStorage may be full or unavailable
      }
    },

    /** Restore a saved session. False when there is none worth resuming. */
    load(): boolean {
      try {
        const data = JSON.parse(localStorage.getItem(PIGEON_STORAGE_KEY) ?? 'null')
        if (!data || typeof data !== 'object' || data.active !== true) return false
        const clean = freshSession()
        const numbers = clean as unknown as Record<string, unknown>
        for (const [key, value] of Object.entries(clean)) {
          if (typeof value === 'number') numbers[key] = clampNumber(data[key], 0, 1e12, value)
        }
        clean.active = true
        clean.goal = sanitizeGoal(data.goal)
        clean.cashedOut = data.cashedOut === true
        for (const key of ['buyIn', 'invested', 'balance', 'pendingBet', 'bet', 'lastPayout', 'flights', 'wagered', 'returned'] as const) clean[key] = Math.round(clean[key])
        clean.houseEdgePercent = clampNumber(clean.houseEdgePercent, 0.5, 10, DEFAULT_SETTINGS.houseEdgePercent)
        clean.buyIn = Math.max(DEFAULT_SETTINGS.minBet, clean.buyIn)
        clean.weather = WEATHERS.includes(data.weather) ? data.weather : 'breezy'
        clean.phase = PHASES.includes(data.phase) ? data.phase : 'ready'
        clean.cleared = Math.min(FOUNTAINS - (clean.phase === 'landed' ? 0 : 1), Math.floor(clean.cleared))
        if (clean.phase === 'flying' && (clean.cleared < 1 || clean.bet < 1)) clean.phase = 'ready'
        for (const key of ['quiet', 'gurgling'] as const) {
          const hops = Math.floor(clampNumber(data[key]?.hops, 0, 1e9, 0))
          clean[key] = {
            hops,
            cleared: Math.floor(clampNumber(data[key]?.cleared, 0, hops, 0)),
            expected: clampNumber(data[key]?.expected, 0, hops, 0)
          }
        }
        clean.history = sanitizeOwnHistory(data.history, FOUNTAINS)
        this.$patch(clean)
        return true
      } catch {
        return false
      }
    }
  }
})
