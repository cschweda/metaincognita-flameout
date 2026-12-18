import type { StrategyConfig, StrategyType, BatchSimConfig, BatchSimResult } from '~/types/flameout'
import { generateCrashPoint, calculatePayoutCents } from '~/utils/flameout-math'
import { createRng } from '~/utils/flameout-rng'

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

/**
 * Run a batch simulation with the given config.
 */
export function runBatchSimulation(config: BatchSimConfig): BatchSimResult {
  const random = createRng(config.seed)
  let balance = config.startingBankroll
  let peakBalance = balance
  let troughBalance = balance
  let totalWagered = 0
  let totalReturned = 0
  let roundsWon = 0
  let roundsLost = 0
  let busted = false
  let bustedAtRound: number | null = null
  let fibPosition = 0
  let consecutiveWins = 0
  let previousWon: boolean | null = null
  let currentBet = config.strategy.baseBet

  const balanceCurve: number[] = [balance]

  let roundsPlayed = 0
  for (let i = 0; i < config.rounds; i++) {
    // Calculate bet
    currentBet = nextBet(config.strategy, previousWon, currentBet, fibPosition, consecutiveWins)

    // Can't bet more than balance
    if (currentBet > balance) currentBet = balance
    if (currentBet < 1) {
      busted = true
      bustedAtRound = i
      break
    }

    const { crashPoint } = generateCrashPoint(config.houseEdgePercent, random)

    balance -= currentBet
    totalWagered += currentBet
    roundsPlayed++

    // A tie is a win — same rule as the live engine, so both converge to
    // P(win) = rtp/m and the Lab's numbers stay comparable to live play.
    const won = crashPoint >= config.strategy.cashoutTarget
    if (won) {
      const payout = calculatePayoutCents(currentBet, config.strategy.cashoutTarget)
      balance += payout
      totalReturned += payout
      roundsWon++
      consecutiveWins++
    } else {
      roundsLost++
      consecutiveWins = 0
    }

    fibPosition = nextFibPosition(fibPosition, won)
    previousWon = won

    if (balance > peakBalance) peakBalance = balance
    if (balance < troughBalance) troughBalance = balance
    balanceCurve.push(balance)

    if (balance < 1) {
      busted = true
      bustedAtRound = i + 1
      break
    }
  }

  return {
    finalBalance: balance,
    peakBalance,
    troughBalance,
    roundsPlayed,
    roundsWon,
    roundsLost,
    totalWagered,
    totalReturned,
    empiricalRTP: totalWagered > 0 ? totalReturned / totalWagered : 0,
    busted,
    bustedAtRound,
    balanceCurve
  }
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
