// ── Game State Machine ���─────────────────────────────────────────────────────

export type GamePhase = 'SETUP' | 'WAITING' | 'RUNNING' | 'CRASHED' | 'SETTLING' | 'BUSTED'

export type GameMode = 'classic' | 'gauntlet' | 'jackpot'

export interface GameModeInfo {
  id: GameMode
  name: string
  tagline: string
  description: string
  icon: string
}

export const GAME_MODES: GameModeInfo[] = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'The original crash game',
    description: 'Watch the multiplier rise and cash out before the crash. Pure math, pure tension.',
    icon: 'i-lucide-flame'
  },
  {
    id: 'gauntlet',
    name: 'Gauntlet',
    tagline: 'Open the crate, or fly past',
    description: 'Steer into mystery crates, or around them. Each one is a side bet decided on contact: a bonus, a hazard, or nothing.',
    icon: 'i-lucide-swords'
  },
  {
    id: 'jackpot',
    name: 'Jackpot',
    tagline: 'Hit the slots, win big',
    description: 'Grab golden triggers to stake a 3-reel spin. Triples pay big. Time freezes while the reels roll.',
    icon: 'i-lucide-diamond'
  }
]

// ── Gauntlet Mode ──────────────────────────────────────────────────────────

export type GauntletItemType = 'coin' | 'star' | 'diamond' | 'mine' | 'asteroid'

/** A mystery crate in flight. What is inside is not decided until it is opened. */
export interface GauntletItem {
  id: number
  timeMs: number // elapsed ms when the crate is at the jet's x position
  yOffsetFrac: number // offset from the curve as a fraction of canvas height (-0.38 to +0.38)
  collected: boolean
  missed: boolean // scrolled past unopened
  radius: number
  opened?: CrateOutcome // set on contact — drawn briefly as the reveal
}

/** What a crate turned out to hold. `empty` is a bonus the house edge took. */
export interface CrateOutcome {
  type: GauntletItemType | 'empty'
  value: number // cents: positive = bonus, negative = hazard, 0 = empty
}

export interface FloatingText {
  x: number
  y: number
  text: string
  color: string
  life: number
  maxLife: number
}

/** The bet the outcome table below is written for; values scale with the bet. */
export const GAUNTLET_REFERENCE_BET = 1000 // $10.00

/**
 * House edge on a crate, as a share of what it puts at risk (the worst
 * hazard — the reserve a player must hold to open one). Real side bets carry
 * an edge at least as large as the main game's.
 */
export const GAUNTLET_EDGE = 0.03

/**
 * What a mystery crate can hold. Values are cents at a $10.00 bet and scale
 * linearly with the live bet (see scaleToBet).
 *
 * Every crate looks the same in flight; its contents are rolled from this
 * table at the moment of contact (see openCrate). That is how a real casino
 * "skill" bonus works: the outcome comes from the random number generator,
 * and the steering only decides how many side bets you take — never which.
 * Flying past a crate is declining the bet.
 *
 * The table itself is balanced to an EV of exactly $0.00 (sum of weight ×
 * midpoint = 0). The edge is then taken the way a slot takes it: a share of
 * the would-be bonuses come up empty, sized so each crate costs
 * GAUNTLET_EDGE of the amount at risk on average. See gauntletCrateEV().
 * The result lives in sideGameNet and never touches the crash RTP.
 */
export const GAUNTLET_ITEM_DEFS: Record<GauntletItemType, { color: string, glow: string, minValue: number, maxValue: number, weight: number }> = {
  coin: { color: '#fbbf24', glow: '#f59e0b', minValue: 100, maxValue: 500, weight: 40 },
  star: { color: '#facc15', glow: '#eab308', minValue: 600, maxValue: 1200, weight: 15 },
  diamond: { color: '#67e8f9', glow: '#22d3ee', minValue: 1000, maxValue: 2000, weight: 5 },
  mine: { color: '#ef4444', glow: '#dc2626', minValue: -500, maxValue: -1000, weight: 28 },
  asteroid: { color: '#a1a1aa', glow: '#71717a', minValue: -700, maxValue: -1300, weight: 12 }
}

// ── Jackpot Mode ───────────────────────────────────────────────────────────

export type SlotSymbol = '7' | 'cherry' | 'diamond' | 'bar' | 'star'

export const SLOT_SYMBOLS: SlotSymbol[] = ['7', 'cherry', 'diamond', 'bar', 'star']

export const SLOT_SYMBOL_COLORS: Record<SlotSymbol, string> = {
  7: '#ef4444',
  cherry: '#f43f5e',
  diamond: '#22d3ee',
  bar: '#f59e0b',
  star: '#facc15'
}

export interface JackpotTrigger {
  id: number
  timeMs: number
  yOffsetFrac: number // offset from the curve as a fraction of canvas height
  stake: number // cents — deducted on collection, multiplied by match result
  collected: boolean
  missed: boolean
  radius: number
}

/** How long a spin freezes round time, start to finish. */
export const JACKPOT_SPIN_MS = 2500

/**
 * A spin whose stake has been taken but whose reels are still rolling.
 * Lives in the store (and in localStorage) rather than in the canvas, so
 * the payout and the time freeze both survive a navigation or reload.
 */
export interface PendingSpin {
  payout: number // cents still owed at the reveal; 0 once revealed
  startedAt: number // wall-clock ms when the reels started
  shiftedMs: number // round-time freeze already applied for this spin
}

export type SlotSpinPhase = 'idle' | 'spinning' | 'stop1' | 'stop2' | 'stop3' | 'result'

export interface SlotSpinState {
  phase: SlotSpinPhase
  reels: [SlotSymbol, SlotSymbol, SlotSymbol]
  startTime: number
  stake: number // cents paid to start the spin
  payout: number // cents (gross — credited when the reels stop)
  triggerX: number // screen position for the overlay
  triggerY: number
}

/**
 * Slot payout schedule, as multiples of the stake.
 * EV = 0.02×10 + 0.08×5 + 0.20×2 = 1.0× the stake — the spin returns its
 * cost in expectation. Variance only, no faucet. See slotSpinEV() test.
 */
export const SLOT_OUTCOMES = {
  tripleSeven: { probability: 0.02, payoutMultiple: 10 },
  triple: { probability: 0.08, payoutMultiple: 5 },
  double: { probability: 0.20, payoutMultiple: 2 }
} as const

// ── Money (all values in integer cents) ──────────────────────────────────

export interface BankrollState {
  balance: number
  // Total bought in: the starting bankroll plus every re-buy. P&L is measured
  // against this, so busting and re-buying never wipes the loss off the books.
  initialBalance: number
  peakBalance: number
  // Largest peak-to-trough drop seen so far, measured at settled balances.
  // Optional-by-migration: sessions saved before it existed load it as 0.
  maxDrawdown: number
  totalWagered: number
  totalReturned: number
  // Net result of variant side games (gauntlet items, jackpot spins).
  // Tracked separately so it never contaminates the crash-game RTP stats.
  sideGameNet: number
  roundsPlayed: number
  roundsWon: number
  roundsLost: number
  currentStreak: number // positive = wins, negative = losses
  longestWinStreak: number
  longestLossStreak: number
}

// ── Round Records ──────────��────────────────────────────────────────────────

export interface RoundRecord {
  id: number
  crashPoint: number
  // House-edge mechanism flag: true only for forced instant crashes. Distinct
  // from crashPoint === 1.00 (the floor also rounds [1.00, 1.01) down to
  // 1.00×). Optional because records persisted before the flag existed lack it.
  instant?: boolean
  bet: number // cents
  cashoutMultiplier: number | null // null = did not cash out
  payout: number // cents
  profit: number // cents
  balanceAfter: number // cents
  timestamp: number
}

// ── Game Settings ────────────────────────────────────────────────────────────

export interface GameSettings {
  houseEdgePercent: number // 0.5 – 10
  startingBankroll: number // cents
  minBet: number // cents
  maxBet: number // cents
  speedFactor: number
  autoCashoutTarget: number | null // multiplier or null
  autoBet: boolean
  gameMode: GameMode
}

export const DEFAULT_SETTINGS: GameSettings = {
  houseEdgePercent: 3,
  startingBankroll: 100_000, // $1,000.00
  // $1.00. Payouts floor to the cent, and on a ten-cent bet that floor is
  // most of the profit (10¢ × 1.05 pays 10¢) — a hidden edge of several points.
  minBet: 100,
  maxBet: 100_000, // $1,000.00
  speedFactor: 1,
  autoCashoutTarget: null,
  autoBet: false,
  gameMode: 'classic'
}

// ── Current Round State ─────────────────────────────────────────────────────

export interface CurrentRound {
  crashPoint: number // pre-determined at round start
  instant: boolean // true when the house edge forced this crash (see RoundRecord)
  currentMultiplier: number
  betAmount: number // cents, 0 if no bet placed
  startedAt: number // timestamp
  elapsedMs: number
  cashedOut: boolean
  cashoutMultiplier: number | null
}

// ── Strategies ───────────────────���──────────────────────────────────────────

export type StrategyType = 'flat' | 'martingale' | 'dalembert' | 'fibonacci' | 'paroli'

export interface StrategyConfig {
  type: StrategyType
  baseBet: number // cents
  cashoutTarget: number
  maxBet?: number // cents
}

export interface BatchSimConfig {
  rounds: number
  houseEdgePercent: number
  startingBankroll: number // cents
  strategy: StrategyConfig
  seed?: number
}

export interface BatchSimResult {
  finalBalance: number
  peakBalance: number
  troughBalance: number
  roundsPlayed: number
  roundsWon: number
  roundsLost: number
  totalWagered: number
  totalReturned: number
  empiricalRTP: number
  busted: boolean
  bustedAtRound: number | null
  balanceCurve: number[]
}

export interface SessionSampleConfig {
  rounds: number // per session
  houseEdgePercent: number
  startingBankroll: number // cents
  strategies: StrategyConfig[]
  seed: number
}

/** How one system did over many sessions. busts + behind + ahead = sessions. */
export interface SystemOdds {
  type: StrategyType
  busts: number
  behind: number // still playing at the end, with no more than it started with
  ahead: number
  medianFinalBalance: number // cents
  averageResult: number // cents per session, negative = a loss
  lossShare: number // of everything wagered, pooled over the sessions
}

export interface SessionSample {
  sessions: number
  roundsSimulated: number
  systems: SystemOdds[]
}

// ── Analytics ─────────────��───────────────────────────��─────────────────────

export interface DistributionBin {
  label: string
  min: number
  max: number
  count: number
  expected: number // theoretical count for comparison
}

// ── Setup Config (passed from setup screen) ────��────────────────────���───────

export interface SetupConfig {
  houseEdgePercent: number
  startingBankroll: number // dollars (converted to cents in store)
  speedFactor: number
  gameMode: GameMode
}

// ── Helpers ───────────���─────────────────────────��───────────────────────────

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100)
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`
}

export function formatMultiplier(m: number): string {
  return `${m.toFixed(2)}×`
}
