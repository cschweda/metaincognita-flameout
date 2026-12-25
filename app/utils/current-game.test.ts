import { describe, expect, it } from 'vitest'
import { LISTED_GAMES } from '~/types/flameout'
import { gameInfo, isGame } from './current-game'

describe('a hidden game', () => {
  it('is off the lists, but a session saved on it still has a name and pages', () => {
    expect(LISTED_GAMES.map(mode => mode.id)).toEqual(['classic', 'double', 'short', 'ladder', 'gauntlet', 'jackpot', 'pigeon'])
    expect(isGame('predictor')).toBe(true)
    expect(gameInfo('predictor').name).toBe('Predictor')
  })
})
