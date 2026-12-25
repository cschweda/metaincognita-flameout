import { describe, expect, it } from 'vitest'
import { HOP_MS, SOAK_MS, SURFACE_MS, flightPose } from './flight'

describe('the pigeon in flight', () => {
  it('never shows how a hop will end before it is over the fountain', () => {
    for (let ms = 0; ms < HOP_MS / 2; ms += 10) expect(flightPose(ms, 2, true)).toEqual(flightPose(ms, 2, false))
  })

  it('reaches the next perch, or worries, tumbles and comes back up', () => {
    expect(flightPose(HOP_MS, 2, false)).toMatchObject({ x: 3, y: 0, part: 'perched' })
    expect(flightPose(SOAK_MS - 1, 2, true)).toMatchObject({ mood: 'worried', part: 'hanging' })
    expect(flightPose(SOAK_MS + 1, 2, true).part).toBe('tumbling')
    expect(flightPose(SURFACE_MS + 9999, 2, true)).toMatchObject({ mood: 'soggy', part: 'floating', t: 1 })
  })
})
