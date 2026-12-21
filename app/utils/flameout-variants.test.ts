import { describe, it, expect } from 'vitest'
import {
  pickGauntletItemType,
  rollGauntletItemValue,
  scaleToBet,
  gauntletReserveCents,
  gauntletSpawnEV,
  makeGauntletItem,
  openCrate,
  gauntletCrateEV,
  crateEmptyProbability,
  rollReels,
  calcSlotPayout,
  slotSpinEV,
  makeJackpotTrigger,
  keepOnCanvas,
  ITEM_Y_SPREAD_FRAC
} from './flameout-variants'
import { GAUNTLET_ITEM_DEFS, GAUNTLET_EDGE, SLOT_OUTCOMES } from '~/types/flameout'
import type { GauntletItemType } from '~/types/flameout'
import { mulberry32 } from './flameout-rng'

describe('gauntlet economy', () => {
  it('the outcome table is balanced to exactly zero before the edge', () => {
    expect(gauntletSpawnEV()).toBe(0)
  })

  it('item weights sum to 100', () => {
    const total = Object.values(GAUNTLET_ITEM_DEFS).reduce((a, d) => a + d.weight, 0)
    expect(total).toBe(100)
  })

  it('picks item types proportionally to weight', () => {
    const random = mulberry32(42)
    const counts: Record<GauntletItemType, number> = { coin: 0, star: 0, diamond: 0, mine: 0, asteroid: 0 }
    const N = 50_000
    for (let i = 0; i < N; i++) counts[pickGauntletItemType(random)]++

    for (const [type, def] of Object.entries(GAUNTLET_ITEM_DEFS)) {
      const observed = counts[type as GauntletItemType] / N
      const expected = def.weight / 100
      expect(Math.abs(observed - expected)).toBeLessThan(0.01)
    }
  })

  it('rolls values within each item range with the correct sign', () => {
    const random = mulberry32(7)
    for (const [type, def] of Object.entries(GAUNTLET_ITEM_DEFS)) {
      for (let i = 0; i < 500; i++) {
        const v = rollGauntletItemValue(type as GauntletItemType, random)
        const lo = Math.min(def.minValue, def.maxValue)
        const hi = Math.max(def.minValue, def.maxValue)
        expect(v).toBeGreaterThanOrEqual(lo)
        expect(v).toBeLessThanOrEqual(hi)
      }
    }
  })

  it('scales values with the bet', () => {
    expect(scaleToBet(300, 1000)).toBe(300)
    expect(scaleToBet(300, 100)).toBe(30)
    expect(scaleToBet(-1300, 100)).toBe(-130)
    expect(scaleToBet(100, 1)).toBe(1) // never rounds an item away
  })

  it('the reserve covers the worst thing a crate can hold, at any bet', () => {
    expect(gauntletReserveCents(1000)).toBe(1300)
    expect(gauntletReserveCents(100)).toBe(130)
    const random = mulberry32(5)
    for (const bet of [100, 730, 5000]) {
      const reserve = gauntletReserveCents(bet)
      for (let i = 0; i < 5000; i++) {
        expect(openCrate(bet, random).value).toBeGreaterThanOrEqual(-reserve)
      }
    }
  })
})

describe('mystery crates', () => {
  it('a crate in flight carries no outcome — there is nothing to see coming', () => {
    const crate = makeGauntletItem(1, 0, mulberry32(1))
    expect(crate).not.toHaveProperty('type')
    expect(crate).not.toHaveProperty('value')
    expect(crate.opened).toBeUndefined()

    // Every crate is the same size, so size cannot give the contents away
    const random = mulberry32(2)
    const radii = new Set(Array.from({ length: 500 }, (_, i) => makeGauntletItem(i, 0, random).radius))
    expect(radii.size).toBe(1)
  })

  it('costs exactly the edge: EV = −3% of the amount at risk', () => {
    expect(GAUNTLET_EDGE).toBe(0.03)
    expect(gauntletCrateEV()).toBeCloseTo(-GAUNTLET_EDGE * gauntletReserveCents(1000), 10)
    expect(gauntletCrateEV()).toBeCloseTo(-39, 10) // 39¢ per crate at a $10 bet
    expect(crateEmptyProbability()).toBeGreaterThan(0)
    expect(crateEmptyProbability()).toBeLessThan(1)
  })

  it('opening crates converges on that negative EV at every bet size', () => {
    for (const bet of [100, 1000, 25_000]) {
      const random = mulberry32(bet + 7)
      const N = 400_000
      let sum = 0
      for (let i = 0; i < N; i++) sum += openCrate(bet, random).value
      const expected = (gauntletCrateEV() * bet) / 1000
      // within 1% of the bet of the analytic value — and clearly below zero
      expect(Math.abs(sum / N - expected)).toBeLessThan(bet * 0.01)
      expect(sum).toBeLessThan(0)
    }
  })

  it('an empty crate is a bonus the edge took — hazards are never spared', () => {
    const random = mulberry32(99)
    const N = 200_000
    let empty = 0, bonus = 0, hazard = 0
    for (let i = 0; i < N; i++) {
      const outcome = openCrate(1000, random)
      if (outcome.type === 'empty') {
        expect(outcome.value).toBe(0)
        empty++
      } else if (outcome.value > 0) {
        bonus++
      } else {
        hazard++
      }
    }
    // Table: 60% bonuses, 40% hazards
    expect(hazard / N).toBeCloseTo(0.4, 2)
    expect(empty / (empty + bonus)).toBeCloseTo(crateEmptyProbability(), 2)
  })

  it('the first crate of a round arrives early, the rest on the normal lead', () => {
    const random = mulberry32(11)
    for (let i = 0; i < 1000; i++) {
      const first = makeGauntletItem(i, 0, random, true)
      expect(first.timeMs).toBeGreaterThanOrEqual(1200)
      expect(first.timeMs).toBeLessThan(2000)
      const later = makeGauntletItem(i, 0, random)
      expect(later.timeMs).toBeGreaterThanOrEqual(2500)
      expect(later.timeMs).toBeLessThan(4500)
    }
  })

  it('spawns crates within the vertical band', () => {
    const random = mulberry32(99)
    for (let i = 0; i < 1000; i++) {
      const item = makeGauntletItem(i, 5000, random)
      expect(Math.abs(item.yOffsetFrac)).toBeLessThanOrEqual(ITEM_Y_SPREAD_FRAC)
      expect(item.timeMs).toBeGreaterThan(5000)
    }
  })
})

describe('jackpot slot machine', () => {
  it('spin EV equals the stake (net zero)', () => {
    expect(slotSpinEV(500)).toBe(500)
    expect(slotSpinEV(1000)).toBe(1000)
  })

  it('pays 10× stake for triple 7s, 5× for other triples, 2× for doubles, 0 otherwise', () => {
    expect(calcSlotPayout(['7', '7', '7'], 100)).toBe(1000)
    expect(calcSlotPayout(['star', 'star', 'star'], 100)).toBe(500)
    expect(calcSlotPayout(['bar', 'bar', 'cherry'], 100)).toBe(200)
    expect(calcSlotPayout(['bar', 'cherry', 'bar'], 100)).toBe(200)
    expect(calcSlotPayout(['cherry', 'bar', 'bar'], 100)).toBe(200)
    expect(calcSlotPayout(['7', 'cherry', 'star'], 100)).toBe(0)
  })

  it('reel outcome classes match the configured probabilities', () => {
    const random = mulberry32(2024)
    const N = 100_000
    let tripleSeven = 0
    let triple = 0
    let double = 0
    let none = 0

    for (let i = 0; i < N; i++) {
      const reels = rollReels(random)
      const isTriple = reels[0] === reels[1] && reels[1] === reels[2]
      if (isTriple && reels[0] === '7') tripleSeven++
      else if (isTriple) triple++
      else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) double++
      else none++
    }

    expect(Math.abs(tripleSeven / N - SLOT_OUTCOMES.tripleSeven.probability)).toBeLessThan(0.005)
    expect(Math.abs(triple / N - SLOT_OUTCOMES.triple.probability)).toBeLessThan(0.005)
    expect(Math.abs(double / N - SLOT_OUTCOMES.double.probability)).toBeLessThan(0.01)
    expect(Math.abs(none / N - 0.70)).toBeLessThan(0.01)
  })

  it('empirical net spin result converges to zero', () => {
    const random = mulberry32(555)
    const N = 200_000
    const stake = 300
    let net = 0
    for (let i = 0; i < N; i++) {
      net += calcSlotPayout(rollReels(random), stake) - stake
    }
    // Mean net within ±2% of the stake over 200K spins
    expect(Math.abs(net / N)).toBeLessThan(stake * 0.02)
  })

  it('trigger stakes grow with round progress', () => {
    const random = mulberry32(8)
    const early = makeJackpotTrigger(0, 0, random)
    const late = makeJackpotTrigger(1, 60_000, random)
    expect(early.stake).toBeGreaterThanOrEqual(200)
    expect(late.stake).toBeGreaterThan(early.stake)
  })

  it('the first trigger of a round arrives early, the rest on the normal lead', () => {
    const random = mulberry32(12)
    for (let i = 0; i < 1000; i++) {
      const first = makeJackpotTrigger(i, 0, random, true)
      expect(first.timeMs).toBeGreaterThanOrEqual(1200)
      expect(first.timeMs).toBeLessThan(2000)
      expect(first.stake).toBeGreaterThanOrEqual(200) // same stakes as any early trigger
      expect(first.stake).toBeLessThan(500)
      const later = makeJackpotTrigger(i, 0, random)
      expect(later.timeMs).toBeGreaterThanOrEqual(2800)
      expect(later.timeMs).toBeLessThan(4800)
    }
  })
})

describe('keepOnCanvas', () => {
  it('holds a position inside the canvas and leaves a visible one alone', () => {
    expect(keepOnCanvas(200, 400)).toBe(200)
    for (const y of [-150, 0, 400, 520]) {
      const held = keepOnCanvas(y, 400)
      // A 16px trigger must be wholly visible
      expect(held).toBeGreaterThanOrEqual(16)
      expect(held).toBeLessThanOrEqual(400 - 16)
    }
  })
})
