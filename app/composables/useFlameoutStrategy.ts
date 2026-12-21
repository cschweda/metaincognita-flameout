import type { StrategyConfig, StrategyType, BatchSimConfig, BatchSimResult, SessionSample, SessionSampleConfig } from '~/types/flameout'
import { generateCrashPoint, calculatePayoutCents } from '~/utils/flameout-math'
import { createRng, seedAtOffset } from '~/utils/flameout-rng'

/**
 * Calculate the next bet for a given strategy and history.
 *
 * `fibPosition` is the Fibonacci system's position in the sequence — the
 * caller maintains it across rounds with nextFibPosition(). Other strategies
 * ignore it.
 */
export function nextBet(
  strategy: StrategyConfig,
  previousWon: boolean | null,
  currentBet: number,
  fibPosition: number,
  consecutiveWins: number
): number {
  const cap = strategy.maxBet || Infinity

  switch (strategy.type) {
    case 'flat':
      return strategy.baseBet

    case 'martingale':
      if (previousWon === null || previousWon) return strategy.baseBet
      return Math.min(currentBet * 2, cap)

    case 'dalembert':
      if (previousWon === null) return strategy.baseBet
      if (previousWon) return Math.max(strategy.baseBet, currentBet - strategy.baseBet)
      return Math.min(currentBet + strategy.baseBet, cap)

    case 'fibonacci': {
      // Classic system: the stake is the Fibonacci number at the current
      // position (1, 1, 2, 3, 5, …) — a win retreats two positions rather
      // than resetting, see nextFibPosition().
      const fib = fibonacci(fibPosition + 1)
      return Math.min(fib * strategy.baseBet, cap)
    }

    case 'paroli':
      if (previousWon === null || !previousWon) return strategy.baseBet
      // Three wins complete a cycle and the next one starts from base:
      // 1, 2, 4, 1, 2, 4 … (`>= 3` here left every win after the third at
      // base until a loss — the cycle never restarted).
      if (consecutiveWins % 3 === 0) return strategy.baseBet
      return Math.min(currentBet * 2, cap)

    default:
      return strategy.baseBet
  }
}

/**
 * Advance the Fibonacci system's sequence position: one step forward on a
 * loss, two steps back on a win (never below the start).
 */
export function nextFibPosition(position: number, won: boolean): number {
  return won ? Math.max(0, position - 2) : position + 1
}

function fibonacci(n: number): number {
  let a = 1, b = 1
  for (let i = 2; i < n; i++) {
    const temp = a + b
    a = b
    b = temp
  }
  return b
}

/** One player using one system: what the next bet depends on, and the money. */
interface PlayerState {
  balance: number
  currentBet: number
  previousWon: boolean | null
  fibPosition: number
  consecutiveWins: number
  totalWagered: number
  totalReturned: number
}

function createPlayer(strategy: StrategyConfig, startingBankroll: number): PlayerState {
  return {
    balance: startingBankroll,
    currentBet: strategy.baseBet,
    previousWon: null,
    fibPosition: 0,
    consecutiveWins: 0,
    totalWagered: 0,
    totalReturned: 0
  }
}

/** Size and place the next bet. False when there is nothing left to bet. */
function placeBet(player: PlayerState, strategy: StrategyConfig): boolean {
  const bet = nextBet(strategy, player.previousWon, player.currentBet, player.fibPosition, player.consecutiveWins)
  // Can't bet more than balance
  player.currentBet = Math.min(bet, player.balance)
  if (player.currentBet < 1) return false
  player.balance -= player.currentBet
  player.totalWagered += player.currentBet
  return true
}

/** Settle the bet in flight against a crash point. */
function settleBet(player: PlayerState, strategy: StrategyConfig, crashPoint: number): boolean {
  // A tie is a win — same rule as the live engine, so both converge to
  // P(win) = rtp/m and the Lab's numbers stay comparable to live play.
  const won = crashPoint >= strategy.cashoutTarget
  if (won) {
    const payout = calculatePayoutCents(player.currentBet, strategy.cashoutTarget)
    player.balance += payout
    player.totalReturned += payout
    player.consecutiveWins++
  } else {
    player.consecutiveWins = 0
  }
  player.fibPosition = nextFibPosition(player.fibPosition, won)
  player.previousWon = won
  return won
}

/**
 * Run a batch simulation with the given config.
 */
export function runBatchSimulation(config: BatchSimConfig): BatchSimResult {
  const random = createRng(config.seed)
  const player = createPlayer(config.strategy, config.startingBankroll)
  let peakBalance = player.balance
  let troughBalance = player.balance
  let roundsWon = 0
  let bustedAtRound: number | null = null
  const balanceCurve: number[] = [player.balance]

  let roundsPlayed = 0
  while (roundsPlayed < config.rounds) {
    if (!placeBet(player, config.strategy)) {
      bustedAtRound = roundsPlayed
      break
    }
    roundsPlayed++
    if (settleBet(player, config.strategy, generateCrashPoint(config.houseEdgePercent, random).crashPoint)) roundsWon++

    const { balance } = player
    if (balance > peakBalance) peakBalance = balance
    if (balance < troughBalance) troughBalance = balance
    balanceCurve.push(balance)

    if (balance < 1) {
      bustedAtRound = roundsPlayed
      break
    }
  }

  return {
    finalBalance: player.balance,
    peakBalance,
    troughBalance,
    roundsPlayed,
    roundsWon,
    roundsLost: roundsPlayed - roundsWon,
    totalWagered: player.totalWagered,
    totalReturned: player.totalReturned,
    empiricalRTP: player.totalWagered > 0 ? player.totalReturned / player.totalWagered : 0,
    busted: bustedAtRound !== null,
    bustedAtRound,
    balanceCurve
  }
}

/**
 * Plays whole sessions one at a time, so the caller can spread a long run over
 * several frames and show results as they come in.
 *
 * Every system in a session faces the same crash sequence. Session 1 is the
 * sequence runBatchSimulation() plays for the same seed; later sessions
 * continue from where a full-length one would have ended, so none overlap and
 * a system's results don't depend on which others it is compared with.
 */
export function createSessionSampler(config: SessionSampleConfig) {
  const tallies = config.strategies.map(strategy => ({
    strategy,
    finalBalances: [] as number[],
    busts: 0,
    ahead: 0,
    totalWagered: 0,
    totalReturned: 0
  }))
  let sessions = 0
  let roundsSimulated = 0

  function playSession() {
    const random = createRng(seedAtOffset(config.seed, sessions * config.rounds))
    const players = tallies.map(t => createPlayer(t.strategy, config.startingBankroll))
    let alive = players.map((_, i) => i)

    for (let round = 0; round < config.rounds && alive.length > 0; round++) {
      const { crashPoint } = generateCrashPoint(config.houseEdgePercent, random)
      let someoneBusted = false
      for (const i of alive) {
        const player = players[i]!
        const { strategy } = tallies[i]!
        if (placeBet(player, strategy)) {
          settleBet(player, strategy, crashPoint)
          roundsSimulated++
        }
        if (player.balance < 1) someoneBusted = true
      }
      if (someoneBusted) alive = alive.filter(i => players[i]!.balance >= 1)
    }

    players.forEach((player, i) => {
      const tally = tallies[i]!
      tally.finalBalances.push(player.balance)
      tally.totalWagered += player.totalWagered
      tally.totalReturned += player.totalReturned
      if (player.balance < 1) tally.busts++
      else if (player.balance > config.startingBankroll) tally.ahead++
    })
    sessions++
  }

  function summary(): SessionSample {
    return {
      sessions,
      roundsSimulated,
      systems: tallies.map(t => ({
        type: t.strategy.type,
        busts: t.busts,
        ahead: t.ahead,
        behind: sessions - t.busts - t.ahead,
        medianFinalBalance: median(t.finalBalances),
        averageResult: sessions > 0 ? (t.totalReturned - t.totalWagered) / sessions : 0,
        lossShare: t.totalWagered > 0 ? 1 - t.totalReturned / t.totalWagered : 0
      }))
    }
  }

  return { playSession, summary }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/**
 * All available strategy types with display names.
 */
export const STRATEGY_OPTIONS: { value: StrategyType, label: string, description: string }[] = [
  { value: 'flat', label: 'Flat', description: 'Same bet every round' },
  { value: 'martingale', label: 'Martingale', description: 'Double after loss, reset after win' },
  { value: 'dalembert', label: 'D\'Alembert', description: 'Increase by base after loss, decrease after win' },
  { value: 'fibonacci', label: 'Fibonacci', description: 'Advance the sequence on a loss, step back two on a win' },
  { value: 'paroli', label: 'Paroli', description: 'Double after a win, back to base after three in a row or any loss' }
]
