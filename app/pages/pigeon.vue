<script setup lang="ts">
import { DEFAULT_SETTINGS, formatCents } from '~/types/flameout'
import { calculatePayoutCents } from '~/utils/flameout-math'
import { CLEAR_CHANCE, FOUNTAINS, WEATHERS, crossChance, isGurgling, landingPays } from '~/utils/flameout-pigeon'
import { GEAR } from '~/fountain-pigeon/bird'
import { HOP_MS, SOAK_MS } from '~/fountain-pigeon/flight'
import type { PigeonScene } from '~/fountain-pigeon/scene'
import { PIGEON_STORAGE_KEY } from '~/stores/pigeon'

useSeoMeta({
  title: 'Fountain Pigeon | Flameout',
  description: 'Fly a small, serious pigeon past ten casino fountains and land before one goes off. Watch the gurgling, time your hop, and find out what timing is worth.'
})

const router = useRouter()
const store = usePigeonStore()
const sound = usePigeonSound()
const trophies = useTrophyStore()

/**
 * The store settles a hop the moment it is made, so a reload can't undo one.
 * The page shows this copy instead, and takes a new one only when the pigeon
 * has got there: nothing on screen gives the hop away early.
 */
const snapshot = () => JSON.parse(JSON.stringify(store.$state)) as typeof store.$state
const shown = ref(snapshot())
const hop = shallowRef<PigeonScene['hop']>(null)
const hopping = ref(false)
let settling: ReturnType<typeof setTimeout> | undefined

const flying = computed(() => shown.value.phase === 'flying')
const locked = computed(() => hopping.value || flying.value)
const lost = computed(() => !hopping.value && shown.value.phase === 'soaked')
const busted = computed(() => !locked.value && shown.value.balance < DEFAULT_SETTINGS.minBet)

// Its own clock tick for the label; the canvas reads the same function
const gurgling = ref(false)
let ticking: ReturnType<typeof setInterval> | undefined

const percent = (chance: number, digits = 0) => `${(chance * 100).toFixed(digits)}%`
const signed = (cents: number) => `${cents >= 0 ? '+' : ''}${formatCents(cents)}`
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const pays = computed(() => Array.from({ length: FOUNTAINS }, (_, i) =>
  landingPays(i + 1, store.weather, shown.value.houseEdgePercent)))
const signs = computed(() => pays.value.map(p => `${p.toFixed(2)}×`))
const cashValue = computed(() => calculatePayoutCents(shown.value.bet, pays.value[shown.value.cleared - 1] ?? 0))
const nextValue = computed(() => calculatePayoutCents(shown.value.bet, pays.value[shown.value.cleared] ?? 0))

const betInput = computed({
  get: () => store.pendingBet / 100,
  set: (dollars: number | string) => {
    store.pendingBet = Math.round(Number(dollars || 0) * 100)
  }
})

const gear = computed(() => GEAR[Math.max(0, shown.value.flights - 1) % GEAR.length]!)
const headline = computed(() => {
  const { phase, cleared } = shown.value
  if (hopping.value) return `Fountain ${hop.value!.from + 1}…`
  switch (phase) {
    case 'flying': return `Past ${plural(cleared, 'fountain')}`
    case 'soaked': return `Fountain ${cleared + 1} went off`
    case 'landed': return cleared === FOUNTAINS ? 'All ten! The pigeon gets the bread' : `Landed after ${plural(cleared, 'fountain')}`
    default: return 'Ten fountains, one pigeon'
  }
})
const resultText = computed(() => {
  const { phase, bet, lastPayout } = shown.value
  if (hopping.value) return ''
  if (phase === 'landed') return `Paid ${formatCents(lastPayout)}, ${signed(lastPayout - bet)}`
  if (phase === 'soaked') return `Lost ${formatCents(bet)}. The pigeon is fine: wet, annoyed, and ready to go again.`
  return ''
})

const rows = computed(() => [
  { name: 'Quiet', tally: shown.value.quiet },
  { name: 'Gurgling', tally: shown.value.gurgling }
])
const share = (part: number, whole: number) => whole > 0 ? percent(part / whole) : '—'

function stillMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function go() {
  if (hopping.value) return
  const starting = store.phase !== 'flying'
  const from = starting ? 0 : store.cleared
  const noisy = isGurgling(performance.now())
  if (!(starting ? store.takeOff(noisy) : store.fly(noisy))) return

  // The bet is gone at once; how the hop went has to wait
  const soaked = store.phase === 'soaked'
  if (starting) {
    const { bet, balance, flights, wagered } = snapshot()
    shown.value = { ...shown.value, bet, flights, wagered, cleared: 0, lastPayout: 0, phase: 'flying', balance: store.phase === 'landed' ? balance - store.lastPayout : balance }
  }
  hop.value = { at: performance.now(), from, soaked }
  hopping.value = true
  sound.hop(starting)
  settling = setTimeout(settle, stillMotion() ? 0 : soaked ? SOAK_MS : HOP_MS)
}

function settle() {
  hopping.value = false
  shown.value = snapshot()
  if (store.phase === 'soaked') {
    sound.soaked()
    trophies.played('pigeon', 'soaked')
    return // the pigeon still has some falling to do
  }
  hop.value = null
  if (store.phase === 'landed') {
    sound.landed(store.lastPayout, store.bet)
    trophies.played('pigeon')
  } else sound.cleared()
}

function land() {
  if (hopping.value || !store.land()) return
  shown.value = snapshot()
  sound.landed(store.lastPayout, store.bet)
  trophies.played('pigeon')
}

function setWeather(weather: typeof store.weather) {
  store.setWeather(weather)
  shown.value.weather = store.weather
}

function rebuy() {
  store.rebuy()
  hop.value = null
  shown.value = snapshot()
  sound.rebuy()
}

const sessionNotes = computed(() => {
  const { wagered, houseEdgePercent: edge } = shown.value
  return [`You bet ${formatCents(wagered)} in all. The house keeps about ${edge}% of that on average, which is ${formatCents(Math.round(wagered * edge / 100))}. The rest was luck.`]
})
function goHome() {
  if (store.goHome()) shown.value = snapshot()
}
function newSession() {
  store.start(store.houseEdgePercent, store.buyIn / 100, store.goal === null ? null : store.goal / store.buyIn)
  hop.value = null
  shown.value = snapshot()
}

const view = (): PigeonScene => ({
  now: performance.now(),
  reducedMotion: still.value,
  cleared: hop.value?.from ?? shown.value.cleared,
  hop: hop.value,
  landed: !hopping.value && shown.value.phase === 'landed',
  won: shown.value.lastPayout > shown.value.bet,
  flights: shown.value.flights,
  weather: store.weather,
  gurgling: gurgling.value,
  pays: signs.value
})
const still = ref(false)

function show() {
  clearTimeout(settling)
  hopping.value = false
  shown.value = snapshot()
  // Come back to a soaked pigeon and it is still in the lake
  hop.value = store.phase === 'soaked' ? { at: -Infinity, from: store.cleared, soaked: true } : null
}

// Another tab moved this session on; take what it saved
function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== PIGEON_STORAGE_KEY) return
  if (store.load()) show()
  else router.replace('/')
}

onMounted(() => {
  if (!store.active && !store.load()) {
    router.replace('/')
    return
  }
  show()
  window.addEventListener('storage', onStorage)
  ticking = setInterval(() => {
    gurgling.value = isGurgling(performance.now())
    still.value = stillMotion()
  }, 60)
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  clearInterval(ticking)
  clearTimeout(settling)
})
</script>

<template>
  <div class="pigeon-page flex-1 overflow-y-auto px-3 py-3 sm:px-4">
    <div
      v-if="store.active"
      class="mx-auto flex w-full max-w-[1080px] flex-col gap-3"
    >
      <header class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 class="title">
          Fountain Pigeon
        </h1>
        <FlameoutSessionMoney
          class="min-w-0 basis-full md:basis-[600px]"
          :money="shown.balance"
          :brought="shown.invested"
          :goal="shown.goal"
          :over="shown.cashedOut"
          :between="!locked"
          :played="shown.flights"
          unit="flight"
          :history="shown.history"
          :notes="sessionNotes"
          @home="goHome"
          @again="newSession"
        />
      </header>

      <div class="relative">
        <FlameoutPigeonScene
          :view="view"
          class="scene"
        />
        <!-- The panel below announces the same thing in words -->
        <p
          v-if="lost"
          class="lost"
          aria-hidden="true"
        >
          Lost {{ formatCents(shown.bet) }}
        </p>
      </div>

      <section class="panel controls">
        <div class="min-w-0">
          <div aria-live="polite">
            <h2 class="text-xl font-black text-white">
              {{ headline }}
            </h2>
            <p
              v-if="resultText"
              class="font-bold"
              :class="shown.phase === 'landed' && shown.lastPayout > shown.bet ? 'text-lime-300' : 'text-rose-200'"
            >
              {{ resultText }}
            </p>
          </div>
          <p class="mt-1 text-sm text-violet-100">
            <template v-if="hopping">
              Too late to turn back now.
            </template>
            <template v-else-if="flying">
              Next fountain: <strong class="text-white">{{ gurgling ? 'gurgling' : 'quiet' }}</strong>.
              Clears {{ percent(CLEAR_CHANCE[store.weather]) }} of the time either way.
            </template>
            <template v-else-if="shown.flights">
              Attempt {{ shown.flights }}, with {{ gear === 'umbrella' ? 'an' : gear === 'goggles' ? 'the' : 'a' }} {{ gear }}. It did not change the odds.
            </template>
            <template v-else>
              Fly past fountains for a bigger payout, and land before one goes off.
            </template>
          </p>
        </div>

        <div
          v-if="busted || shown.cashedOut"
          class="actions"
        >
          <p class="basis-full text-sm text-violet-100">
            {{ shown.cashedOut ? 'You went home. Start a new session to play again.' : 'Your balance is too low for the $1 minimum bet.' }}
          </p>
          <button
            v-if="shown.goal === null && !shown.cashedOut"
            class="key fly"
            @click="rebuy"
          >
            Re-buy
          </button>
        </div>
        <div
          v-else
          class="actions"
        >
          <button
            v-if="locked"
            class="key land"
            :aria-disabled="hopping"
            @click="land"
          >
            Land
            <span class="amount">{{ hopping ? '…' : formatCents(cashValue) }}</span>
          </button>
          <label
            v-else
            class="text-sm font-bold text-white"
          >
            Bet, dollars
            <input
              v-model.number="betInput"
              type="number"
              min="1"
              :max="Math.min(100000, shown.balance) / 100"
              step="any"
              class="mt-1 block w-28"
              @keydown.enter="go"
            >
          </label>
          <!-- One button for the whole flight, so the keyboard stays on it -->
          <button
            class="key fly"
            :disabled="!locked && !store.canBet"
            :aria-disabled="hopping"
            @click="go"
          >
            {{ locked ? 'Fly' : shown.phase === 'soaked' ? 'Try again' : shown.flights ? 'Fly again' : 'Take off' }}
            <span class="amount">{{ locked ? hopping ? '…' : `for ${formatCents(nextValue)}` : `past fountain 1` }}</span>
          </button>
          <p
            v-if="!locked && !store.canBet"
            role="status"
            class="basis-full text-sm text-amber-200"
          >
            Bet between $1.00 and {{ formatCents(Math.min(100000, shown.balance)) }}.
          </p>
        </div>
      </section>

      <div class="grid gap-3 md:grid-cols-2">
        <section
          aria-labelledby="timing"
          class="panel"
        >
          <h2
            id="timing"
            class="font-black text-white"
          >
            Can you time it?
          </h2>
          <p class="mt-1 text-sm text-violet-100">
            <strong class="text-white">No. The gurgling means nothing.</strong>
            Each result is drawn at random when you press the button, and waiting changes nothing.
            Here is how your hops went, by what the fountain was doing:
          </p>
          <table class="mt-2 w-full text-sm">
            <thead>
              <tr>
                <th scope="col">
                  Fountain
                </th>
                <th scope="col">
                  Hops
                </th>
                <th scope="col">
                  Got past
                </th>
                <th scope="col">
                  Pure chance
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="{ name, tally } in rows"
                :key="name"
              >
                <th scope="row">
                  {{ name }}
                </th>
                <td>{{ tally.hops }}</td>
                <td class="real">
                  {{ share(tally.cleared, tally.hops) }}
                </td>
                <td>{{ share(tally.expected, tally.hops) }}</td>
              </tr>
            </tbody>
          </table>
          <p class="mt-2 text-xs text-violet-200">
            Over a few hops the two will differ by luck. Keep going and both close in on pure chance.
          </p>
        </section>

        <section
          aria-labelledby="odds"
          class="panel"
        >
          <h2
            id="odds"
            class="font-black text-white"
          >
            Weather and odds
          </h2>
          <div
            class="mt-2 flex flex-wrap gap-2"
            role="group"
            aria-label="Weather"
          >
            <button
              v-for="weather in WEATHERS"
              :key="weather"
              class="weather"
              :aria-pressed="store.weather === weather"
              :disabled="locked"
              @click="setWeather(weather)"
            >
              {{ weather }} <span class="font-mono">{{ percent(CLEAR_CHANCE[weather]) }}</span>
            </button>
          </div>
          <p class="mt-2 text-sm text-violet-100">
            That is your chance at each fountain. All ten in a row:
            <strong class="text-white">{{ percent(crossChance(FOUNTAINS, store.weather), 1) }}</strong>,
            paying <strong class="font-mono text-white">{{ signs[FOUNTAINS - 1] }}</strong>.
            Wherever you land, and in any weather, the house keeps about {{ shown.houseEdgePercent }}% on average.
          </p>
          <dl class="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm text-violet-100">
            <dt>Flights</dt>
            <dd>{{ shown.flights }}</dd>
            <dt>Total bet</dt>
            <dd>{{ formatCents(shown.wagered) }}</dd>
            <dt>Paid back</dt>
            <dd>{{ formatCents(shown.returned) }}</dd>
          </dl>
        </section>
      </div>
      <p class="text-xs text-violet-100">
        No pigeons are harmed. This one gets wet, gets cross, and gets back up there.
      </p>
    </div>
  </div>
</template>

<style scoped>
.pigeon-page {
  background:
    radial-gradient(circle at 12px 12px, #ffe83f2b 3px, transparent 3.5px) 0 0 / 48px 48px,
    radial-gradient(circle at 36px 36px, #35f0ff2b 3px, transparent 3.5px) 0 0 / 48px 48px,
    linear-gradient(160deg, #7a1fd0, #c0187a 55%, #a82a10);
}
.title { color: #ffe83f; font-size: 1.9rem; font-weight: 900; letter-spacing: -0.02em; text-shadow: 2px 2px 0 #c2185b, 4px 4px 0 #2a1050; }
.scene {
  display: block;
  width: 100%;
  height: clamp(250px, 47vh, 460px);
  border-radius: 12px;
  box-shadow: 0 0 0 3px #ffe83f, 0 0 0 7px #ff2f9a, 0 0 0 10px #35f0ff, 0 0 34px 10px #ff3fc866;
  margin-block: 8px;
}
/* Over the sky, clear of the pigeon and its sign */
.lost {
  position: absolute;
  top: 7%;
  left: 50%;
  translate: -50% 0;
  padding: 0.1em 0.45em;
  border: 4px solid #fff;
  border-radius: 14px;
  background: #c4123f;
  box-shadow: 0 6px 0 #14043a;
  color: #fff;
  font-size: clamp(1.9rem, 7vw, 4.25rem);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  letter-spacing: -0.02em;
  white-space: nowrap;
  pointer-events: none;
}
/* Where there is room, off to the side of the falling pigeon */
@media (min-width: 768px) {
  .lost { left: 60%; }
}
@media (prefers-reduced-motion: no-preference) {
  .lost { animation: slam 260ms cubic-bezier(0.2, 1.4, 0.4, 1); }
}
@keyframes slam { from { opacity: 0; transform: scale(1.7); } }
.panel { padding: 0.8rem 1rem; border: 2px solid #ff7ad0; border-radius: 12px; background: #2a0a5cf2; }
.controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 1.5rem; }
.controls > :first-child { flex: 1 1 300px; }
.actions { display: flex; flex: 1 1 340px; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem; }
.key {
  flex: 1;
  padding: 0.55rem 1rem;
  border-radius: 10px;
  color: #2a1050;
  font-size: 1.25rem;
  font-weight: 900;
  line-height: 1.2;
  cursor: pointer;
  box-shadow: 0 5px 0 #14043a;
  transition: transform 80ms, box-shadow 80ms;
}
.key:hover { filter: brightness(1.08); }
.key:active { transform: translateY(4px); box-shadow: 0 1px 0 #14043a; }
.key:disabled { opacity: 0.45; cursor: not-allowed; }
.key[aria-disabled='true'] { opacity: 0.6; cursor: default; }
.key.fly { background: linear-gradient(#8affd8, #19e0a0); }
.key.land { background: linear-gradient(#fff3a0, #ffc81f); }
.amount { display: block; font-size: 0.95rem; font-weight: 700; }
input[type='number'] { padding: 0.55rem 0.6rem; border: 2px solid #ff7ad0; border-radius: 8px; background: #14043a; color: #fff; }
.weather { padding: 0.35rem 0.7rem; border: 2px solid #b06bff; border-radius: 8px; background: #41209a; color: #fff; font-size: 0.875rem; font-weight: 800; text-transform: capitalize; cursor: pointer; }
.weather[aria-pressed='true'] { border-color: #fff; background: #ffe83f; color: #2a1050; }
.weather:disabled { opacity: 0.55; cursor: not-allowed; }
th, td { padding: 0.15rem 0; text-align: right; }
th:first-child { text-align: left; }
thead th { color: #e6d0ff; font-weight: 400; }
tbody th { color: #fff; font-weight: 700; }
td, dd { color: #fff; font-family: ui-monospace, monospace; text-align: right; }
.real { color: #ffe83f; font-weight: 900; }
.key:focus-visible, .weather:focus-visible, input:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
</style>
