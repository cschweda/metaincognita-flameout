import { describe, expect, it } from 'vitest'
import { CLEAR_CHANCE, FOUNTAINS, WEATHERS, clearsFountain, crossChance, isGurgling, landingPays } from './flameout-pigeon'
import { mulberry32 } from './flameout-rng'

describe('Fountain Pigeon odds', () => {
  it.each(WEATHERS)('costs about the house edge wherever you land in %s weather', (weather) => {
    for (const edge of [0.5, 1, 3, 5, 10]) {
      for (let n = 1; n <= FOUNTAINS; n++) {
        const back = crossChance(n, weather) * landingPays(n, weather, edge)
        // Payouts floor to two decimals, which can only cost the player
        expect(back).toBeLessThanOrEqual(1 - edge / 100 + 1e-9)
        expect(back).toBeGreaterThan(1 - edge / 100 - 0.01)
      }
    }
  })

  it('pays what the setup promises', () => {
    expect([1, 3, 5, 10].map(n => landingPays(n, 'breezy', 3))).toEqual([1.14, 1.57, 2.18, 4.92])
  })

  it('clears fountains as often as it says', () => {
    const random = mulberry32(7)
    const N = 200_000
    let cleared = 0
    for (let i = 0; i < N; i++) if (clearsFountain('breezy', random)) cleared++
    expect(Math.abs(cleared / N - CLEAR_CHANCE.breezy)).toBeLessThan(0.004)
  })

  it('gurgles about half the time', () => {
    let noisy = 0
    for (let ms = 0; ms < 600_000; ms += 50) if (isGurgling(ms)) noisy++
    expect(noisy / 12_000).toBeGreaterThan(0.35)
    expect(noisy / 12_000).toBeLessThan(0.65)
  })
})
