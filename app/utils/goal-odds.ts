import { DEFAULT_SETTINGS } from '~/types/flameout'
import type { GameChoice } from '~/types/flameout'
import { createRng } from './flameout-rng'
import { LAB_GAMES } from './game-lab'
import type { Plan } from './game-lab'
import { GOAL_MULTIPLES, goalCents, openingBet } from './session-goal'

/**
 * How often people reach a goal. It depends on how they play, so there is a
 * line for each of a few ways to play each game, from careful to bold.
 */
export const GOAL_PLANS: Record<GameChoice, readonly (readonly [name: string, plan: Plan])[]> = {
  classic: [['Cash out at 1.5×', { target: 1.5 }], ['Cash out at 2×', { target: 2 }], ['Cash out at 10×', { target: 10 }]],
  predictor: [['Cash out at 1.5×', { follow: 'nobody' }], ['Follow the free calls', { follow: 'free' }]],
  double: [['Half at 1.5×, half at 5×', { target: 1.5, second: 5 }], ['Both halves at 2×', { target: 2, second: 2 }], ['Half at 2×, half at 10×', { target: 2, second: 10 }]],
  short: [['Crashes below 5×', { target: 5 }], ['Crashes below 2×', { target: 2 }], ['Crashes below 1.2×', { target: 1.2 }]],
  gauntlet: [['2×, past every crate', { target: 2, crates: 'none' }], ['2×, first crate only', { target: 2, crates: 'first' }], ['2×, every crate', { target: 2, crates: 'all' }]],
  jackpot: [['2×, past every slot', { target: 2, spins: 'none' }], ['2×, first slot only', { target: 2, spins: 'first' }], ['2×, every slot', { target: 2, spins: 'all' }]],
  ladder: [['Stop on rung 1', { stop: 1 }], ['Stop on rung 4', { stop: 4 }], ['Stop on rung 8', { stop: 8 }]],
  pigeon: [['Calm, land after 1', { weather: 'calm', land: 1 }], ['Breezy, land after 4', { weather: 'breezy', land: 4 }], ['Stormy, land after 5', { weather: 'stormy', land: 5 }]]
}

export interface GoalOdds {
  /** people in 100 who get there; everybody else goes broke */
  made: number
  /** the middle person's session, either way it ended */
  rounds: number
}

/** With a bigger bankroll than this the biggest bet is less than a twentieth of it. */
export const MOST_FOR_ODDS = DEFAULT_SETTINGS.maxBet * 20

/**
 * Plays people through one plan by the game's own rules, always for the opening
 * bet, until they have the goal or can't cover the smallest bet. One session
 * answers for every goal: it is played on until the biggest.
 */
export function createGoalRun(game: GameChoice, plan: Plan, edge: number, bankroll: number, seed = 20261226) {
  const { play } = LAB_GAMES[game]
  const random = createRng(seed)
  const bet = openingBet(bankroll)
  const goals = GOAL_MULTIPLES.map(m => goalCents(bankroll, m)!)
  const made = goals.map(() => 0)
  const rounds = goals.map(() => [] as number[])
  let people = 0

  function playOne() {
    let [balance, round, next] = [bankroll, 0, 0]
    while (next < goals.length && balance >= DEFAULT_SETTINGS.minBet) {
      const { staked, paid, side } = play(plan, Math.min(bet, balance), edge, random, balance)
      balance += paid - staked + side
      round++
      while (next < goals.length && balance >= goals[next]!) {
        made[next]!++
        rounds[next++]!.push(round)
      }
    }
    for (; next < goals.length; next++) rounds[next]!.push(round)
    people++
  }

  const results = (): GoalOdds[] => goals.map((_, i) => ({
    made: Math.round(made[i]! / people * 100),
    rounds: rounds[i]!.toSorted((a, b) => a - b)[people >> 1] ?? 0
  }))

  return { playOne, results, people: () => people }
}
