import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LookPicker from '~/components/flameout/LookPicker.vue'
import { LOOK_STORAGE_KEY } from '~/composables/useVisualTheme'
import { VISUAL_THEMES, targetApproach, themeById } from '.'
import { GAUNTLET_ITEM_DEFS, SLOT_SYMBOLS } from '~/types/flameout'
import type { GauntletItemType } from '~/types/flameout'
import { NEON_SKIES } from './neon-arcade'
import { textColumns, textPixels } from './pixel-text'
import { moodFor, verdict } from './scene-kit'

describe('looks', () => {
  it('have an id each, and start on the original', () => {
    const ids = VISUAL_THEMES.map(theme => theme.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids[0]).toBe('deep-space')
  })

  it('fall back to the original for a saved look that does not exist', () => {
    expect(themeById('neon-arcade').name).toBe('Neon Arcade')
    for (const bad of [null, '', 'no-such-look', 3]) expect(themeById(bad).id).toBe('deep-space')
  })
})

describe('round lettering', () => {
  const end = (won: boolean, cashedOut: boolean) => verdict({ phase: 'CRASHED', won, cashedOut })

  it('says how the round ended', () => {
    expect(end(true, true)).toBe('CASHED OUT')
    expect(end(true, false)).toBe('CALLED IT!') // Short It wins on the explosion
    expect(end(false, false)).toBe('GAME OVER')
    expect(verdict({ phase: 'RUNNING', won: false, cashedOut: false })).toBeNull()
  })

  it('never congratulates a round that made no money', () => {
    expect(end(false, true)).toBe('GAME OVER')
  })

  it('has a glyph for every letter it uses, inside the measured width', () => {
    for (const text of ['CASHED OUT', 'CALLED IT!', 'GAME OVER']) {
      const cells = textPixels(text)
      expect(cells.length).toBeGreaterThan(0)
      expect(Math.max(...cells.map(cell => cell.x))).toBeLessThan(textColumns(text))
    }
  })
})

describe('side-game pieces', () => {
  /** Every call and setting a drawing makes, in order */
  const trace = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const log: string[] = []
    const gradient = { addColorStop: (...args: unknown[]) => log.push(`stop ${args.join()}`) }
    draw(new Proxy({}, {
      get: (_, key) => (...args: unknown[]) => {
        log.push(`${String(key)} ${args.join()}`)
        return gradient
      },
      set: (_, key, value) => {
        log.push(`${String(key)} = ${typeof value === 'object' ? 'gradient' : value}`)
        return true
      }
    }) as CanvasRenderingContext2D)
    return log.join('\n')
  }

  it.each(VISUAL_THEMES.map(theme => [theme.name, theme.pieces] as const))('%s tells every item and symbol apart', (_, pieces) => {
    const types = Object.keys(GAUNTLET_ITEM_DEFS) as GauntletItemType[]
    expect(new Set(types.map(type => trace(ctx => pieces.item(ctx, type, 50, 50, 13)))).size).toBe(types.length)
    expect(new Set(SLOT_SYMBOLS.map(symbol => trace(ctx => pieces.symbol(ctx, symbol, 50, 50, 28)))).size).toBe(SLOT_SYMBOLS.length)
  })

  it.each(VISUAL_THEMES.map(theme => [theme.name, theme.pieces] as const))('%s draws every sealed crate the same', (_, pieces) => {
    const crate = () => trace(ctx => pieces.crate(ctx, 50, 50, 13))
    expect(crate()).toBe(crate())
  })
})

describe('a scene that follows the game', () => {
  const mood = (phase: string, multiplier = 1, won = false) => moodFor({ phase, multiplier, won }, NEON_SKIES)

  it('works harder as the multiplier climbs, up to a limit', () => {
    const [low, mid, high] = [1.1, 3, 10].map(m => mood('RUNNING', m))
    expect(low!.speed).toBeLessThan(mid!.speed)
    expect(mid!.speed).toBeLessThan(high!.speed)
    expect(low!.power).toBeLessThan(high!.power)
    expect(mood('RUNNING', 500)).toEqual(high)
  })

  it('loses power after a loss and has a sunrise only after a win', () => {
    expect(mood('CRASHED', 3)).toMatchObject({ speed: 0, power: 0, sun: -1 })
    expect(mood('BUSTED')).toMatchObject({ power: 0, sun: -1 })
    expect(mood('CRASHED', 3, true)).toMatchObject({ power: 1, sun: 1 })
  })

  it('measures progress to the next target line only', () => {
    expect(targetApproach(1.25, [1.5, 5])).toBeCloseTo(0.5)
    expect(targetApproach(3, [1.5, 5])).toBeCloseTo(0.5)
    expect(targetApproach(6, [1.5, 5])).toBe(0)
    expect(targetApproach(2, [])).toBe(0)
  })
})

describe('the look picker', () => {
  beforeEach(() => localStorage.clear())
  const pressed = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll('button').filter(b => b.attributes('aria-pressed') === 'true').map(b => b.text())

  it('switches, tells the page, and remembers', async () => {
    const wrapper = mount(LookPicker)
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(pressed(wrapper)).toEqual(['Neon Arcade'])
    expect(wrapper.emitted('pick')).toEqual([['neon-arcade']])
    expect(localStorage.getItem(LOOK_STORAGE_KEY)).toBe('neon-arcade')
  })

  it('opens on the saved look', async () => {
    localStorage.setItem(LOOK_STORAGE_KEY, 'neon-arcade')
    const wrapper = mount(LookPicker)
    await wrapper.vm.$nextTick()
    expect(pressed(wrapper)).toEqual(['Neon Arcade'])
  })
})
