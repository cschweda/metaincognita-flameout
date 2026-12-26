// The trophies. As in metaincognita-slots, every one is for trying or learning
// something: none needs a bigger bet, a long session or a big win, because those
// would teach people to chase.
import { LISTED_GAMES } from '~/types/flameout'
import type { GameSettings, RoundRecord } from '~/types/flameout'

export type Tier = 'bronze' | 'silver' | 'gold' | 'platinum'
export interface Trophy { id: string, name: string, how: string, tier: Tier }

export const CLIMBS = 10

export const TROPHIES: readonly Trophy[] = [
  { id: 'first-flight', name: 'First Flight', how: 'Play a round of any game', tier: 'bronze' },
  { id: 'regret', name: 'What Might Have Been', how: 'Cash out, then see the round go on to at least twice as much', tier: 'bronze' },
  { id: 'soaked', name: 'An Unfortunate Incident', how: 'Get the pigeon wet', tier: 'bronze' },
  { id: 'story', name: 'Story Time', how: 'Open the story behind a game', tier: 'bronze' },
  { id: 'auto', name: 'Stick to the Plan', how: 'Let auto-cashout end a round for you', tier: 'silver' },
  { id: 'rung', name: 'The Right Rung', how: 'Stop on the Ladder\'s best rung', tier: 'silver' },
  { id: 'lab', name: 'Lab Coat', how: 'Finish a run in the Sim Lab', tier: 'silver' },
  { id: 'learn', name: 'Did the Math', how: 'Read the Learn page to the end', tier: 'silver' },
  { id: 'tour', name: 'Grand Tour', how: `Play all ${LISTED_GAMES.length} games`, tier: 'gold' },
  { id: 'climber', name: 'Good Choices, Any Luck', how: `Make every choice right in ${CLIMBS} Ladder runs in a row, win or lose`, tier: 'gold' },
  { id: 'legend', name: 'Flight Commander', how: 'Earn every other trophy', tier: 'platinum' }
]

/** What a finished crash round earns. */
export function fromRound(round: RoundRecord, settings: Pick<GameSettings, 'autoCashoutTarget'>): string[] {
  const out = ['first-flight']
  const exit = round.cashoutMultiplier
  // A short is settled by the crash itself: nobody cashed it out
  if (exit === null || round.shortTarget) return out
  if (round.crashPoint >= exit * 2) out.push('regret')
  if (exit === settings.autoCashoutTarget) out.push('auto')
  return out
}

/** The trophies that follow from the games played, the run of good climbs and the ones already earned. */
export function followsFrom(games: readonly string[], climbs: number, earned: readonly string[]): string[] {
  const out: string[] = []
  if (LISTED_GAMES.every(g => games.includes(g.id))) out.push('tour')
  if (climbs >= CLIMBS) out.push('climber')
  const all = new Set([...earned, ...out])
  if (TROPHIES.every(t => t.id === 'legend' || all.has(t.id))) out.push('legend')
  return out
}
