import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref, watch } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useFlameoutStore } from '~/stores/flameout'
import Controls from './Controls.vue'

// Nuxt's auto-imports only exist inside the Nuxt build; here they are plain
// globals the raw SFC reads at runtime (same approach as AppHubLink.test.ts).
const UIconStub = defineComponent({ setup: () => () => h('i') })

function mountControls() {
  const engine = { placeBetAndStart: vi.fn(), cashOut: vi.fn() }
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useFlameoutStore', useFlameoutStore)
  vi.stubGlobal('useFlameoutEngine', () => engine)
  const wrapper = mount(Controls, { global: { stubs: { UIcon: UIconStub } } })
  const [bet, target] = wrapper.findAll('input[type="number"]')
  return { wrapper, engine, bet: bet!, target: target! }
}

describe('FlameoutControls', () => {
  let store: ReturnType<typeof useFlameoutStore>

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    store = useFlameoutStore()
    store.initializeGame({ houseEdgePercent: 3, startingBankroll: 1000, speedFactor: 1, gameMode: 'classic' })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows a session that loads AFTER the controls were set up', async () => {
    // The game page loads the saved session in its onMounted, which runs
    // after this component's setup has already copied the defaults.
    const { wrapper, bet, target } = mountControls()
    expect((bet.element as HTMLInputElement).value).toBe('10')
    expect((target.element as HTMLInputElement).value).toBe('')

    store.pendingBet = 2500
    store.updateSettings({ autoCashoutTarget: 2 })
    await nextTick()

    expect((bet.element as HTMLInputElement).value).toBe('25')
    expect((target.element as HTMLInputElement).value).toBe('2')
    expect(wrapper.text()).toContain('Place Bet ($25.00)')
  })

  it('shows only Place Bet while waiting, and the reason when the bet is invalid', async () => {
    const { wrapper } = mountControls()
    expect(wrapper.text()).toContain('Place Bet')
    expect(wrapper.text()).not.toContain('Next round')

    store.pendingBet = 0
    await nextTick()
    expect(wrapper.text()).toContain('Minimum bet is $1.00')
    expect(wrapper.text()).not.toContain('Next round')
  })

  it('writes the bet field through to the store without fighting the typist', async () => {
    const { bet } = mountControls()
    await bet.setValue('12.5')
    expect(store.pendingBet).toBe(1250)
    expect((bet.element as HTMLInputElement).value).toBe('12.5')

    await bet.setValue('')
    expect(store.pendingBet).toBe(0)
    expect((bet.element as HTMLInputElement).value).toBe('')
  })

  it('rounds a typed auto-cashout target and shows the rounded value', async () => {
    const { target } = mountControls()
    await target.setValue('2.456')
    await target.trigger('change')
    await nextTick()
    expect(store.settings.autoCashoutTarget).toBe(2.46)
    expect((target.element as HTMLInputElement).value).toBe('2.46')

    await target.setValue('1.001') // below the 1.01 minimum → off
    await target.trigger('change')
    await nextTick()
    expect(store.settings.autoCashoutTarget).toBeNull()
    expect((target.element as HTMLInputElement).value).toBe('')
  })

  it('keeps Cash Out disabled until there is something to cash', async () => {
    const { wrapper } = mountControls()
    store.startRound(5)
    store.placeBet(1000)
    store.setPhase('RUNNING')
    await nextTick()

    const cashOut = () => wrapper.findAll('button').find(b => b.text().includes('CASH OUT'))!
    expect(cashOut().attributes('disabled')).toBeDefined()

    store.updateMultiplier(1.01, 67)
    await nextTick()
    expect(cashOut().attributes('disabled')).toBeUndefined()
  })

  it('shows what cashing out would pay, in dollars, as the multiplier climbs', async () => {
    const { wrapper } = mountControls()
    store.startRound(5)
    store.placeBet(50_000) // $500.00
    store.setPhase('RUNNING')
    store.updateMultiplier(1.47, 2500)
    await nextTick()

    const cashOut = () => wrapper.findAll('button').find(b => b.text().includes('CASH OUT'))!
    expect(cashOut().text()).toContain('$735.00')
    expect(cashOut().text()).toContain('1.47×')

    store.updateMultiplier(2, 4600)
    await nextTick()
    expect(cashOut().text()).toContain('$1000.00')
  })

  it('shows the amount paid and the profit once cashed out, and still after the crash', async () => {
    const { wrapper } = mountControls()
    store.startRound(5)
    store.placeBet(50_000)
    store.setPhase('RUNNING')
    store.cashOut(1.47)
    await nextTick()
    expect(wrapper.text()).toContain('Cashed out at 1.47×')
    expect(wrapper.text()).toContain('$735.00')
    expect(wrapper.text()).toContain('+$235.00')

    store.setPhase('CRASHED')
    await nextTick()
    expect(wrapper.text()).toContain('Won! Cashed out at 1.47×')
    expect(wrapper.text()).toContain('$735.00')
    expect(wrapper.text()).toContain('+$235.00')
  })

  it('shows the amount lost when the round crashes first', async () => {
    const { wrapper } = mountControls()
    store.startRound(1.24)
    store.placeBet(50_000)
    store.setPhase('CRASHED')
    await nextTick()
    expect(wrapper.text()).toContain('Crashed at 1.24×')
    expect(wrapper.text()).toMatch(/Lost\s*\$500\.00/)
  })

  it('shows no money line for a crash the player had no bet on', async () => {
    const { wrapper } = mountControls()
    store.startRound(1.24)
    store.setPhase('CRASHED')
    await nextTick()
    expect(wrapper.text()).toContain('Crashed at 1.24×')
    expect(wrapper.text()).not.toContain('Lost')
  })
})

describe('FlameoutControls in the other modes', () => {
  let store: ReturnType<typeof useFlameoutStore>

  function start(gameMode: 'double' | 'short', bankroll = 1000) {
    localStorage.clear()
    setActivePinia(createPinia())
    store = useFlameoutStore()
    store.initializeGame({ houseEdgePercent: 3, startingBankroll: bankroll, speedFactor: 1, gameMode })
    return mountControls()
  }

  afterEach(() => vi.unstubAllGlobals())

  it('stakes both bets on one button, then gives each its own cash-out', async () => {
    const { wrapper, engine } = start('double')
    expect(wrapper.text()).toContain('Place Both Bets ($20.00)')

    store.startRound(9)
    store.placeBet(1000)
    store.setPhase('RUNNING')
    store.updateMultiplier(1.5, 2600)
    store.cashOut(1.5)
    await nextTick()
    expect(wrapper.text()).toContain('Bet 1 out at 1.50×')
    await wrapper.findAll('button').find(b => b.text().includes('Cash out bet 2'))!.trigger('click')
    expect(engine.cashOut).toHaveBeenCalledWith('second')

    store.setPhase('CRASHED')
    await nextTick()
    expect(wrapper.text()).toMatch(/Paid \$15\.00 of\s+\$20\.00 staked, so you lost\s+\$5\.00/)
    expect(wrapper.text()).not.toContain('Won!')
  })

  it('leaves room for the second bet when betting the maximum', async () => {
    const { wrapper } = start('double', 100)
    await wrapper.findAll('button').find(b => b.text() === 'Max')!.trigger('click')
    expect(store.pendingBet).toBe(9000)
    expect(store.canPlaceBet).toBe(true)
  })

  it('offers a crash target on a short, and no cash-out', async () => {
    const { wrapper } = start('short')
    expect(wrapper.text()).toContain('pays 1.88×')
    store.startRound(9)
    store.placeBet(1000)
    store.setPhase('RUNNING')
    store.updateMultiplier(1.5, 2600)
    await nextTick()
    expect(wrapper.text()).toContain('Pays $18.83')
    expect(wrapper.text().toLowerCase()).not.toContain('cash out')
  })
})
