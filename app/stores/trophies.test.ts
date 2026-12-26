import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import TrophyToast from '~/components/TrophyToast.vue'
import { useTrophyWatch } from '~/composables/useTrophyWatch'
import { useFlameoutStore } from '~/stores/flameout'
import { useLadderStore } from '~/stores/ladder'
import { TROPHY_KEY, useTrophyStore } from '~/stores/trophies'
import { LISTED_GAMES } from '~/types/flameout'
import type { RoundRecord } from '~/types/flameout'
import { bestRung } from '~/utils/flameout-ladder'
import { CLIMBS, TROPHIES, fromRound } from '~/utils/trophies'

const round = (over: Partial<RoundRecord>): RoundRecord =>
  ({ id: 1, crashPoint: 3, bet: 100, cashoutMultiplier: null, payout: 0, profit: 0, balanceAfter: 0, timestamp: 0, ...over })
const watching = () => mount(defineComponent({ setup: () => useTrophyWatch(), template: '<i />' }))

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('what a crash round earns', () => {
  it.each([
    ['a crash', {}, null, []],
    ['a cash-out that missed little', { cashoutMultiplier: 1.6 }, null, []],
    ['a cash-out at half the height', { cashoutMultiplier: 1.5 }, null, ['regret']],
    ['auto-cashout keeping the plan', { cashoutMultiplier: 2 }, 2, ['auto']],
    ['a short, which nobody cashes out', { cashoutMultiplier: 1.5, shortTarget: 5 }, 1.5, []]
  ])('%s', (_name, over, autoCashoutTarget, extra) => {
    expect(fromRound(round(over), { autoCashoutTarget })).toEqual(['first-flight', ...extra])
  })
})

describe('trophies from play', () => {
  it('come from a settled round, but not from loading a session', async () => {
    const crash = useFlameoutStore()
    const trophies = useTrophyStore()
    crash.initializeGame({ houseEdgePercent: 3, startingBankroll: 100, speedFactor: 1, gameMode: 'short' })
    watching()
    crash.nextRoundId = 40
    await nextTick()
    expect(trophies.earned).toEqual([])
    crash.startRound(1.5)
    crash.placeBet(100)
    crash.settleRound()
    await nextTick()
    expect([trophies.games, trophies.earned]).toEqual([['short'], ['first-flight']])
  })

  it('the Ladder rewards the choice, not the luck', async () => {
    const ladder = useLadderStore()
    const trophies = useTrophyStore()
    ladder.start(3, 1000)
    watching()
    const green = () => 0
    const red = () => 0.999
    // red on the first ball: nothing was chosen wrong
    ladder.begin(red)
    await nextTick()
    expect([trophies.climbs, trophies.earned]).toEqual([1, ['first-flight']])
    ladder.begin(green)
    while (ladder.rung < bestRung(3)) ladder.climb(green)
    ladder.cash()
    await nextTick()
    expect(trophies.climbs).toBe(2)
    expect(trophies.earned).toContain('rung')
    ladder.begin(green)
    ladder.cash() // far too early
    await nextTick()
    expect(trophies.climbs).toBe(0)
  })

  it('ten good runs, every game, then the last one', () => {
    const trophies = useTrophyStore()
    for (let i = 0; i < CLIMBS; i++) trophies.climbed(true, false)
    expect(trophies.earned).toContain('climber')
    for (const { id } of LISTED_GAMES) trophies.played(id)
    expect(trophies.earned).toContain('tour')
    trophies.earn(...TROPHIES.map(t => t.id).filter(id => id !== 'legend'))
    expect(trophies.earned).toHaveLength(TROPHIES.length)
  })
})

describe('the shelf', () => {
  it('survives a reload and ignores damage', () => {
    useTrophyStore().played('pigeon', 'soaked')
    setActivePinia(createPinia())
    const again = useTrophyStore()
    again.load()
    expect([again.games, again.earned, again.waiting]).toEqual([['pigeon'], ['first-flight', 'soaked'], []])
    localStorage.setItem(TROPHY_KEY, '{"earned":["story","made-up"],"games":3,"climbs":-4}')
    again.load()
    expect([again.games, again.earned, again.climbs]).toEqual([[], ['story'], 0])
  })

  it('is not saved over by a page that earns one before anything loaded it', () => {
    useTrophyStore().played('pigeon', 'soaked')
    setActivePinia(createPinia())
    useTrophyStore().earn('story')
    setActivePinia(createPinia())
    const again = useTrophyStore()
    again.load()
    expect(again.earned).toEqual(['first-flight', 'soaked', 'story'])
    expect(again.games).toEqual(['pigeon'])
  })

  it('holds a trophy back while a round is in the air', async () => {
    vi.stubGlobal('useRoute', () => ({ path: '/game/' }))
    const crash = useFlameoutStore()
    crash.phase = 'RUNNING'
    const toast = mount(TrophyToast, { global: { stubs: { TrophyCup: true, Transition: false } } })
    useTrophyStore().earn('story')
    await nextTick()
    expect(toast.find('[data-test="trophy-toast"]').exists()).toBe(false)
    crash.phase = 'CRASHED'
    await nextTick()
    await nextTick()
    expect(toast.get('[data-test="trophy-toast"]').text()).toContain('Story Time')
    toast.unmount()
    vi.unstubAllGlobals()
  })
})
