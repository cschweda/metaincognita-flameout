import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { isSoundOn, setSoundOn } from '~/utils/casinoAudio'
import SoundSwitches from './SoundSwitches.vue'

describe('the two sound switches', () => {
  beforeEach(() => {
    setSoundOn('game', true)
    setSoundOn('floor', true)
  })

  const states = (wrapper: ReturnType<typeof mount>) =>
    ['game', 'floor'].map(id => wrapper.get(`[data-test="sound-${id}"]`).attributes('aria-checked'))

  it('are named switches, both on', () => {
    const wrapper = mount(SoundSwitches)
    expect(wrapper.findAll('[role="switch"]').map(b => b.attributes('aria-label'))).toEqual(['Game sound', 'Casino crowd'])
    expect(states(wrapper)).toEqual(['true', 'true'])
  })

  it('move separately', async () => {
    const wrapper = mount(SoundSwitches)
    await wrapper.get('[data-test="sound-floor"]').trigger('click')
    expect(states(wrapper)).toEqual(['true', 'false'])
    await wrapper.get('[data-test="sound-game"]').trigger('click')
    expect(states(wrapper)).toEqual(['false', 'false'])
    await wrapper.get('[data-test="sound-floor"]').trigger('click')
    expect([isSoundOn('game'), isSoundOn('floor')]).toEqual([false, true])
  })
})
