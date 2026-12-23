import { defineStore } from 'pinia'
import type {
  GamePhase,
  GameMode,
  GameSettings,
  BankrollState,
  RoundRecord,
  CurrentRound,
  PendingSpin,
  SetupConfig
} from '~/types/flameout'
import { DEFAULT_SETTINGS, GAME_MODES, JACKPOT_SPIN_MS, dollarsToCents } from '~/types/flameout'
import { clampNumber, calculatePayoutCents, normalizeCashoutTarget, MIN_CASHOUT } from '~/utils/flameout-math'

export const STORAGE_KEY = 'flameout-session'

// Stamped on every save so a future loader CAN branch on it. Nothing reads it
// today: loadFromLocalStorage rebuilds every field through the sanitizers,
// which is what lets one loader accept every shape saved so far.
// v3: in-flight rounds persist (currentRound + real phase).
// v4: pendingSpin (a jackpot spin in progress).
const STORAGE_VERSION = 4

const GAME_PHASES: GamePhase[] = ['SETUP', 'WAITING', 'RUNNING', 'CRASHED', 'SETTLING', 'BUSTED']

function emptyBankroll(balanceCents = 0): BankrollState {
  return {
    balance: balanceCents,
    initialBalance: balanceCents,
    peakBalance: balanceCents,
    maxDrawdown: 0,
    totalWagered: 0,
    totalReturned: 0,
    sideGameNet: 0,
    roundsPlayed: 0,
    roundsWon: 0,
    roundsLost: 0,
    currentStreak: 0,
    longestWinStreak: 0,
    longestLossStreak: 0
  }
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Coerce a persisted bankroll into a valid shape — bad fields fall back to 0. */
function sanitizeBankroll(raw: unknown): BankrollState {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const clean = emptyBankroll()
  for (const key of Object.keys(clean) as (keyof BankrollState)[]) {
    clean[key] = asFiniteNumber(source[key], clean[key])
  }
  // Money is integer cents and never negative; a hand-edited payload must not
  // seed a fractional or negative balance that every later sum inherits.
  clean.balance = Math.max(0, Math.round(clean.balance))
  clean.maxDrawdown = Math.max(0, clean.maxDrawdown)
  return clean
}

/**
 * Coerce one persisted history row; null if it can't be shown. Every field is
 * rebuilt rather than trusted: the table, the analytics, and the round-id
 * counter all read these, and a non-numeric id used to turn nextRoundId into
 * NaN for the rest of the session.
 */
function sanitizeRecord(raw: unknown): RoundRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Record<string, unknown>
  const { id, crashPoint, cashoutMultiplier } = source
  if (typeof crashPoint !== 'number' || !Number.isFinite(crashPoint) || crashPoint < 1) return null
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) return null
  const record: RoundRecord = {
    id,
    crashPoint,
    bet: Math.max(0, asFiniteNumber(source.bet, 0)),
    cashoutMultiplier: typeof cashoutMultiplier === 'number' && Number.isFinite(cashoutMultiplier)
      ? cashoutMultiplier
      : null,
    payout: asFiniteNumber(source.payout, 0),
    profit: asFiniteNumber(source.profit, 0),
    balanceAfter: asFiniteNumber(source.balanceAfter, 0),
    timestamp: asFiniteNumber(source.timestamp, 0)
  }
  // Absent on legacy rows, and readers rely on that (`instant ?? …`)
  if (typeof source.instant === 'boolean') record.instant = source.instant
  return record
}

/** Coerce a persisted in-flight round; null if it can't be resolved. */
function sanitizeRound(raw: unknown): CurrentRound | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Record<string, unknown>
  const { crashPoint, startedAt, cashoutMultiplier } = source
  // Without a valid crash point and start timestamp the round has no outcome
  if (typeof crashPoint !== 'number' || !Number.isFinite(crashPoint) || crashPoint < 1) return null
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt <= 0) return null
  return {
    crashPoint,
    instant: source.instant === true,
    currentMultiplier: Math.max(1, asFiniteNumber(source.currentMultiplier, 1)),
    betAmount: Math.max(0, Math.round(asFiniteNumber(source.betAmount, 0))),
    // A start in the future (clock set back, edited save) would hold the round
    // at 1.00× with cashout locked until the clock caught up.
    startedAt: Math.min(startedAt, Date.now()),
    elapsedMs: Math.max(0, asFiniteNumber(source.elapsedMs, 0)),
    cashedOut: source.cashedOut === true,
    cashoutMultiplier: typeof cashoutMultiplier === 'number' && Number.isFinite(cashoutMultiplier)
      ? cashoutMultiplier
      : null
  }
}

/** Coerce a persisted in-progress jackpot spin; null if there isn't one. */
function sanitizePendingSpin(raw: unknown): PendingSpin | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Record<string, unknown>
  if (typeof source.startedAt !== 'number' || !Number.isFinite(source.startedAt)) return null
  return {
    payout: Math.max(0, Math.round(asFiniteNumber(source.payout, 0))),
    startedAt: source.startedAt,
    shiftedMs: Math.max(0, asFiniteNumber(source.shiftedMs, 0))
  }
}

/**
 * Coerce settings into the documented ranges. The single set of clamps:
 * initializeGame runs free-typed setup values through it and the loader runs
 * the saved payload through it, so neither can smuggle in a negative edge,
 * an absurd speed, or an unknown game mode.
 */
function sanitizeSettings(raw: unknown): GameSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const defaults = DEFAULT_SETTINGS
  // Never below the current minimum: sessions saved when it was $0.10 would
  // otherwise keep the cent-floor drag the higher minimum exists to remove.
  const minBet = Math.round(clampNumber(source.minBet, defaults.minBet, 1_000_000, defaults.minBet))
  const autoCashoutTarget = normalizeCashoutTarget(source.autoCashoutTarget)
  return {
    houseEdgePercent: clampNumber(source.houseEdgePercent, 0.5, 10, defaults.houseEdgePercent),
    startingBankroll: Math.round(clampNumber(source.startingBankroll, 100, 100_000_000, defaults.startingBankroll)),
    minBet,
    maxBet: Math.round(clampNumber(source.maxBet, minBet, 100_000_000, defaults.maxBet)),
    speedFactor: clampNumber(source.speedFactor, 0.25, 10, defaults.speedFactor),
    autoCashoutTarget,
    autoBet: source.autoBet === true,
    gameMode: GAME_MODES.some(m => m.id === source.gameMode) ? source.gameMode as GameMode : 'classic'
  }
}

type BetRejection = 'invalid' | 'min' | 'balance' | 'max'

/** The one statement of what makes a bet acceptable; null when it is. */
function betRejection(amount: number, settings: GameSettings, balance: number): BetRejection | null {
  // NaN slips through every comparison (all false) and would poison the
  // balance. Bets are whole cents: a fractional one would leave the balance
  // fractional for good.
  if (!Number.isInteger(amount)) return 'invalid'
  if (amount < settings.minBet) return 'min'
  if (amount > balance) return 'balance'
  if (amount > settings.maxBet) return 'max'
  return null
}

export const useFlameoutStore = defineStore('flameout', {
  state: () => ({
    phase: 'SETUP' as GamePhase,

    settings: { ...DEFAULT_SETTINGS } as GameSettings,

    bankroll: emptyBankroll(),

    currentRound: null as CurrentRound | null,

    roundHistory: [] as RoundRecord[],

    // Monotonic round id — survives history trimming so ids never collide
    nextRoundId: 1,

    // Current bet input (cents)
    pendingBet: 1000, // $10.00 default

    // Jackpot mode: freeze round time while the reels spin
    jackpotSpinActive: false,

    // The spin in progress — stake taken, payout owed at the reveal
    pendingSpin: null as PendingSpin | null,

    // Another tab wrote this session while the game page was open here. The
    // game page parks behind a "continue here" prompt until the player picks
    // this tab again. Never persisted.
    heldByOtherTab: false
  }),

  getters: {
    rtp: (state): number => 1 - state.settings.houseEdgePercent / 100,

    isPlaying: (state): boolean => state.phase !== 'SETUP',

    canPlaceBet: (state): boolean => {
      return state.phase === 'WAITING'
        && !state.heldByOtherTab
        && betRejection(state.pendingBet, state.settings, state.bankroll.balance) === null
    },

    canCashOut: (state): boolean => {
      return state.phase === 'RUNNING'
        && state.currentRound !== null
        && state.currentRound.betAmount > 0
        && !state.currentRound.cashedOut
        && !state.jackpotSpinActive
        && !state.heldByOtherTab
    },

    // Why Place Bet is disabled, in the player's terms — null when it isn't.
    betProblem: (state): string | null => {
      if (state.phase !== 'WAITING') return null
      const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`
      switch (betRejection(state.pendingBet, state.settings, state.bankroll.balance)) {
        case 'invalid': return 'Enter a bet amount'
        case 'min': return `Minimum bet is ${dollars(state.settings.minBet)}`
        case 'balance': return `Bet is more than your balance (${dollars(state.bankroll.balance)})`
        case 'max': return `Maximum bet is ${dollars(state.settings.maxBet)}`
        default: return null
      }
    },

    winRate: (state): number => {
      if (state.bankroll.roundsPlayed === 0) return 0
      return state.bankroll.roundsWon / state.bankroll.roundsPlayed
    },

    empiricalRTP: (state): number => {
      if (state.bankroll.totalWagered === 0) return 0
      return state.bankroll.totalReturned / state.bankroll.totalWagered
    },

    profitLoss: (state): number => {
      return state.bankroll.balance - state.bankroll.initialBalance
    },

    // What the crash game alone has won or lost. The header shows it beside
    // the side-game result so a good run in the Gauntlet can't hide what the
    // house edge is doing underneath. (profitLoss = this + sideGameNet.)
    crashProfitLoss: (state): number => {
      return state.bankroll.balance - state.bankroll.initialBalance - state.bankroll.sideGameNet
    },

    // Split the P&L whenever a side game exists or has ever moved money
    showProfitSplit: (state): boolean => {
      return state.settings.gameMode !== 'classic' || state.bankroll.sideGameNet !== 0
    },

    // Worst peak-to-trough drop of the session — not merely how far below the
    // peak the balance sits right now, which recovers to 0 on every new high.
    // A stake in play is not a loss yet: counting it made this figure jump
    // with the bet and shrink again on a win. settleRound() banks real drops.
    maxDrawdown: (state): number => {
      if (state.currentRound && state.currentRound.betAmount > 0) return state.bankroll.maxDrawdown
      return Math.max(
        state.bankroll.maxDrawdown,
        state.bankroll.peakBalance - state.bankroll.balance
      )
    }
  },

  actions: {
    initializeGame(config: SetupConfig) {
      // Setup values arrive from free-typed inputs — clamp to the documented
      // ranges so a negative edge or zero bankroll can't start a broken game.
      const bankrollCents = dollarsToCents(clampNumber(config.startingBankroll, 1, 1_000_000, 1000))

      // One set of clamps for a new game and a loaded one
      this.settings = sanitizeSettings({
        ...DEFAULT_SETTINGS,
        houseEdgePercent: config.houseEdgePercent,
        startingBankroll: bankrollCents,
        speedFactor: config.speedFactor,
        gameMode: config.gameMode
      })

      this.bankroll = emptyBankroll(bankrollCents)
      this.currentRound = null
      this.roundHistory = []
      this.nextRoundId = 1
      this.pendingBet = Math.min(1000, bankrollCents)
      this.jackpotSpinActive = false
      this.pendingSpin = null
      this.phase = 'WAITING'

      // A session exists the moment it's configured — navigating back to the
      // setup screen must find it resumable, not wipe it.
      this.saveToLocalStorage()
    },

    setPhase(phase: GamePhase) {
      this.phase = phase
    },

    startRound(crashPoint: number, instant = false) {
      this.currentRound = {
        crashPoint,
        instant,
        currentMultiplier: 1.00,
        betAmount: 0,
        startedAt: Date.now(),
        elapsedMs: 0,
        cashedOut: false,
        cashoutMultiplier: null
      }
    },

    // Drop a round that never got a bet (its outcome must not outlive it).
    discardRound() {
      if (this.currentRound && this.currentRound.betAmount === 0) this.currentRound = null
    },

    // Stamp the moment the multiplier starts climbing. Elapsed time is always
    // derived from this timestamp, so a round keeps flowing (and can be
    // resolved) even if the page unmounts mid-flight.
    beginRun() {
      if (!this.currentRound) return
      this.currentRound.startedAt = Date.now()
      this.currentRound.elapsedMs = 0
    },

    // Push the start timestamp forward to freeze round time (jackpot spins).
    shiftRoundStart(ms: number) {
      if (!this.currentRound) return
      this.currentRound.startedAt += ms
      if (this.pendingSpin) this.pendingSpin.shiftedMs += ms
    },

    // Returns whether the bet was accepted — callers must not start the run
    // on a rejected bet, or the round flies with nothing at stake.
    placeBet(amount: number): boolean {
      if (!this.currentRound || this.heldByOtherTab) return false
      if (betRejection(amount, this.settings, this.bankroll.balance) !== null) return false

      this.currentRound.betAmount = amount
      this.bankroll.balance -= amount
      this.bankroll.totalWagered += amount
      return true
    },

    updateMultiplier(multiplier: number, elapsedMs: number) {
      if (!this.currentRound) return
      this.currentRound.currentMultiplier = multiplier
      this.currentRound.elapsedMs = elapsedMs
    },

    cashOut(multiplier: number): boolean {
      if (!this.currentRound || this.currentRound.cashedOut) return false
      if (this.currentRound.betAmount === 0) return false
      // The store is the last line of defence for the one rule that matters:
      // nobody is paid a multiplier the round never reached.
      // …and nobody is refunded at 1.00× (see MIN_CASHOUT).
      if (!Number.isFinite(multiplier) || multiplier < MIN_CASHOUT) return false
      if (multiplier > this.currentRound.crashPoint) return false

      this.currentRound.cashedOut = true
      this.currentRound.cashoutMultiplier = multiplier

      const payout = calculatePayoutCents(this.currentRound.betAmount, multiplier)
      this.bankroll.balance += payout
      this.bankroll.totalReturned += payout

      if (this.bankroll.balance > this.bankroll.peakBalance) {
        this.bankroll.peakBalance = this.bankroll.balance
      }

      return true
    },

    settleRound() {
      if (!this.currentRound) return
      this.finishInterruptedSpin()

      const round = this.currentRound

      // Don't record rounds where no bet was placed
      if (round.betAmount === 0) {
        this.currentRound = null
        return
      }

      const won = round.cashedOut
      const payout = won ? calculatePayoutCents(round.betAmount, round.cashoutMultiplier || 0) : 0
      const profit = payout - round.betAmount

      const record: RoundRecord = {
        id: this.nextRoundId++,
        crashPoint: round.crashPoint,
        instant: round.instant,
        bet: round.betAmount,
        cashoutMultiplier: round.cashoutMultiplier,
        payout,
        profit,
        balanceAfter: this.bankroll.balance,
        timestamp: Date.now()
      }

      this.roundHistory.push(record)

      this.bankroll.roundsPlayed++

      if (won) {
        this.bankroll.roundsWon++
        this.bankroll.currentStreak = Math.max(1, this.bankroll.currentStreak + 1)
        if (this.bankroll.currentStreak > this.bankroll.longestWinStreak) {
          this.bankroll.longestWinStreak = this.bankroll.currentStreak
        }
      } else {
        this.bankroll.roundsLost++
        this.bankroll.currentStreak = Math.min(-1, this.bankroll.currentStreak - 1)
        if (Math.abs(this.bankroll.currentStreak) > this.bankroll.longestLossStreak) {
          this.bankroll.longestLossStreak = Math.abs(this.bankroll.currentStreak)
        }
      }

      // Keep only last 1000 rounds
      if (this.roundHistory.length > 1000) {
        this.roundHistory = this.roundHistory.slice(-1000)
      }

      this.currentRound = null
      this.recordDrawdown()

      // Check bust
      if (this.bankroll.balance < this.settings.minBet) {
        this.phase = 'BUSTED'
      }
    },

    // Bank the current peak-to-balance drop if it is the worst so far.
    recordDrawdown() {
      const drawdown = this.bankroll.peakBalance - this.bankroll.balance
      if (drawdown > this.bankroll.maxDrawdown) this.bankroll.maxDrawdown = drawdown
    },

    rebuy(amountCents?: number) {
      const amount = amountCents || this.settings.startingBankroll
      // The bust is the drawdown worth remembering — bank it before the
      // peak resets to the fresh bankroll.
      this.recordDrawdown()
      // A re-buy is new money in, not a clean slate: add what was injected
      // to the bought-in total so P&L keeps showing the bankroll just lost.
      // (Resetting it made a busted-and-rebought session read "+$0.00".)
      this.bankroll.initialBalance += amount - this.bankroll.balance
      this.bankroll.balance = amount
      this.bankroll.peakBalance = amount
      this.phase = 'WAITING'
    },

    /**
     * Apply a Gauntlet item to the balance. Deliberately NOT counted as
     * totalReturned — side games are tracked in sideGameNet so the crash-game
     * RTP stats stay honest.
     *
     * A hazard the balance cannot cover is refused, never trimmed to fit:
     * trimming made hazards free for a player with nothing left while bonuses
     * still paid. Callers keep items inert below gauntletReserveCents().
     */
    applySideGameDelta(amountCents: number): boolean {
      if (!Number.isInteger(amountCents)) return false
      if (amountCents < 0 && -amountCents > this.bankroll.balance) return false
      this.creditSideGame(amountCents)
      // Collections are occasional, so persist immediately — a reload
      // mid-round must not roll collected items back.
      this.saveToLocalStorage()
      return true
    },

    creditSideGame(amountCents: number) {
      this.bankroll.balance += amountCents
      this.bankroll.sideGameNet += amountCents
      if (this.bankroll.balance > this.bankroll.peakBalance) {
        this.bankroll.peakBalance = this.bankroll.balance
      }
    },

    /**
     * Start a jackpot spin: take the stake now, owe the payout at the reveal,
     * and freeze round time. The outcome is decided up front but the balance
     * must not show it before the reels do, so the payout waits in
     * pendingSpin — persisted, so leaving mid-spin can neither eat a win nor
     * skip the freeze.
     */
    startJackpotSpin(stakeCents: number, payoutCents: number): boolean {
      if (!this.currentRound || this.pendingSpin || this.heldByOtherTab) return false
      if (!Number.isInteger(stakeCents) || stakeCents <= 0 || stakeCents > this.bankroll.balance) return false
      this.creditSideGame(-stakeCents)
      this.pendingSpin = { payout: Math.max(0, Math.round(payoutCents)), startedAt: Date.now(), shiftedMs: 0 }
      this.jackpotSpinActive = true
      this.saveToLocalStorage()
      return true
    },

    // The reels have stopped: pay what the spin owes (once).
    revealJackpotSpin() {
      if (!this.pendingSpin || this.pendingSpin.payout === 0) return
      this.creditSideGame(this.pendingSpin.payout)
      this.pendingSpin.payout = 0
      if (!this.heldByOtherTab) this.saveToLocalStorage()
    },

    // End a jackpot spin: unfreeze round time and persist the shifted clock,
    // so a reload after the spin resolves the round on the frozen timeline
    // rather than one where the freeze never happened.
    endJackpotSpin() {
      this.revealJackpotSpin()
      this.pendingSpin = null
      this.jackpotSpinActive = false
      if (!this.heldByOtherTab) this.saveToLocalStorage()
    },

    /**
     * The canvas that was animating a spin is gone (navigation, reload,
     * another tab). Finish the spin from the books: pay what it owes and give
     * the round the rest of the freeze it was due — JACKPOT_SPIN_MS in total,
     * however long the app was actually away.
     */
    finishInterruptedSpin() {
      this.jackpotSpinActive = false
      const spin = this.pendingSpin
      if (!spin) return
      if (this.currentRound) {
        const due = Math.min(Math.max(0, Date.now() - spin.startedAt), JACKPOT_SPIN_MS)
        this.currentRound.startedAt += Math.max(0, due - spin.shiftedMs)
      }
      if (spin.payout > 0) this.creditSideGame(spin.payout)
      this.pendingSpin = null
    },

    updateSettings(partial: Partial<GameSettings>) {
      Object.assign(this.settings, partial)
    },

    saveToLocalStorage() {
      try {
        // The real phase and the in-flight round are persisted: elapsed time
        // derives from currentRound.startedAt (wall clock), so a reload can
        // resolve exactly what happened while the app was closed. Closing the
        // tab is never an undo.
        const data = {
          version: STORAGE_VERSION,
          settings: this.settings,
          bankroll: this.bankroll,
          roundHistory: this.roundHistory,
          nextRoundId: this.nextRoundId,
          pendingBet: this.pendingBet,
          phase: this.phase,
          currentRound: this.currentRound,
          pendingSpin: this.pendingSpin
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      } catch {
        // localStorage may be full or unavailable
      }
    },

    loadFromLocalStorage(): boolean {
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return false

        const data = JSON.parse(raw)
        if (!data || typeof data !== 'object') return false

        this.settings = sanitizeSettings(data.settings)
        this.bankroll = sanitizeBankroll(data.bankroll)
        this.roundHistory = Array.isArray(data.roundHistory)
          ? data.roundHistory
              .map(sanitizeRecord)
              .filter((r: RoundRecord | null): r is RoundRecord => r !== null)
              .slice(-1000) // same cap settleRound enforces
          : []

        // v1 payloads predate nextRoundId — derive it from history. Never
        // below the history's own ids, or new rounds would collide with them.
        const maxHistoryId = this.roundHistory.reduce((max, r) => Math.max(max, r.id), 0)
        this.nextRoundId = Math.max(maxHistoryId + 1, Math.floor(asFiniteNumber(data.nextRoundId, 0)))

        this.pendingBet = Math.max(0, Math.round(asFiniteNumber(data.pendingBet, 1000)))
        this.phase = GAME_PHASES.includes(data.phase) ? data.phase : 'WAITING'
        this.currentRound = sanitizeRound(data.currentRound)

        // An in-flight phase without a resolvable round (v2 payloads, corrupt
        // data) can't continue — park at the betting screen.
        if (!this.currentRound && (this.phase === 'RUNNING' || this.phase === 'CRASHED' || this.phase === 'SETTLING')) {
          this.phase = 'WAITING'
        }

        // A balance the minimum bet has since outgrown can't place a bet and
        // would never reach the bust check — offer the re-buy now.
        if (this.phase === 'WAITING' && this.bankroll.balance < this.settings.minBet) {
          this.phase = 'BUSTED'
        }

        this.pendingSpin = sanitizePendingSpin(data.pendingSpin)
        this.finishInterruptedSpin()
        return true
      } catch {
        return false
      }
    },

    clearSession() {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // ignore
      }
      this.$reset()
    }
  }
})
