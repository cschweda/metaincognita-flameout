import { GAUNTLET_EDGE, GAUNTLET_ITEM_DEFS, GAUNTLET_REFERENCE_BET, SLOT_OUTCOMES, formatCents, formatMultiplier } from '~/types/flameout'
import type { GameChoice } from '~/types/flameout'
import { calculatePayoutCents, probabilityOfReaching, shortMultiple } from './flameout-math'
import { crateEmptyProbability, gauntletReserveCents } from './flameout-variants'
import { TOP_RUNG, bestRung, reachChance, rungPays, climbChance } from './flameout-ladder'
import { CLEAR_CHANCE, FOUNTAINS, WEATHERS, crossChance, landingPays } from './flameout-pigeon'
import type { Weather } from './flameout-pigeon'
import type { OwnRound } from './own-history'

/** The exact odds of one game, worked out from the same functions that run it. */
export interface MathTable {
  lead: string
  head: string[]
  rows: string[][]
  /** Row to mark, if one stands out */
  best?: number
  note: string
}

export const percent = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`
export const signedCents = (cents: number) => `${cents >= 0 ? '+' : ''}${formatCents(cents)}`

/** How far one $1 bet typically lands from its average, in dollars. */
const swing = (chance: number, pays: number) => `$${(pays * Math.sqrt(chance * (1 - chance))).toFixed(2)}`

const single = (label: string, chance: number, pays: number) =>
  [label, percent(chance), `${pays.toFixed(2)}×`, percent(chance * pays), swing(chance, pays)]
const SINGLE_HEAD = ['Chance', 'Pays', 'Returns', 'Swing per $1']

export function gameMath(game: GameChoice, edge: number): MathTable {
  const house = `${edge}%`
  switch (game) {
    case 'classic': return {
      lead: `The chance of reaching any multiplier is ${100 - edge} divided by it, as a percentage. Multiply chance by payout and every row comes to the same return.`,
      head: ['Cash out at', ...SINGLE_HEAD],
      rows: [1.1, 1.5, 2, 3, 5, 10, 50, 100].map(m => single(formatMultiplier(m), probabilityOfReaching(m, edge), m)),
      note: `The target never changes the ${house} price. It only changes the ride: the swing is how far a $1 bet typically lands from its average.`
    }
    case 'double': {
      const [safe, risky] = [1.5, 5]
      const both = probabilityOfReaching(risky, edge)
      const one = probabilityOfReaching(safe, edge) - both
      const row = (label: string, chance: number, paid: number) => [label, percent(chance), formatCents(paid), signedCents(paid - 2000)]
      return {
        lead: 'The starting plan: $10 on 1.5× and $10 on 5×, on the same flight. Three things can happen.',
        head: ['The flight', 'Chance', 'Paid back', 'Result'],
        rows: [
          row('Crashes before 1.5×', 1 - both - one, 0),
          row('Gets past 1.5×, not 5×', one, calculatePayoutCents(1000, safe)),
          row('Reaches 5×', both, calculatePayoutCents(1000, safe) + calculatePayoutCents(1000, risky))
        ],
        note: `The "safe" bet pays $15 on a $20 outlay, so when it is the only winner the round still loses $5. Both bets carry the same ${house}, so two cost twice as much as one: ${formatCents(2000 * edge / 100)} a round on average.`
      }
    }
    case 'short': return {
      lead: 'You win when the flight crashes below your target. The higher the target, the likelier that is, and the less it pays.',
      head: ['Crashes below', ...SINGLE_HEAD],
      rows: [1.2, 1.5, 2, 3, 5, 10].map(m => single(formatMultiplier(m), 1 - probabilityOfReaching(m, edge), shortMultiple(m, edge))),
      note: `Betting on the crash costs exactly what betting on the climb does: ${house}. Even money at 2× would hand you an advantage, which is why no casino offers it.`
    }
    case 'ladder': return {
      lead: 'The one game here where the moment you stop changes the price. Each row is the plan "always stop on this rung".',
      head: ['Stop on rung', 'Chance', 'Pays', 'Returns', 'Costs per $100'],
      rows: Array.from({ length: TOP_RUNG }, (_, i) => {
        const [chance, pays] = [reachChance(i + 1), rungPays(i + 1, edge)]
        return [`${i + 1}`, percent(chance), `${pays.toFixed(2)}×`, percent(chance * pays), `$${(100 * (1 - chance * pays)).toFixed(2)}`]
      }),
      best: bestRung(edge) - 1,
      note: `Rung ${bestRung(edge)} is the best place to stop. The top pays the most and is one of the worst bets on the ladder, which is how an uneven paytable makes its money.`
    }
    case 'predictor': return {
      lead: 'What the service says, and what is true. Its calls run from 1.20× to 2.50×, picked at random.',
      head: ['"Safe to"', 'Free tier claims', 'VIP claims', 'Real chance', 'Returns'],
      rows: [1.2, 1.5, 1.75, 2, 2.25, 2.5].map((m) => {
        const chance = probabilityOfReaching(m, edge)
        return [formatMultiplier(m), '86–93%', '95–99%', percent(chance), percent(chance * m)]
      }),
      note: `Following a call returns the same ${percent(1 - edge / 100, 0)} as any other target. VIP adds its $25 fee and nothing else: it is the same random number with a bigger claim beside it.`
    }
    case 'gauntlet': {
      const defs = Object.entries(GAUNTLET_ITEM_DEFS)
      const total = defs.reduce((sum, [, d]) => sum + d.weight, 0)
      const empty = crateEmptyProbability()
      const bonuses = defs.reduce((sum, [, d]) => sum + (d.minValue > 0 ? d.weight / total : 0), 0)
      const cost = GAUNTLET_EDGE * gauntletReserveCents(GAUNTLET_REFERENCE_BET)
      return {
        lead: 'What is inside a crate on a $10 bet. It is drawn when you touch it, so there is nothing to see coming.',
        head: ['Crate holds', 'Chance', 'Worth', 'Average'],
        rows: [
          ...defs.map(([name, d]) => {
            const chance = d.weight / total * (d.minValue > 0 ? 1 - empty : 1)
            return [name[0]!.toUpperCase() + name.slice(1), percent(chance), `${signedCents(d.minValue)} to ${signedCents(d.maxValue)}`, signedCents(Math.round((d.minValue + d.maxValue) / 2))]
          }),
          ['Nothing', percent(bonuses * empty), formatCents(0), formatCents(0)]
        ],
        note: `On average a crate costs ${formatCents(Math.round(cost))} at a $10 bet. The flight itself still costs ${house} of your bet, whatever you steer into. Steering decides how many of these you buy, never which.`
      }
    }
    case 'jackpot': {
      const { tripleSeven, triple, double } = SLOT_OUTCOMES
      const miss = 1 - tripleSeven.probability - triple.probability - double.probability
      const row = (label: string, chance: number, pays: number) => [label, percent(chance), `${pays}×`, percent(chance * pays)]
      return {
        lead: 'The reels, as a multiple of the stake the trigger takes from you.',
        head: ['Reels', 'Chance', 'Pays', 'Adds to return'],
        rows: [
          row('Triple 7s', tripleSeven.probability, tripleSeven.payoutMultiple),
          row('Any other triple', triple.probability, triple.payoutMultiple),
          row('A pair', double.probability, double.payoutMultiple),
          row('No match', miss, 0)
        ],
        note: `The last column adds up to 100%: a spin costs nothing on average and loses 7 times in 10. No real slot is this fair. The flight still costs ${house} of your bet, so the spins only make the ride rougher.`
      }
    }
    case 'pigeon': return {
      lead: 'The chance of getting that far, and what landing there pays, in each weather.',
      head: ['Fountains', ...WEATHERS.map(w => `${w[0]!.toUpperCase()}${w.slice(1)} (${percent(CLEAR_CHANCE[w], 0)})`)],
      rows: Array.from({ length: FOUNTAINS }, (_, i) =>
        [`${i + 1}`, ...WEATHERS.map(w => `${percent(crossChance(i + 1, w))} pays ${landingPays(i + 1, w, edge).toFixed(2)}×`)]),
      note: `Multiply the two numbers in any cell and you get about ${percent(1 - edge / 100, 0)}. Payouts round down to the hundredth, which costs the shortest hops a few cents more per $100. Otherwise there is no best fountain and no best weather, and the gurgling is not in the math because it is not in the draw.`
    }
  }
}

// ── Luck ────────────────────────────────────────────────────────────────────

export interface Luck {
  tries: number
  hits: number
  expected: number
  /** One standard deviation of the number of hits */
  spread: number
}

/** How many of a run of independent chances came in, against how many should. */
export function luckOf(draws: { chance: number, hit: boolean }[]): Luck {
  return draws.reduce((sum, { chance, hit }) => ({
    tries: sum.tries + 1,
    hits: sum.hits + (hit ? 1 : 0),
    expected: sum.expected + chance,
    spread: Math.hypot(sum.spread, Math.sqrt(chance * (1 - chance)))
  }), { tries: 0, hits: 0, expected: 0, spread: 0 })
}

/** In words. Two standard deviations either way takes in about 95% of sessions. */
export function luckWords({ tries, hits, expected, spread }: Luck): string {
  if (tries < 10) return 'Too few to say anything yet.'
  const off = spread > 0 ? (hits - expected) / spread : 0
  const side = off > 0 ? 'good' : 'bad'
  if (Math.abs(off) <= 1) return 'Right where chance puts most sessions.'
  if (Math.abs(off) <= 2) return `Slightly ${side} luck, and nothing unusual.`
  if (Math.abs(off) <= 3) return `Unusually ${side} luck. About 1 session in 20 lands this far out, one way or the other.`
  return `Remarkably ${side} luck. Fewer than 1 session in 300 lands this far out.`
}

/** Every ball or fountain in the log, with the chance it had. */
export function ownDraws(game: 'ladder' | 'pigeon', history: readonly OwnRound[]) {
  return history.flatMap(round => Array.from({ length: round.steps + (round.lost ? 1 : 0) }, (_, step) => ({
    step,
    chance: game === 'ladder' ? climbChance(step) : CLEAR_CHANCE[round.weather as Weather] ?? CLEAR_CHANCE.breezy,
    hit: step < round.steps
  })))
}
