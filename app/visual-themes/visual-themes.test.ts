import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LookPicker from '~/components/flameout/LookPicker.vue'
import { LOOK_STORAGE_KEY } from '~/composables/useVisualTheme'
import { VISUAL_THEMES, themeById } from '.'
import { verdict } from './neon-arcade'
import { textColumns, textPixels } from './pixel-text'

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

describe('Neon Arcade lettering', () => {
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
