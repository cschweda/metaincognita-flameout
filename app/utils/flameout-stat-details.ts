import { formatCents, formatMultiplier } from '~/types/flameout'
import type { BankrollState, GameSettings, RoundRecord } from '~/types/flameout'
import { timeToMultiplier } from './flameout-math'

/**
 * What the Session panel shows when a stat row is clicked: what the figure
 * means, the numbers it was worked out from, and — where the round history
 * still holds them — the actual rounds behind it.
 */

export type StatKey
  = | 'rounds' | 'winRate' | 'wagered' | 'rtp'
    | 'currentStreak' | 'bestWin' | 'worstLoss'
    | 'biggestWin' | 'biggestLoss'
    | 'peakBalance' | 'maxDrawdown' | 'returned' | 'sideGame'
    | 'averageCrash' | 'medianCrash' | 'instant'
    | 'houseEdge' | 'theoreticalRtp' | 'speed'

export interface StatFact {
  label: string
  value: string
}

export interface StatDetail {
  title: string
  /** Plain-language explanation, one paragraph per entry. */
  body: string[]
  facts: StatFact[]
  /** Caption for the rounds table. */
  roundsLabel?: string
  rounds: RoundRecord[]
  /** Why rounds are missing, when the figure has rounds behind it but they can't be shown. */
  note?: string
  /** Win rate after each round, oldest first — drawn as a sparkline above the rounds. */
  winRate?: WinRatePoint[]
}

export interface WinRatePoint {
  id: number
  won: boolean
  /** Rounds won so far ÷ rounds so far, counting this one. */
  rate: number
}

/** The running win rate after every round in the history, oldest first. */
export function winRateSeries(history: RoundRecord[]): WinRatePoint[] {
  let wins = 0
  return history.map((round, i) => {
    const won = isWin(round)
    if (won) wins++
    return { id: round.id, won, rate: wins / (i + 1) }
  })
}

export interface StatContext {
  history: RoundRecord[]
  bankroll: BankrollState
  settings: GameSettings
  /** The store's maxDrawdown getter (banked worst drop, or the live one if deeper). */
  maxDrawdown: number
}

/** A recorded round counts as a win when the bet was cashed out. */
function isWin(round: RoundRecord): boolean {
  return round.cashoutMultiplier !== null
}

function isForcedInstant(round: RoundRecord): boolean {
  return round.instant ?? (round.crashPoint === 1.00)
}

/**
 * The first longest unbroken run of wins (or losses) in the history —
 * first, because the session's counter only moves when a run is beaten.
 */
export function longestStreak(history: RoundRecord[], kind: 'win' | 'loss'): RoundRecord[] {
  let best: RoundRecord[] = []
  let run: RoundRecord[] = []
  for (const round of history) {
    if (isWin(round) === (kind === 'win')) {
      run.push(round)
      if (run.length > best.length) best = run
    } else {
      run = []
    }
  }
  return best
}

/** The unbroken run of same-result rounds the history ends on. */
export function currentStreakRounds(history: RoundRecord[]): RoundRecord[] {
  const last = history[history.length - 1]
  if (!last) return []
  const won = isWin(last)
  let start = history.length - 1
  while (start > 0 && isWin(history[start - 1]!) === won) start--
  return history.slice(start)
}

export interface DrawdownSpan {
  amount: number
  peakBalance: number
  /** Round that set the peak; null when the peak was the balance before the first recorded round. */
  peakRound: RoundRecord | null
  troughRound: RoundRecord
}

/**
 * Deepest drop from a running high to a later low, at settled balances.
 * Null when the balance never fell below a previous high.
 */
export function worstDrawdown(history: RoundRecord[]): DrawdownSpan | null {
  const first = history[0]
  if (!first) return null

  let peakBalance = first.balanceAfter - first.profit
  let peakRound: RoundRecord | null = null
  let worst: DrawdownSpan | null = null

  for (const round of history) {
    if (round.balanceAfter > peakBalance) {
      peakBalance = round.balanceAfter
      peakRound = round
      continue
    }
    const amount = peakBalance - round.balanceAfter
    if (amount > 0 && (!worst || amount > worst.amount)) {
      worst = { amount, peakBalance, peakRound, troughRound: round }
    }
  }
  return worst
}

function percent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)}%`
}

function signedCents(cents: number): string {
  return `${cents >= 0 ? '+' : ''}${formatCents(cents)}`
}

function streakText(length: number, win: boolean): string {
  const word = win ? (length === 1 ? 'win' : 'wins') : (length === 1 ? 'loss' : 'losses')
  return `${length} ${word} in a row`
}

/** The round with the largest profit (or, for 'loss', the largest loss); null if there is none. */
export function biggestRound(history: RoundRecord[], kind: 'win' | 'loss'): RoundRecord | null {
  let top: RoundRecord | null = null
  for (const round of history) {
    if (kind === 'win' ? round.profit <= 0 : round.profit >= 0) continue
    if (!top || (kind === 'win' ? round.profit > top.profit : round.profit < top.profit)) top = round
  }
  return top
}

const HISTORY_GONE = 'The rounds behind this figure are no longer in the round history, which keeps the most recent 1,000 rounds.'

export function buildStatDetail(key: StatKey, ctx: StatContext): StatDetail {
  const { history, bankroll, settings } = ctx
  const edge = settings.houseEdgePercent
  const rtp = 1 - edge / 100
  const none = bankroll.roundsPlayed === 0

  switch (key) {
    case 'rounds': {
      const trimmed = bankroll.roundsPlayed > history.length
      return {
        title: 'Rounds',
        body: ['Rounds you had a bet on. Rounds you sat out are not counted and are not recorded anywhere.'],
        facts: [
          { label: 'Played', value: String(bankroll.roundsPlayed) },
          { label: 'Won (cashed out)', value: String(bankroll.roundsWon) },
          { label: 'Lost (crashed first)', value: String(bankroll.roundsLost) }
        ],
        roundsLabel: history.length > 1 ? 'Every round, newest first' : 'Every round',
        rounds: [...history].reverse(),
        winRate: winRateSeries(history),
        note: trimmed
          ? `Only the most recent ${history.length.toLocaleString('en-US')} of your ${bankroll.roundsPlayed.toLocaleString('en-US')} rounds are kept, so the chart and the list cover those.`
          : undefined
      }
    }

    case 'winRate':
      return {
        title: 'Win Rate',
        body: [
          'The share of your rounds that ended in a cashout.',
          'A high win rate is not the same as being ahead. Cashing out early wins often but pays little; holding for big multipliers wins rarely but pays a lot. The expected result is the same either way.'
        ],
        facts: [
          { label: 'Rounds won', value: String(bankroll.roundsWon) },
          { label: 'Rounds played', value: String(bankroll.roundsPlayed) },
          { label: 'Win rate', value: none ? '—' : percent(bankroll.roundsWon / bankroll.roundsPlayed) }
        ],
        rounds: []
      }

    case 'wagered':
      return {
        title: 'Wagered',
        body: ['The total of every bet you have placed this session. Money you win and bet again counts each time, so this can be many times your bankroll.'],
        facts: [
          { label: 'Total wagered', value: formatCents(bankroll.totalWagered) },
          { label: 'Rounds played', value: String(bankroll.roundsPlayed) },
          { label: 'Average bet', value: none ? '—' : formatCents(Math.round(bankroll.totalWagered / bankroll.roundsPlayed)) }
        ],
        rounds: []
      }

    case 'rtp':
      return {
        title: 'RTP (return to player)',
        body: [
          'What you have been paid back as a share of what you wagered. Above 100% means the crash game has paid you more than you bet so far.',
          `Over a short session this swings widely. Over many rounds it settles toward the theoretical ${percent(rtp)}, which is what a ${edge}% house edge leaves. Side-game results are not included.`,
          'Payouts are rounded down to the cent. Whole-dollar bets always pay exactly; a bet with odd cents can lose a fraction of a cent on each win, which pulls this figure slightly lower.'
        ],
        facts: [
          { label: 'Returned', value: formatCents(bankroll.totalReturned) },
          { label: 'Wagered', value: formatCents(bankroll.totalWagered) },
          { label: 'Your RTP', value: bankroll.totalWagered === 0 ? '—' : percent(bankroll.totalReturned / bankroll.totalWagered) },
          { label: 'Theoretical RTP', value: percent(rtp) }
        ],
        rounds: []
      }

    case 'currentStreak': {
      const length = Math.abs(bankroll.currentStreak)
      const run = currentStreakRounds(history)
      const matches = run.length === length
      return {
        title: 'Current Streak',
        body: [
          'How many rounds in a row you have just won (W) or lost (L). It resets as soon as the result changes.',
          'Streaks carry no information about the next round: every crash point is drawn independently.'
        ],
        facts: length === 0
          ? [{ label: 'Current streak', value: 'None yet' }]
          : [
              { label: 'Current streak', value: streakText(length, bankroll.currentStreak > 0) },
              ...(matches ? [{ label: 'Net over the streak', value: signedCents(run.reduce((s, r) => s + r.profit, 0)) }] : [])
            ],
        roundsLabel: 'Rounds in this streak',
        rounds: matches ? run : [],
        note: length > 0 && !matches ? HISTORY_GONE : undefined
      }
    }

    case 'bestWin':
    case 'worstLoss': {
      const win = key === 'bestWin'
      const length = win ? bankroll.longestWinStreak : bankroll.longestLossStreak
      const run = longestStreak(history, win ? 'win' : 'loss')
      const matches = length > 0 && run.length === length
      const net = run.reduce((s, r) => s + r.profit, 0)
      return {
        title: win ? 'Longest Win Streak' : 'Longest Loss Streak',
        body: [
          win
            ? 'The most rounds you have won in a row this session. It counts rounds, not dollars: your largest single win is under Biggest Win.'
            : 'The most rounds you have lost in a row this session. It counts rounds, not dollars: your largest single loss is under Biggest Loss.',
          win
            ? 'Long win streaks are common when you cash out early, because low targets are reached most of the time.'
            : 'Losing streaks are a normal part of the game, and they get longer the higher you aim: a 10× target fails about nine times in ten.'
        ],
        facts: length === 0
          ? [{ label: 'Longest streak', value: 'None yet' }]
          : [
              { label: 'Longest streak', value: streakText(length, win) },
              ...(matches ? [{ label: win ? 'Won over the streak' : 'Lost over the streak', value: formatCents(Math.abs(net)) }] : [])
            ],
        roundsLabel: 'Rounds in the streak',
        rounds: matches ? run : [],
        note: length > 0 && !matches ? HISTORY_GONE : undefined
      }
    }

    case 'biggestWin':
    case 'biggestLoss': {
      const win = key === 'biggestWin'
      const round = biggestRound(history, win ? 'win' : 'loss')
      const decided = win ? bankroll.roundsWon : bankroll.roundsLost
      return {
        title: win ? 'Biggest Win' : 'Biggest Loss',
        body: [
          win
            ? 'The most profit you have made on a single round: the payout minus the bet.'
            : 'The most you have lost on a single round. A lost round always costs the whole bet, so this is your largest losing bet.'
        ],
        facts: round
          ? [
              { label: win ? 'Profit' : 'Loss', value: formatCents(Math.abs(round.profit)) },
              { label: 'Bet', value: formatCents(round.bet) },
              win
                ? { label: 'Cashed out at', value: formatMultiplier(round.cashoutMultiplier ?? 0) }
                : { label: 'Crashed at', value: formatMultiplier(round.crashPoint) }
            ]
          : [{ label: win ? 'Biggest win' : 'Biggest loss', value: 'None yet' }],
        roundsLabel: 'The round',
        rounds: round ? [round] : [],
        note: !round && decided > 0 ? HISTORY_GONE : undefined
      }
    }

    case 'peakBalance': {
      const round = history.find(r => r.balanceAfter === bankroll.peakBalance)
      const facts: StatFact[] = [
        { label: 'Peak balance', value: formatCents(bankroll.peakBalance) },
        { label: 'Balance now', value: formatCents(bankroll.balance) },
        { label: 'Below the peak by', value: formatCents(Math.max(0, bankroll.peakBalance - bankroll.balance)) }
      ]
      return {
        title: 'Peak Balance',
        body: ['The highest your balance has been this session. After a bust and re-buy it starts again from the new bankroll.'],
        facts,
        roundsLabel: 'Round that reached the peak',
        rounds: round ? [round] : [],
        note: round || none
          ? undefined
          : 'No recorded round ended on exactly this balance. The peak was either your starting bankroll, reached partway through a round, or set by a round that has dropped out of the 1,000-round history.'
      }
    }

    case 'maxDrawdown': {
      const span = worstDrawdown(history)
      const matches = !!span && span.amount === ctx.maxDrawdown
      const facts: StatFact[] = [{ label: 'Max drawdown', value: formatCents(ctx.maxDrawdown) }]
      let rounds: RoundRecord[] = []
      if (matches && span) {
        facts.push(
          { label: 'High point', value: `${formatCents(span.peakBalance)}${span.peakRound ? ` after round #${span.peakRound.id}` : ' (before your first round)'}` },
          { label: 'Low point', value: `${formatCents(span.troughRound.balanceAfter)} after round #${span.troughRound.id}` }
        )
        const from = span.peakRound ? history.indexOf(span.peakRound) : 0
        rounds = history.slice(from, history.indexOf(span.troughRound) + 1)
      }
      return {
        title: 'Max Drawdown',
        body: [
          'The biggest drop your balance has taken from a high point to a later low point. It measures how bad the worst stretch was, not how much you are down overall.',
          'It only ever grows: climbing back to a new high does not erase it.'
        ],
        facts,
        roundsLabel: 'Rounds from the high point to the low point',
        rounds,
        note: ctx.maxDrawdown > 0 && !matches
          ? 'The exact rounds can\'t be shown for this one: the drop involved a side game, a re-buy, a bet still in play, or rounds that have dropped out of the 1,000-round history.'
          : undefined
      }
    }

    case 'returned':
      return {
        title: 'Returned',
        body: ['Everything the crash game has paid you on cashouts, including your own stake coming back. Compare it with what you wagered to see the net result.'],
        facts: [
          { label: 'Returned', value: formatCents(bankroll.totalReturned) },
          { label: 'Wagered', value: formatCents(bankroll.totalWagered) },
          { label: 'Net from the crash game', value: signedCents(bankroll.totalReturned - bankroll.totalWagered) }
        ],
        rounds: []
      }

    case 'sideGame':
      return {
        title: 'Side Game',
        body: [
          'What the Gauntlet crates or Jackpot spins have won or lost you, separate from the crash game itself.',
          'It is kept out of RTP and the other crash statistics so that a lucky side game cannot hide what the house edge is doing to your bets.'
        ],
        facts: [
          { label: 'Side game net', value: signedCents(bankroll.sideGameNet) },
          { label: 'Crash game net', value: signedCents(bankroll.balance - bankroll.initialBalance - bankroll.sideGameNet) },
          { label: 'Total profit / loss', value: signedCents(bankroll.balance - bankroll.initialBalance) }
        ],
        rounds: []
      }

    case 'averageCrash': {
      const highest = history.reduce<RoundRecord | null>((top, r) => (!top || r.crashPoint > top.crashPoint ? r : top), null)
      const mean = history.length ? history.reduce((s, r) => s + r.crashPoint, 0) / history.length : 0
      return {
        title: 'Average Crash Point',
        body: [
          'The plain average of the crash points in your round history.',
          'Treat it with suspicion. A single very high round drags it up for hundreds of rounds, and in theory it never settles on a value. The median is the number that tells you what a typical round looks like.'
        ],
        facts: history.length
          ? [
              { label: 'Average', value: formatMultiplier(mean) },
              { label: 'Rounds averaged', value: String(history.length) },
              { label: 'Highest', value: `${formatMultiplier(highest!.crashPoint)} (round #${highest!.id})` }
            ]
          : [{ label: 'Average', value: '—' }],
        roundsLabel: 'Highest round',
        rounds: highest ? [highest] : []
      }
    }

    case 'medianCrash': {
      const sorted = history.map(r => r.crashPoint).sort((a, b) => a - b)
      const mid = Math.floor(sorted.length / 2)
      const median = sorted.length === 0 ? 0 : sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!
      return {
        title: 'Median Crash Point',
        body: [
          'The middle crash point: half of your rounds crashed below it and half above.',
          `With a ${edge}% house edge the long-run median is ${formatMultiplier(2 * rtp)}, so a 2.00× target fails slightly more often than it succeeds.`
        ],
        facts: [
          { label: 'Your median', value: sorted.length ? formatMultiplier(median) : '—' },
          { label: 'Rounds counted', value: String(sorted.length) },
          { label: 'Long-run median', value: formatMultiplier(2 * rtp) }
        ],
        rounds: []
      }
    }

    case 'instant': {
      const forced = history.filter(isForcedInstant)
      // Shown as 1.00× but not forced: the two-decimal display rounds a
      // crash anywhere in [1.00, 1.01) down to 1.00×.
      const natural = history.filter(r => r.crashPoint === 1.00 && !isForcedInstant(r)).length
      return {
        title: 'Forced Instant Crashes',
        body: [
          `This is how the house edge is taken. In ${edge}% of rounds the game crashes at 1.00× before anyone can cash out, and every bet on that round is lost.`,
          `The figure is the share of your rounds so far that went this way. It is not the house edge itself: over a few rounds it is often 0%, and over many rounds it approaches ${edge}%.`,
          'Not every round shown as 1.00× is one of these. A round can also crash on its own between 1.00× and 1.01×, which displays as 1.00× because crash points are rounded down to two decimals. Those are ordinary crashes and are not counted here.'
        ],
        facts: [
          { label: 'Forced instant crashes', value: String(forced.length) },
          { label: 'Other rounds shown as 1.00×', value: String(natural) },
          { label: 'Rounds counted', value: String(history.length) },
          { label: 'Your rate', value: history.length ? percent(forced.length / history.length) : '—' },
          { label: 'Expected over time', value: `${edge}%` }
        ],
        roundsLabel: 'Rounds that crashed instantly',
        rounds: forced
      }
    }

    case 'houseEdge':
      return {
        title: 'House Edge',
        body: [
          `The share of every dollar wagered that the game keeps on average. At ${edge}%, each $1.00 you bet is worth ${formatCents(Math.round(rtp * 100))} in the long run.`,
          'It is the same at every cashout target, so no betting strategy changes it. You chose it on the setup screen; start a new game to change it.'
        ],
        facts: [
          { label: 'House edge', value: `${edge}%` },
          { label: 'Expected loss per $100 wagered', value: formatCents(Math.round(edge * 100)) },
          { label: 'Expected loss on your wagers so far', value: formatCents(Math.round(bankroll.totalWagered * edge / 100)) }
        ],
        rounds: []
      }

    case 'theoreticalRtp':
      return {
        title: 'Theoretical RTP',
        body: [
          `Return to player: what the game pays back per dollar wagered over the long run. It is simply 100% minus the ${edge}% house edge.`,
          'Your own RTP (in the tiles above) will wander around this number and close in on it as rounds add up.'
        ],
        facts: [
          { label: 'Theoretical RTP', value: percent(rtp) },
          { label: 'Your RTP so far', value: bankroll.totalWagered === 0 ? '—' : percent(bankroll.totalReturned / bankroll.totalWagered) }
        ],
        rounds: []
      }

    case 'speed': {
      const seconds = (m: number) => `${(timeToMultiplier(m, settings.speedFactor) / 1000).toFixed(1)}s`
      return {
        title: 'Speed',
        body: ['How fast the multiplier climbs. It changes how long a round takes and nothing else: crash points and odds are identical at every speed.'],
        facts: [
          { label: 'Speed', value: `${settings.speedFactor}×` },
          { label: 'Time to reach 2.00×', value: seconds(2) },
          { label: 'Time to reach 10.00×', value: seconds(10) }
        ],
        rounds: []
      }
    }
  }
}
