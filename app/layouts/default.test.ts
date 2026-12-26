import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import DefaultLayout from './default.vue'
import { GAME_MODES } from '~/types/flameout'
import type { GameChoice } from '~/types/flameout'
import { OWN_PATHS, currentGame, isOwnGame } from '~/utils/current-game'

function linksWhilePlaying(game: GameChoice) {
  currentGame.value = 'classic'
  for (const [name, value] of Object.entries({ computed, ref, watch, onMounted, onUnmounted })) vi.stubGlobal(name, value)
  vi.stubGlobal('useRoute', () => ({ path: isOwnGame(game) ? `${OWN_PATHS[game]}/` : '/game/' }))
  vi.stubGlobal('useRouter', () => ({ back: vi.fn(), push: vi.fn() }))
  vi.stubGlobal('useFlameoutEngine', () => ({ cleanup: vi.fn() }))
  vi.stubGlobal('useFlameoutStore', () => ({ isPlaying: true, settings: { gameMode: isOwnGame(game) ? 'classic' : game }, saveToLocalStorage: vi.fn(), setPhase: vi.fn() }))
  return mount(DefaultLayout, {
    global: { stubs: { AppHubLink: true, SoundSwitches: true, TrophyToast: true, UIcon: true, UButton: true, UModal: true, NuxtLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' } } }
  })
}

describe('the page links', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each(GAME_MODES.map(mode => mode.id))('are all there in %s, and open on it', async (game) => {
    const wrapper = linksWhilePlaying(game)
    await wrapper.vm.$nextTick()
    const links = Object.fromEntries(wrapper.findAll('nav[aria-label="Pages"] a[data-to]').map(a => [a.text(), JSON.parse(a.attributes('data-to')!)]))
    expect(Object.keys(links)).toEqual(['Play', 'Stats', 'Lab', 'History', 'Story', 'Learn', 'Trophies'])
    for (const page of ['Stats', 'Lab', 'History', 'Story']) expect(links[page].query).toEqual({ game })
    expect(links.Play).toBe(isOwnGame(game) ? OWN_PATHS[game] : '/game')
    wrapper.unmount()
  })
})
