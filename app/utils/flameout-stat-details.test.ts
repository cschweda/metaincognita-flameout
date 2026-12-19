import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS } from '~/types/flameout'
import type { BankrollState, RoundRecord } from '~/types/flameout'
import {
  biggestRound,
  buildStatDetail,
  currentStreakRounds,
  longestStreak,
  winRateSeries,
  worstDrawdown
} from './flameout-stat-details'
import type { StatContext, StatKey } from './flameout-stat-details'

const START = 100_000

/**
 * A session from [bet, cashout | null] pairs, with the bankroll counters
 * worked out the way the store keeps them.
 */
function session(plays: Array<[number, number | null]>, crash = 5): StatContext {
  const history: RoundRecord[] = []
  const bankroll: BankrollState = {
    balance: START, initialBalance: START, peakBalance: START, maxDrawdown: 0,
    totalWagered: 0, totalReturned: 0, sideGameNet: 0,
    roundsPlayed: 0, roundsWon: 0, roundsLost: 0,
    currentStreak: 0, longestWinStreak: 0, longestLossStreak: 0
  }
  plays.forEach(([bet, cashout], i) => {
    const payout = cashout ? Math.round(bet * cashout) : 0
    bankroll.balance += payout - bet
    bankroll.totalWagered += bet
    bankroll.totalReturned += payout
    bankroll.roundsPlayed++
    if (cashout) {
      bankroll.roundsWon++
      bankroll.currentStreak = Math.max(1, bankroll.currentStreak + 1)
      bankroll.longestWinStreak = Math.max(bankroll.longestWinStreak, bankroll.currentStreak)
    } else {
      bankroll.roundsLost++
      bankroll.currentStreak = Math.min(-1, bankroll.currentStreak - 1)
      bankroll.longestLossStreak = Math.max(bankroll.longestLossStreak, -bankroll.currentStreak)
    }
    bankroll.peakBalance = Math.max(bankroll.peakBalance, bankroll.balance)
    bankroll.maxDrawdown = Math.max(bankroll.maxDrawdown, bankroll.peakBalance - bankroll.balance)
    history.push({
      id: i + 1, crashPoint: cashout ? crash : 1.2, instant: false, bet,
      cashoutMultiplier: cashout, payout, profit: payout - bet,
      balanceAfter: bankroll.balance, timestamp: i
    })
  })
  return { history, bankroll, settings: { ...DEFAULT_SETTINGS }, maxDrawdown: bankroll.maxDrawdown }
}

const ids = (rounds: RoundRecord[]) => rounds.map(r => r.id)

describe('streaks', () => {
  //                 W          L            L            W          W          W          L
  const ctx = session([[1000, 2], [1000, null], [2000, null], [1000, 2], [1000, 2], [1000, 3], [500, null]])

  it('finds the rounds of the longest win and loss streaks', () => {
    expect(ids(longestStreak(ctx.history, 'win'))).toEqual([4, 5, 6])
    expect(ids(longestStreak(ctx.history, 'loss'))).toEqual([2, 3])
  })

  it('keeps the first of two equally long streaks, as the session counter does', () => {
    const tied = session([[100, null], [100, null], [100, 2], [100, null], [100, null]])
    expect(ids(longestStreak(tied.history, 'loss'))).toEqual([1, 2])
  })

  it('finds the streak the history ends on', () => {
    expect(ids(currentStreakRounds(ctx.history))).toEqual([7])
    expect(currentStreakRounds([])).toEqual([])
  })

  it('shows the longest loss streak with its rounds and what it cost', () => {
    const detail = buildStatDetail('worstLoss', ctx)
    expect(detail.title).toBe('Longest Loss Streak')
    expect(ids(detail.rounds)).toEqual([2, 3])
    expect(detail.facts).toContainEqual({ label: 'Longest streak', value: '2 losses in a row' })
    expect(detail.facts).toContainEqual({ label: 'Lost over the streak', value: '$30.00' })
    expect(detail.note).toBeUndefined()
  })

  it('says so, and lists nothing, when the streak has left the history', () => {
    const trimmed = { ...ctx, history: ctx.history.slice(3) } // loss streak was rounds 2–3
    const detail = buildStatDetail('worstLoss', trimmed)
    expect(detail.rounds).toEqual([])
    expect(detail.note).toMatch(/no longer in the round history/)
    expect(detail.facts).toEqual([{ label: 'Longest streak', value: '2 losses in a row' }])
  })

  it('has nothing to list before any round is played', () => {
    const detail = buildStatDetail('bestWin', session([]))
    expect(detail.facts).toEqual([{ label: 'Longest streak', value: 'None yet' }])
    expect(detail.note).toBeUndefined()
  })
})

describe('rounds', () => {
  //                 W          L            L            W
  const ctx = session([[1000, 2], [1000, null], [1000, null], [1000, 2]])

  it('tracks the win rate after every round', () => {
    expect(winRateSeries(ctx.history)).toEqual([
      { id: 1, won: true, rate: 1 },
      { id: 2, won: false, rate: 1 / 2 },
      { id: 3, won: false, rate: 1 / 3 },
      { id: 4, won: true, rate: 2 / 4 }
    ])
    expect(winRateSeries([])).toEqual([])
  })

  it('lists every round, newest first, with the win-rate series alongside', () => {
    const detail = buildStatDetail('rounds', ctx)
    expect(ids(detail.rounds)).toEqual([4, 3, 2, 1])
    expect(detail.winRate!.map(p => p.id)).toEqual([1, 2, 3, 4]) // the chart reads left to right
    expect(detail.winRate!.at(-1)!.rate).toBe(ctx.bankroll.roundsWon / ctx.bankroll.roundsPlayed)
    expect(detail.note).toBeUndefined()
  })

  it('says which rounds it covers once older ones have dropped out of the history', () => {
    const trimmed = { ...ctx, history: ctx.history.slice(2) }
    const detail = buildStatDetail('rounds', trimmed)
    expect(ids(detail.rounds)).toEqual([4, 3])
    expect(detail.note).toMatch(/most recent 2 of your 4 rounds/)
  })
})

describe('biggest win and loss', () => {
  const ctx = session([[1000, 2], [5000, null], [1000, 10], [2000, null]])

  it('picks the single round with the most profit, and the most lost', () => {
    expect(biggestRound(ctx.history, 'win')!.id).toBe(3)
    expect(biggestRound(ctx.history, 'loss')!.id).toBe(2)
    expect(biggestRound([], 'win')).toBeNull()
  })

  it('does not count a loss as the biggest win of an all-loss session', () => {
    expect(biggestRound(session([[100, null]]).history, 'win')).toBeNull()
  })

  it('shows the round behind it', () => {
    const detail = buildStatDetail('biggestWin', ctx)
    expect(ids(detail.rounds)).toEqual([3])
    expect(detail.facts).toContainEqual({ label: 'Profit', value: '$90.00' })
    expect(detail.facts).toContainEqual({ label: 'Cashed out at', value: '10.00×' })
  })
})

describe('max drawdown', () => {
  // 1000 → 1010 → 960 → 940 → 950 → 930 (deepest: 1010 → 930)
  const ctx = session([[1000, 2], [5000, null], [2000, null], [1000, 2], [2000, null]])

  it('finds the high point, the low point and the size of the worst drop', () => {
    const span = worstDrawdown(ctx.history)!
    expect(span.amount).toBe(8000)
    expect(span.peakRound!.id).toBe(1)
    expect(span.troughRound.id).toBe(5)
  })

  it('measures from the starting balance when no round ever beat it', () => {
    const span = worstDrawdown(session([[1000, null], [1000, null]]).history)!
    expect(span.peakRound).toBeNull()
    expect(span.peakBalance).toBe(START)
    expect(span.amount).toBe(2000)
  })

  it('is null when the balance never fell', () => {
    expect(worstDrawdown(session([[1000, 2], [1000, 2]]).history)).toBeNull()
    expect(worstDrawdown([])).toBeNull()
  })

  it('lists the rounds from the high point to the low point', () => {
    const detail = buildStatDetail('maxDrawdown', ctx)
    expect(ids(detail.rounds)).toEqual([1, 2, 3, 4, 5])
    expect(detail.facts).toContainEqual({ label: 'High point', value: '$1010.00 after round #1' })
    expect(detail.facts).toContainEqual({ label: 'Low point', value: '$930.00 after round #5' })
  })

  it('withholds the rounds when they do not add up to the recorded figure', () => {
    // e.g. a side-game hazard deepened the drop outside any round record
    const detail = buildStatDetail('maxDrawdown', { ...ctx, maxDrawdown: 12_000 })
    expect(detail.rounds).toEqual([])
    expect(detail.facts).toEqual([{ label: 'Max drawdown', value: '$120.00' }])
    expect(detail.note).toMatch(/can't be shown/)
  })
})

describe('forced instant crashes', () => {
  it('counts flagged rounds, not displayed 1.00× rounds, and says what to expect', () => {
    const ctx = session([[100, null], [100, null], [100, 2], [100, null]])
    ctx.history[0]!.instant = true
    ctx.history[0]!.crashPoint = 1.00
    ctx.history[1]!.crashPoint = 1.00 // organic: floored to 1.00×, not forced
    const detail = buildStatDetail('instant', ctx)
    expect(ids(detail.rounds)).toEqual([1])
    expect(detail.facts).toContainEqual({ label: 'Your rate', value: '25.0%' })
    // …and it accounts for the 1.00× round it left out, so the count doesn't look wrong
    expect(detail.facts).toContainEqual({ label: 'Other rounds shown as 1.00×', value: '1' })
    expect(detail.body.join(' ')).toMatch(/between 1\.00× and 1\.01×/)
    expect(detail.facts).toContainEqual({ label: 'Expected over time', value: '3%' })
  })
})

describe('every stat', () => {
  const KEYS: StatKey[] = [
    'rounds', 'winRate', 'wagered', 'rtp', 'currentStreak', 'bestWin', 'worstLoss',
    'biggestWin', 'biggestLoss', 'peakBalance', 'maxDrawdown', 'returned', 'sideGame',
    'averageCrash', 'medianCrash', 'instant', 'houseEdge', 'theoreticalRtp', 'speed'
  ]

  it.each(KEYS)('%s explains itself, with and without rounds played', (key) => {
    for (const ctx of [session([]), session([[1000, 2], [1000, null]])]) {
      const detail = buildStatDetail(key, ctx)
      expect(detail.title).not.toBe('')
      expect(detail.body.length).toBeGreaterThan(0)
      expect(detail.facts.length).toBeGreaterThan(0)
      for (const fact of detail.facts) expect(fact.value).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it('works the money stats out from the session totals', () => {
    const ctx = session([[1000, 2], [1000, null]]) // wagered $20, returned $20
    expect(buildStatDetail('rtp', ctx).facts).toContainEqual({ label: 'Your RTP', value: '100.0%' })
    expect(buildStatDetail('winRate', ctx).facts).toContainEqual({ label: 'Win rate', value: '50.0%' })
    expect(buildStatDetail('returned', ctx).facts).toContainEqual({ label: 'Net from the crash game', value: '+$0.00' })
    expect(buildStatDetail('houseEdge', ctx).facts).toContainEqual({ label: 'Expected loss on your wagers so far', value: '$0.60' })
  })
})
