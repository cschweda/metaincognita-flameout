import { describe, it, expect, afterEach, vi } from 'vitest'
import { track, roundsBand } from './analytics'

describe('analytics', () => {
  afterEach(() => {
    delete window.plausible
  })

  it('sends the event with every prop as a string', () => {
    window.plausible = vi.fn()
    track('Game Started', { mode: 'classic', edge: '3%', rounds: 10 })
    expect(window.plausible).toHaveBeenCalledWith('Game Started', {
      props: { mode: 'classic', edge: '3%', rounds: '10' }
    })
  })

  it('sends an event without props as a bare name', () => {
    window.plausible = vi.fn()
    track('Rebuy')
    expect(window.plausible).toHaveBeenCalledWith('Rebuy', undefined)
  })

  it('does nothing when the script is blocked or missing', () => {
    expect(() => track('Rebuy')).not.toThrow()
  })

  it('never lets a failing script throw into the game', () => {
    window.plausible = () => {
      throw new Error('blocked')
    }
    expect(() => track('Rebuy')).not.toThrow()
  })

  it('bands round counts', () => {
    expect([1, 9, 10, 49, 50, 99, 100, 499, 500, 5000].map(roundsBand)).toEqual([
      '1-9', '1-9', '10-49', '10-49', '50-99', '50-99', '100-499', '100-499', '500+', '500+'
    ])
  })
})
