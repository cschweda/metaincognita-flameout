import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useFlameoutStore } from '~/stores/flameout'
import { useLadderStore } from '~/stores/ladder'
import type { GameMode } from '~/types/flameout'
import { TOP_RUNG } from '~/utils/flameout-ladder'
import { useFlameoutSound, useLadderSound, usePigeonSound } from './useFlameoutSound'

const kit = vi.hoisted(() => ({
  heard: [] as string[],
  loops: [] as { kind: string, level: number, stopped: boolean }[]
}))
vi.mock('~/utils/casinoAudio', () => ({
  play: (cue: string) => kit.heard.push(cue),
  onSoundChange: () => () => {},
  startLoop: (kind: string) => {
    const loop = { kind, level: 1, stopped: false }
    kit.loops.push(loop)
    return {
      set: (level: number) => { loop.level = level },
      stop: () => { loop.stopped = true }
    }
  }
}))

/** The cues since the last time it was asked. */
const heard = () => kit.heard.splice(0)
const running = () => kit.loops.filter(l => !l.stopped).map(l => l.kind)

function listenIn<T>(useSound: () => T) {
  let sound!: T
  const wrapper = mount(defineComponent({
    setup() {
      sound = useSound()
      return () => null
    }
  }))
  return { sound, wrapper }
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  kit.heard.length = 0
  kit.loops.length = 0
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

describe('the crash game', () => {
  async function fly(gameMode: GameMode = 'classic', crashPoint = 5, settings = {}) {
    const store = useFlameoutStore()
    store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode })
    store.updateSettings(settings)
    const listening = listenIn(useFlameoutSound)
    store.startRound(crashPoint)
    store.placeBet(1000)
    store.setPhase('RUNNING')
    await nextTick()
    return { store, ...listening }
  }

  it('puts the chips down, takes off, and climbs with the multiplier', async () => {
    const { store } = await fly()
    expect(heard()).toEqual(['chip', 'launch'])
    expect(running()).toEqual(['engine'])
    expect(kit.loops[0]!.level).toBe(0)
    store.updateMultiplier(2, 1000)
    await nextTick()
    expect(kit.loops[0]!.level).toBeCloseTo(0.231, 3)
    store.updateMultiplier(500, 9000)
    await nextTick()
    expect(kit.loops[0]!.level).toBe(1)
  })

  it('crashes, then loses', async () => {
    const { store } = await fly()
    heard()
    store.setPhase('CRASHED')
    await nextTick()
    expect(heard()).toEqual(['crash'])
    expect(running()).toEqual([])
    vi.runAllTimers()
    expect(heard()).toEqual(['lose'])
  })

  it.each([[2, 'win'], [12, 'bigWin']])('cashes out at %d× with coins and %s', async (multiplier, result) => {
    const { store } = await fly('classic', 50)
    heard()
    store.cashOut(multiplier as number)
    store.setPhase('CRASHED')
    await nextTick()
    expect(heard()).toEqual(['coins', result])
  })

  it('counts both of Two Bets: a paid bet that does not cover the other is a loss', async () => {
    const { store } = await fly('double')
    heard()
    store.cashOut(1.5, 'first')
    await nextTick()
    expect(heard()).toEqual(['coins'])
    expect(running()).toEqual(['engine'])
    store.setPhase('CRASHED')
    await nextTick()
    vi.runAllTimers()
    expect(heard()).toEqual(['crash', 'lose'])
  })

  it('gives the money back with a push', async () => {
    const { store } = await fly('double')
    heard()
    store.cashOut(2, 'first')
    store.setPhase('CRASHED')
    await nextTick()
    vi.runAllTimers()
    expect(heard()).toEqual(['crash', 'push'])
  })

  it('wins a Short It bet on the crash', async () => {
    const { store } = await fly('short', 1.2, { shortTarget: 2 })
    heard()
    store.payShort()
    store.setPhase('CRASHED')
    await nextTick()
    vi.runAllTimers()
    expect(heard()).toEqual(['crash', 'coins', 'win'])
  })

  it('makes one sound a result on auto-bet', async () => {
    const { store } = await fly('classic', 5, { autoBet: true })
    expect(heard()).toEqual(['launch'])
    store.setPhase('CRASHED')
    await nextTick()
    vi.runAllTimers()
    expect(heard()).toEqual(['crash'])
  })

  it('turns the reels instead of the engine, and stops them with the third', async () => {
    const { store, sound } = await fly('jackpot')
    heard()
    store.startJackpotSpin(100, 200)
    await nextTick()
    expect(running()).toEqual(['reel'])
    sound.reelStop(1)
    sound.reelStop(2)
    expect(running()).toEqual(['reel'])
    sound.reelStop(3)
    expect(running()).toEqual([])
    expect(heard()).toEqual(['click', 'click', 'click'])
    sound.spinResult(200, 100)
    expect(heard()).toEqual(['coins', 'win'])
    sound.spinResult(0, 100)
    expect(heard()).toEqual(['lose'])
    store.endJackpotSpin()
    await nextTick()
    expect(running()).toEqual(['engine'])
  })

  it('goes quiet when the visitor leaves', async () => {
    const { store, wrapper } = await fly()
    store.setPhase('CRASHED')
    await nextTick()
    heard()
    wrapper.unmount()
    vi.runAllTimers()
    expect(heard()).toEqual([])
    expect(running()).toEqual([])
  })

  it('stops the engine in mid-flight too, when the page or the tab gives up the round', async () => {
    const { store, wrapper } = await fly()
    store.heldByOtherTab = true
    await nextTick()
    expect(running()).toEqual([])
    store.heldByOtherTab = false
    await nextTick()
    expect(running()).toEqual(['engine'])
    wrapper.unmount()
    expect(running()).toEqual([])
  })
})

describe('the Ladder', () => {
  const green = () => 0
  const red = () => 0.999

  function climbing() {
    const store = useLadderStore()
    store.start(3, 1000)
    listenIn(useLadderSound)
    store.begin(green)
    return store
  }

  it('drops a ball for every climb', () => {
    const store = climbing()
    expect(store.rung).toBe(1)
    expect(heard()).toEqual(['chip', 'drop'])
    store.climb(green)
    expect(heard()).toEqual(['drop'])
  })

  it('loses on a red ball, once it has been seen', () => {
    const store = climbing()
    heard()
    store.climb(red)
    expect(heard()).toEqual(['drop'])
    vi.runAllTimers()
    expect(heard()).toEqual(['lose'])
  })

  it('pays coins on a cash-out', () => {
    const store = climbing()
    heard()
    store.cash()
    expect(heard()).toEqual(['coins', 'win'])
  })

  it('makes a noise about the top', () => {
    const store = climbing()
    while (store.phase === 'climbing') store.climb(green)
    expect(store.rung).toBe(TOP_RUNG)
    expect(heard()).toContain('bigWin')
  })
})

describe('Fountain Pigeon', () => {
  it('loses once the pigeon is back up, unless it is already off again', () => {
    const { sound } = listenIn(usePigeonSound)
    sound.hop(true)
    expect(heard()).toEqual(['chip', 'flap'])
    sound.soaked()
    expect(heard()).toEqual(['soak'])
    vi.runAllTimers()
    expect(heard()).toEqual(['lose'])
    sound.soaked()
    sound.hop(true)
    vi.runAllTimers()
    expect(heard()).toEqual(['soak', 'chip', 'flap'])
  })

  it('does not cheer a landing that lost money', () => {
    const { sound } = listenIn(usePigeonSound)
    sound.landed(980, 1000)
    expect(heard()).toEqual(['coins', 'lose'])
    sound.landed(1140, 1000)
    expect(heard()).toEqual(['coins', 'win'])
  })
})
