/**
 * Pure game logic for the Gauntlet and Jackpot variants.
 *
 * Everything here is deterministic given a RandomFn, so the side-game
 * economics are unit-testable — the canvas component only renders and
 * detects collisions.
 */

import { GAUNTLET_ITEM_DEFS, GAUNTLET_REFERENCE_BET, GAUNTLET_EDGE, SLOT_SYMBOLS, SLOT_OUTCOMES } from '~/types/flameout'
import type { CrateOutcome, GauntletItem, GauntletItemType, JackpotTrigger, SlotSymbol } from '~/types/flameout'
import type { RandomFn } from './flameout-rng'

// ── Gauntlet ────────────────────────────────────────────────────────────────

export const GAUNTLET_SPAWN_BASE_MS = 1400
export const JACKPOT_SPAWN_BASE_MS = 2200

/** Vertical spawn band, as a fraction of canvas height around the curve. */
export const ITEM_Y_SPREAD_FRAC = 0.38

/** Closest an item or the jet may come to the top or bottom edge, in px. */
const EDGE_INSET_PX = 24

/**
 * Hold a y position inside the visible canvas. The spawn band is centred on
 * the curve, and the curve runs near the bottom early and near the top later,
 * so up to about 30% of crates and triggers were centred past an edge.
 */
export function keepOnCanvas(y: number, height: number): number {
  return Math.max(EDGE_INSET_PX, Math.min(height - EDGE_INSET_PX, y))
}

export function pickGauntletItemType(random: RandomFn = Math.random): GauntletItemType {
  const types = Object.entries(GAUNTLET_ITEM_DEFS)
  const totalWeight = types.reduce((a, [, d]) => a + d.weight, 0)
  let roll = random() * totalWeight
  for (const [t, def] of types) {
    roll -= def.weight
    if (roll <= 0) return t as GauntletItemType
  }
  return 'coin'
}

/**
 * Scale a table value (cents at the reference bet) to the live bet. Rounds
 * the magnitude, so bonuses and hazards round the same way and the spawn EV
 * stays zero; never rounds an item away to nothing.
 */
export function scaleToBet(valueAtReference: number, betCents: number): number {
  const magnitude = Math.max(1, Math.round((Math.abs(valueAtReference) * betCents) / GAUNTLET_REFERENCE_BET))
  return valueAtReference < 0 ? -magnitude : magnitude
}

/** Uniform value within the item's range (sign carried by the def), scaled to the bet. */
export function rollGauntletItemValue(
  type: GauntletItemType,
  random: RandomFn = Math.random,
  betCents: number = GAUNTLET_REFERENCE_BET
): number {
  const def = GAUNTLET_ITEM_DEFS[type]
  const absMin = Math.min(Math.abs(def.minValue), Math.abs(def.maxValue))
  const absMax = Math.max(Math.abs(def.minValue), Math.abs(def.maxValue))
  const absVal = Math.round(random() * (absMax - absMin) + absMin)
  return scaleToBet(def.minValue < 0 ? -absVal : absVal, betCents)
}

/**
 * Balance a player must hold to open a crate: the worst hazard at this bet,
 * which is what a crate puts at risk. Without it a player who bet the whole
 * bankroll opened crates with nothing to lose — hazards cost whatever was
 * left (nothing) while bonuses still paid in full.
 */
export function gauntletReserveCents(betCents: number): number {
  const worst = Math.max(...Object.values(GAUNTLET_ITEM_DEFS)
    .filter(d => d.minValue < 0)
    .map(d => Math.max(Math.abs(d.minValue), Math.abs(d.maxValue))))
  return Math.abs(scaleToBet(-worst, betCents))
}

/**
 * Analytic EV of the outcome table before the edge, in cents at the
 * reference bet: Σ weight × midpoint / Σ weight. Balanced to exactly 0.
 */
export function gauntletSpawnEV(): number {
  const defs = Object.values(GAUNTLET_ITEM_DEFS)
  const totalWeight = defs.reduce((a, d) => a + d.weight, 0)
  const weighted = defs.reduce((a, d) => a + d.weight * ((d.minValue + d.maxValue) / 2), 0)
  return weighted / totalWeight
}

/** Mean bonus a crate would pay before the edge, in cents at the reference bet. */
function meanBonusPerCrate(): number {
  const defs = Object.values(GAUNTLET_ITEM_DEFS)
  const totalWeight = defs.reduce((a, d) => a + d.weight, 0)
  return defs
    .filter(d => d.minValue > 0)
    .reduce((a, d) => a + d.weight * ((d.minValue + d.maxValue) / 2), 0) / totalWeight
}

/**
 * Share of would-be bonuses that come up empty. Sized so the bonuses lost
 * equal GAUNTLET_EDGE of the amount a crate puts at risk (the reserve).
 */
export function crateEmptyProbability(): number {
  return (GAUNTLET_EDGE * gauntletReserveCents(GAUNTLET_REFERENCE_BET)) / meanBonusPerCrate()
}

/**
 * Analytic EV of opening one crate, in cents at the reference bet:
 * −GAUNTLET_EDGE × the amount at risk. Negative, whatever the player does.
 */
export function gauntletCrateEV(): number {
  return gauntletSpawnEV() - crateEmptyProbability() * meanBonusPerCrate()
}

/**
 * Open a crate: roll what it holds, at the moment of contact. Nothing about
 * the outcome exists before this call, so there is nothing to see coming
 * and nothing to steer toward.
 */
export function openCrate(betCents: number, random: RandomFn = Math.random): CrateOutcome {
  const type = pickGauntletItemType(random)
  if (GAUNTLET_ITEM_DEFS[type].minValue > 0 && random() < crateEmptyProbability()) {
    return { type: 'empty', value: 0 }
  }
  return { type, value: rollGauntletItemValue(type, random, betCents) }
}

/** How far ahead of the jet a crate appears, in ms of flight: [min, spread]. */
const CRATE_LEAD_MS = [2500, 2000] as const
/**
 * The first crate of a round appears as the round starts and reaches the jet
 * 1.2–2.0s in — still time to choose, but about three rounds in four are
 * alive to make the choice. On the normal schedule it arrived at 3.9–5.9s,
 * by which point roughly half of all rounds had already crashed.
 */
const FIRST_CRATE_LEAD_MS = [1200, 800] as const

export function makeGauntletItem(
  id: number,
  currentMs: number,
  random: RandomFn = Math.random,
  first = false
): GauntletItem {
  const [lead, spread] = first ? FIRST_CRATE_LEAD_MS : CRATE_LEAD_MS
  return {
    id,
    timeMs: currentMs + lead + random() * spread,
    yOffsetFrac: (random() - 0.5) * 2 * ITEM_Y_SPREAD_FRAC,
    collected: false,
    missed: false,
    radius: 13
  }
}

/** Spawn interval shrinks as the round progresses (more pressure later). */
export function gauntletSpawnInterval(currentMs: number): number {
  return GAUNTLET_SPAWN_BASE_MS - Math.min(currentMs / 20, 400)
}

// ── Jackpot ─────────────────────────────────────────────────────────────────

export function jackpotSpawnInterval(currentMs: number): number {
  return JACKPOT_SPAWN_BASE_MS - Math.min(currentMs / 25, 500)
}

/** How far ahead of the jet a trigger appears, in ms of flight: [min, spread]. */
const TRIGGER_LEAD_MS = [2800, 2000] as const
/**
 * The first trigger of a round, like the first crate, appears as the round
 * starts and arrives 1.2–2.0s in. On the normal schedule it arrived at
 * 5.0–7.0s, after most rounds had crashed.
 */
const FIRST_TRIGGER_LEAD_MS = [1200, 800] as const

export function makeJackpotTrigger(
  id: number,
  currentMs: number,
  random: RandomFn = Math.random,
  first = false
): JackpotTrigger {
  // Stakes grow with round progress — later spins risk (and pay) more
  const progressBonus = Math.floor(currentMs / 2000) * 50
  const stake = 200 + Math.floor(random() * 300) + progressBonus // $2.00+
  const [lead, spread] = first ? FIRST_TRIGGER_LEAD_MS : TRIGGER_LEAD_MS
  return {
    id,
    timeMs: currentMs + lead + random() * spread,
    yOffsetFrac: (random() - 0.5) * 2 * (ITEM_Y_SPREAD_FRAC - 0.04),
    stake,
    collected: false,
    missed: false,
    radius: 16
  }
}

/**
 * Roll the three reels by outcome class, per SLOT_OUTCOMES:
 * 2% triple 7s, 8% other triple, 20% double, 70% no match.
 */
export function rollReels(random: RandomFn = Math.random): [SlotSymbol, SlotSymbol, SlotSymbol] {
  const pick = (): SlotSymbol => SLOT_SYMBOLS[Math.floor(random() * SLOT_SYMBOLS.length)]!
  const pickNonSeven = (): SlotSymbol => {
    const others = SLOT_SYMBOLS.filter(s => s !== '7')
    return others[Math.floor(random() * others.length)]!
  }

  const roll = random()

  if (roll < SLOT_OUTCOMES.tripleSeven.probability) {
    return ['7', '7', '7']
  }

  if (roll < SLOT_OUTCOMES.tripleSeven.probability + SLOT_OUTCOMES.triple.probability) {
    const s = pickNonSeven()
    return [s, s, s]
  }

  const doubleCutoff = SLOT_OUTCOMES.tripleSeven.probability
    + SLOT_OUTCOMES.triple.probability
    + SLOT_OUTCOMES.double.probability
  if (roll < doubleCutoff) {
    const s = pick()
    let other = pick()
    while (other === s) other = pick()
    const arrangements: [SlotSymbol, SlotSymbol, SlotSymbol][] = [
      [s, s, other],
      [s, other, s],
      [other, s, s]
    ]
    return arrangements[Math.floor(random() * 3)]!
  }

  // No match — three distinct symbols
  const r1 = pick()
  let r2 = pick()
  while (r2 === r1) r2 = pick()
  let r3 = pick()
  while (r3 === r1 || r3 === r2) r3 = pick()
  return [r1, r2, r3]
}

/** Gross payout for a spin: 10×/5×/2× the stake, or nothing. */
export function calcSlotPayout(reels: [SlotSymbol, SlotSymbol, SlotSymbol], stake: number): number {
  if (reels[0] === reels[1] && reels[1] === reels[2]) {
    const multiple = reels[0] === '7'
      ? SLOT_OUTCOMES.tripleSeven.payoutMultiple
      : SLOT_OUTCOMES.triple.payoutMultiple
    return stake * multiple
  }
  if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
    return stake * SLOT_OUTCOMES.double.payoutMultiple
  }
  return 0
}

/** Analytic EV of a spin's gross payout. Equals the stake — net EV is zero. */
export function slotSpinEV(stake: number): number {
  return stake * (
    SLOT_OUTCOMES.tripleSeven.probability * SLOT_OUTCOMES.tripleSeven.payoutMultiple
    + SLOT_OUTCOMES.triple.probability * SLOT_OUTCOMES.triple.payoutMultiple
    + SLOT_OUTCOMES.double.probability * SLOT_OUTCOMES.double.payoutMultiple
  )
}
