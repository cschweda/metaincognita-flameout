import { describe, it, expect } from 'vitest'
import { resolveRound, crashElapsedMs } from './flameout-round'
import { timeToMultiplier, generateCrashPoint, calculatePayoutCents, MIN_CASHOUT } from './flameout-math'
import { mulberry32 } from './flameout-rng'

const at = (multiplier: number) => Math.ceil(timeToMultiplier(multiplier, 1))

function snapshot(overrides: Partial<Parameters<typeof resolveRound>[0]>) {
  return { crashPoint: 2, elapsedMs: 0, speedFactor: 1, autoCashoutTarget: null, betLive: true, ...overrides }
}

describe('resolveRound', () => {
  it('is flying below the crash point', () => {
    const outcome = resolveRound(snapshot({ crashPoint: 3, elapsedMs: at(1.5) }))
    expect(outcome.kind).toBe('flying')
    expect(outcome.multiplier).toBe(1.5)
  })

  it('keeps the bet alive while the display reads the crash point itself', () => {
    // The tie: a cashout at 2.00× on a 2.00× round wins, manual or auto
    expect(resolveRound(snapshot({ crashPoint: 2, elapsedMs: at(2) }))).toMatchObject({ kind: 'flying', multiplier: 2 })
  })

  it('crashes once the multiplier moves past the crash point', () => {
    const outcome = resolveRound(snapshot({ crashPoint: 2, elapsedMs: at(2.01) }))
    expect(outcome).toMatchObject({ kind: 'crash', multiplier: 2 })
    expect(outcome.elapsedMs).toBe(crashElapsedMs(2, 1))
  })

  it('auto-cashout wins at exactly the target, even when the clock is past the crash', () => {
    const outcome = resolveRound(snapshot({ crashPoint: 3, elapsedMs: at(50), autoCashoutTarget: 2 }))
    expect(outcome).toMatchObject({ kind: 'cashout', multiplier: 2 })
  })

  it('auto-cashout wins an exact tie and loses above the crash point', () => {
    expect(resolveRound(snapshot({ crashPoint: 3, elapsedMs: at(50), autoCashoutTarget: 3 })).kind).toBe('cashout')
    expect(resolveRound(snapshot({ crashPoint: 3, elapsedMs: at(50), autoCashoutTarget: 3.01 })).kind).toBe('crash')
  })

  it('ignores the auto-cashout target when no bet is live', () => {
    const outcome = resolveRound(snapshot({ crashPoint: 3, elapsedMs: at(2.5), autoCashoutTarget: 2, betLive: false }))
    expect(outcome.kind).toBe('flying')
  })

  it('an instant round is never cashable: it crashes before MIN_CASHOUT shows', () => {
    // Sweep every millisecond until well past the crash
    for (let ms = 0; ms <= at(1.05); ms++) {
      const outcome = resolveRound(snapshot({ crashPoint: 1, elapsedMs: ms }))
      if (outcome.kind === 'flying') expect(outcome.multiplier).toBeLessThan(MIN_CASHOUT)
    }
    expect(resolveRound(snapshot({ crashPoint: 1, elapsedMs: at(1.01) })).kind).toBe('crash')
  })

  it('a manual player who cashes at the first sight of m gets the advertised RTP', () => {
    // Same convergence the auto-cashout path has: P(win at m) = rtp/m
    const random = mulberry32(20261218)
    const rounds = 400_000
    for (const target of [1.1, 2, 5]) {
      let returned = 0
      for (let i = 0; i < rounds; i++) {
        const { crashPoint } = generateCrashPoint(3, random)
        const outcome = resolveRound(snapshot({ crashPoint, elapsedMs: at(target) }))
        if (outcome.kind === 'flying') returned += calculatePayoutCents(1000, outcome.multiplier)
      }
      expect(returned / (rounds * 1000)).toBeCloseTo(0.97, 2)
    }
  })
})
