import { GAUNTLET_EDGE } from '~/types/flameout'
import type { GameChoice, StrategyType } from '~/types/flameout'
import { nextBet, nextFibPosition } from '~/composables/useFlameoutStrategy'
import { calculatePayoutCents, generateCrashPoint, maxShortTarget, probabilityOfReaching, shortPayoutCents, timeToMultiplier } from './flameout-math'
import { createRng, seedAtOffset } from './flameout-rng'
import type { RandomFn } from './flameout-rng'
import { crashElapsedMs } from './flameout-round'
import { calcSlotPayout, gauntletReserveCents, gauntletSpawnInterval, jackpotSpawnInterval, makeGauntletItem, makeJackpotTrigger, openCrate, rollReels } from './flameout-variants'
import { VIP_PRICE_CENTS, nextSignal } from './flameout-predictor'
import { TOP_RUNG, drawBall, reachChance, rungPays } from './flameout-ladder'
import { FOUNTAINS, WEATHERS, clearsFountain, crossChance, landingPays } from './flameout-pigeon'
import type { Weather } from './flameout-pigeon'

/**
 * The Sim Lab: any game, played by two plans over the same luck. It runs the
 * rules the games run, not a copy of them, so what it finds is true of them.
 */

export type Plan = Record<string, number | string>

export interface PlanField {
  key: string
  label: string
  /** A number to type, or a list to choose from */
  options?: readonly (readonly [value: string | number, label: string])[]
  min?: number
  max?: number
}

/** One round, in cents. `side` is what crates or reels added or took. */
interface Played {
  staked: number
  paid: number
  side: number
  /** What the round was worth on average, before anything was drawn */
  expected: number
}

interface LabGame {
  fields: readonly PlanField[]
  plans: readonly [Plan, Plan]
  /** Paid once, when the session starts */
  fee?: (plan: Plan) => number
  play: (plan: Plan, bet: number, edge: number, random: RandomFn, balance: number) => Played
}

const MAX_TARGET = 100
const target = (key = 'target', label = 'Cash out at'): PlanField => ({ key, label, min: 1.01, max: MAX_TARGET })
const n = (plan: Plan, key: string) => Number(plan[key])

function winOrLose(bet: number, won: boolean, payout: number, chance: number, side = 0, sideExpected = 0): Played {
  return { staked: bet, paid: won ? payout : 0, side, expected: chance * payout - bet + sideExpected }
}

/** A flight cashed out at a target, with things to fly into on the way. */
function flight(bet: number, at: number, edge: number, random: RandomFn) {
  const { crashPoint } = generateCrashPoint(edge, random)
  const won = crashPoint >= at
  return {
    won,
    payout: calculatePayoutCents(bet, at),
    chance: probabilityOfReaching(at, edge),
    endsAt: won ? timeToMultiplier(at) : crashElapsedMs(crashPoint, 1)
  }
}

/** The moments after the first at which the game puts up another crate or trigger. */
function nextSpawn(last: number, interval: (ms: number) => number): number {
  // The interval shortens as the flight goes on, so it depends on the answer
  let next = last + interval(last)
  for (let i = 0; i < 3; i++) next = last + interval(next)
  return next
}

export const LAB_GAMES: Record<GameChoice, LabGame> = {
  classic: {
    fields: [target()],
    plans: [{ target: 1.5 }, { target: 10 }],
    play: (plan, bet, edge, random) => {
      const f = flight(bet, n(plan, 'target'), edge, random)
      return winOrLose(bet, f.won, f.payout, f.chance)
    }
  },
  double: {
    fields: [target('target', 'Half the bet at'), target('second', 'Other half at')],
    plans: [{ target: 1.5, second: 5 }, { target: 2, second: 2 }],
    play: (plan, bet, edge, random) => {
      const { crashPoint } = generateCrashPoint(edge, random)
      const halves = [[Math.ceil(bet / 2), n(plan, 'target')], [Math.floor(bet / 2), n(plan, 'second')]] as const
      const out: Played = { staked: bet, paid: 0, side: 0, expected: -bet }
      for (const [stake, at] of halves) {
        const payout = calculatePayoutCents(stake, at)
        if (crashPoint >= at) out.paid += payout
        out.expected += probabilityOfReaching(at, edge) * payout
      }
      return out
    }
  },
  short: {
    fields: [target('target', 'Crashes below')],
    plans: [{ target: 1.5 }, { target: 5 }],
    play: (plan, bet, edge, random) => {
      const below = Math.min(n(plan, 'target'), maxShortTarget(edge))
      const { crashPoint } = generateCrashPoint(edge, random)
      return winOrLose(bet, crashPoint < below, shortPayoutCents(bet, below, edge), 1 - probabilityOfReaching(below, edge))
    }
  },
  ladder: {
    fields: [{ key: 'stop', label: 'Stop on rung', options: Array.from({ length: TOP_RUNG }, (_, i) => [i + 1, `${i + 1}`] as const) }],
    plans: [{ stop: 4 }, { stop: 12 }],
    play: (plan, bet, edge, random) => {
      const stop = n(plan, 'stop')
      let rung = 0
      while (rung < stop && drawBall(rung, random) === 'green') rung++
      return winOrLose(bet, rung === stop, calculatePayoutCents(bet, rungPays(stop, edge)), reachChance(stop))
    }
  },
  predictor: {
    fields: [{ key: 'follow', label: 'Listen to', options: [['free', 'The free calls'], ['vip', 'The VIP calls ($25)'], ['nobody', 'Nobody, always 2×']] }],
    plans: [{ follow: 'vip' }, { follow: 'nobody' }],
    fee: plan => plan.follow === 'vip' ? VIP_PRICE_CENTS : 0,
    play: (plan, bet, edge, random) => {
      // The game picks the call first. Drawn second here so both plans get the
      // same flight, which only works because neither knows about the other.
      const f = generateCrashPoint(edge, random)
      const at = plan.follow === 'nobody' ? 2 : nextSignal(plan.follow === 'vip', random).signal
      return winOrLose(bet, f.crashPoint >= at, calculatePayoutCents(bet, at), probabilityOfReaching(at, edge))
    }
  },
  gauntlet: {
    fields: [target(), { key: 'crates', label: 'Crates', options: [['all', 'Open every one'], ['first', 'Only the first'], ['none', 'Fly past them all']] }],
    plans: [{ target: 2, crates: 'all' }, { target: 2, crates: 'none' }],
    play: (plan, bet, edge, random, balance) => {
      const f = flight(bet, n(plan, 'target'), edge, random)
      const reserve = gauntletReserveCents(bet)
      let [side, opened] = [0, 0]
      const limit = plan.crates === 'all' ? Infinity : plan.crates === 'first' ? 1 : 0
      for (let id = 0, spawn = 0; id < limit && spawn < f.endsAt; id++, spawn = nextSpawn(spawn, gauntletSpawnInterval)) {
        if (makeGauntletItem(id, spawn, random, id === 0).timeMs >= f.endsAt) continue
        if (balance - bet + side < reserve) break
        side += openCrate(bet, random).value
        opened++
      }
      return winOrLose(bet, f.won, f.payout, f.chance, side, -opened * GAUNTLET_EDGE * reserve)
    }
  },
  jackpot: {
    fields: [target(), { key: 'spins', label: 'Slot triggers', options: [['all', 'Grab every one'], ['first', 'Only the first'], ['none', 'Fly past them all']] }],
    plans: [{ target: 2, spins: 'all' }, { target: 2, spins: 'none' }],
    play: (plan, bet, edge, random, balance) => {
      const f = flight(bet, n(plan, 'target'), edge, random)
      let side = 0
      const limit = plan.spins === 'all' ? Infinity : plan.spins === 'first' ? 1 : 0
      for (let id = 0, spawn = 0; id < limit && spawn < f.endsAt; id++, spawn = nextSpawn(spawn, jackpotSpawnInterval)) {
        const trigger = makeJackpotTrigger(id, spawn, random, id === 0)
        if (trigger.timeMs >= f.endsAt || balance - bet + side < trigger.stake) continue
        side += calcSlotPayout(rollReels(random), trigger.stake) - trigger.stake
      }
      return winOrLose(bet, f.won, f.payout, f.chance, side)
    }
  },
  pigeon: {
    fields: [
      { key: 'weather', label: 'Weather', options: WEATHERS.map(w => [w, w[0]!.toUpperCase() + w.slice(1)] as const) },
      { key: 'land', label: 'Land after fountain', options: Array.from({ length: FOUNTAINS }, (_, i) => [i + 1, `${i + 1}`] as const) }
    ],
    plans: [{ weather: 'calm', land: 1 }, { weather: 'stormy', land: 5 }],
    play: (plan, bet, edge, random) => {
      const weather = plan.weather as Weather
      const land = n(plan, 'land')
      let cleared = 0
      while (cleared < land && clearsFountain(weather, random)) cleared++
      return winOrLose(bet, cleared === land, calculatePayoutCents(bet, landingPays(land, weather, edge)), crossChance(land, weather))
    }
  }
}

// ── Whole sessions ──────────────────────────────────────────────────────────

export interface LabConfig {
  game: GameChoice
  /** Each plan's `system` says how it sizes its bets; flat when missing */
  plans: Plan[]
  bet: number // cents
  bankroll: number // cents
  rounds: number
  edge: number
  seed: number
}

/** Points along a session at which every balance is noted. */
export const CHECKPOINTS = 50
/** Draws set aside for each round, so no round can run into the next one's. */
const DRAWS_PER_ROUND = 256
export const LAB_MIN_BET = 100
export const LAB_MAX_BET = 100_000

export interface PlanResult {
  busts: number
  ahead: number
  behind: number
  average: number // cents won or lost per session
  /** What the odds alone say the average should be, given the bets it made */
  expected: number
  /** Standard error of `average` */
  error: number
  wagered: number // cents per session
  finals: number[] // sorted
  /** At each checkpoint: the 10th, 50th and 90th percentile balance */
  bands: [low: number, middle: number, high: number][]
}

const at = (sorted: readonly number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0

export function createLab(config: LabConfig) {
  const { play, fee } = LAB_GAMES[config.game]
  const checkpoints = Math.min(CHECKPOINTS, config.rounds)
  const tallies = config.plans.map(plan => ({
    plan,
    busts: 0,
    ahead: 0,
    wagered: 0,
    net: 0,
    squares: 0,
    expected: 0,
    finals: [] as number[],
    along: Array.from({ length: checkpoints + 1 }, () => [] as number[])
  }))
  let sessions = 0

  function playSession() {
    for (const tally of tallies) {
      const system = { type: (tally.plan.system ?? 'flat') as StrategyType, baseBet: config.bet, cashoutTarget: 0, maxBet: LAB_MAX_BET }
      const cost = fee?.(tally.plan) ?? 0
      let balance = config.bankroll - cost
      tally.expected -= cost
      let bet = config.bet
      let [won, fib, streak] = [null as boolean | null, 0, 0]
      tally.along[0]!.push(balance)
      let mark = 1

      for (let round = 0; round < config.rounds; round++) {
        if (balance >= LAB_MIN_BET) {
          bet = Math.min(nextBet(system, won, bet, fib, streak), balance)
          // Its own stretch of the sequence for every round, so both plans
          // meet the same flight however many draws the last one took
          const random = createRng(seedAtOffset(config.seed, (sessions * config.rounds + round) * DRAWS_PER_ROUND))
          const { staked, paid, side, expected } = play(tally.plan, bet, config.edge, random, balance)
          balance += paid - staked + side
          tally.wagered += staked
          tally.expected += expected
          won = paid > staked
          fib = nextFibPosition(fib, won)
          streak = won ? streak + 1 : 0
        }
        if (round + 1 >= Math.round(mark * config.rounds / checkpoints)) tally.along[mark++]!.push(balance)
      }

      const net = balance - config.bankroll
      tally.net += net
      tally.squares += net * net
      tally.finals.push(balance)
      if (balance < LAB_MIN_BET) tally.busts++
      else if (net > 0) tally.ahead++
    }
    sessions++
  }

  function results(): PlanResult[] {
    return tallies.map((t) => {
      const average = t.net / sessions
      return {
        busts: t.busts,
        ahead: t.ahead,
        behind: sessions - t.busts - t.ahead,
        average,
        expected: t.expected / sessions,
        error: Math.sqrt(Math.max(0, t.squares / sessions - average * average) / sessions),
        wagered: t.wagered / sessions,
        finals: Float64Array.from(t.finals).sort() as unknown as number[],
        bands: t.along.map((balances) => {
          const sorted = Float64Array.from(balances).sort() as unknown as number[]
          return [at(sorted, 0.1), at(sorted, 0.5), at(sorted, 0.9)]
        })
      }
    })
  }

  return { playSession, results, sessions: () => sessions }
}

/** Count balances into equal bins from nothing to `top`; the last one takes the rest. */
export function binBalances(sorted: readonly number[], top: number, bins: number): number[] {
  const counts = Array.from({ length: bins }, () => 0)
  for (const balance of sorted) counts[Math.min(bins - 1, Math.floor(balance / top * bins))]!++
  return counts
}
