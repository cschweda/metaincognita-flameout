<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import type { GameChoice } from '~/types/flameout'
import { STRATEGY_OPTIONS } from '~/composables/useFlameoutStrategy'
import { LAB_GAMES, binBalances, createLab } from '~/utils/game-lab'
import type { Plan, PlanField, PlanResult } from '~/utils/game-lab'
import { clampNumber, countRounds, formatShare } from '~/utils/flameout-math'
import { percent, signedCents } from '~/utils/game-math'
import { track } from '~/utils/analytics'

const props = defineProps<{ game: GameChoice, sessionEdge: number }>()

const trophies = useTrophyStore()

const SESSIONS = 1000
/** How long to simulate before letting the page paint and take input. */
const SLICE_MS = 30
/** Checked against the dark card for color-blind readers. */
const COLORS = ['#d97706', '#3b82f6'] as const
const NAMES = ['Plan A', 'Plan B'] as const
const BINS = 24

const lab = LAB_GAMES[props.game]
const fields: PlanField[] = [...lab.fields, { key: 'system', label: 'Size of bets', options: STRATEGY_OPTIONS.map(o => [o.value, o.label] as const) }]
const plans = ref<Plan[]>(lab.plans.map(plan => ({ ...plan, system: 'flat' })))
const bet = ref(10)
const bankroll = ref(1000)
const rounds = ref(200)
const edge = ref(props.sessionEdge)
const seed = ref(1337)
// The saved session is read after this is set up
watch(() => props.sessionEdge, (value) => {
  edge.value = value
})

const results = shallowRef<PlanResult[] | null>(null)
const sessions = ref(0)
const running = ref(false)
// What the results came from. The form can change under them.
const ran = ref({ bankroll: 0, rounds: 0, edge: 3, plans: [] as Plan[] })
let runId = 0

const describe = (plan: Plan) => fields.map((field) => {
  const value = plan[field.key]
  const text = field.options ? field.options.find(([id]) => id === value)?.[1] : `${value}×`
  return field.key === 'system' ? `${text} bets` : `${field.label} ${text}`
}).join(', ')

function stop() {
  runId++
  running.value = false
}
onBeforeUnmount(stop)

async function run() {
  bet.value = clampNumber(bet.value, 1, 1000, 10)
  bankroll.value = clampNumber(bankroll.value, 30, 1_000_000, 1000)
  edge.value = clampNumber(edge.value, 0.5, 10, 3)
  seed.value = Math.round(clampNumber(seed.value, 0, 1e9, 1337))
  for (const plan of plans.value) {
    for (const { key, min, max } of lab.fields) {
      if (max) plan[key] = Math.round(clampNumber(plan[key], min!, max, 2) * 100) / 100
    }
  }
  ran.value = { bankroll: Math.round(bankroll.value * 100), rounds: rounds.value, edge: edge.value, plans: plans.value.map(plan => ({ ...plan })) }
  const sim = createLab({
    game: props.game, plans: ran.value.plans, bet: Math.round(bet.value * 100), bankroll: ran.value.bankroll, rounds: rounds.value, edge: edge.value, seed: seed.value
  })
  track('Strategy Lab Run', { strategy: props.game, rounds: rounds.value })
  const id = ++runId
  running.value = true
  let shownAt = 0
  while (sim.sessions() < SESSIONS) {
    const until = performance.now() + SLICE_MS
    do sim.playSession()
    while (sim.sessions() < SESSIONS && performance.now() < until)
    sessions.value = sim.sessions()
    // Sorting every balance is slower than playing, so not on every slice
    if (sim.sessions() === SESSIONS || performance.now() - shownAt > 400) {
      results.value = sim.results()
      shownAt = performance.now()
    }
    await new Promise(resolve => setTimeout(resolve))
    if (id !== runId) return
  }
  running.value = false
  trophies.earn('lab')
}

const share = (count: number) => formatShare(count, sessions.value)
const dollars = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`

const rows = computed(() => {
  const all = results.value
  if (!all) return []
  const row = (label: string, show: (r: PlanResult) => string) => ({ label, cells: all.map(show) })
  return [
    row('Average result', r => signedCents(Math.round(r.average))),
    row('What the odds predict', r => signedCents(Math.round(r.expected))),
    row('Typical (median) finish', r => formatCents(r.finals[r.finals.length >> 1]!)),
    row('Unluckiest 1 in 10 finish under', r => formatCents(r.bands.at(-1)![0])),
    row('Luckiest 1 in 10 finish over', r => formatCents(r.bands.at(-1)![2])),
    row('Bet per session', r => formatCents(Math.round(r.wagered))),
    row('Lost per $100 bet, by the odds', r => r.wagered ? `$${(-r.expected / r.wagered * 100).toFixed(2)}` : '—')
  ]
})

const verdict = computed(() => {
  if (!results.value || running.value) return ''
  const close = results.value.every(r => Math.abs(r.average - r.expected) <= 2.5 * r.error + 1)
  const [a, b] = results.value.map(r => -r.expected / Math.max(1, r.wagered) * 100) as [number, number]
  const price = Math.abs(a - b) < 0.15
    ? `Both plans cost about the same for every $100 bet: $${((a + b) / 2).toFixed(2)}. They differ in how much gets bet, and in how bumpy the ride is.`
    : `Plan ${a < b ? 'A' : 'B'} is the cheaper one: $${Math.min(a, b).toFixed(2)} for every $100 bet, against $${Math.max(a, b).toFixed(2)}.`
  return `${price} ${close
    ? 'The averages landed where the odds said they would, give or take luck.'
    : 'An average landed further from the odds than usual. That is luck too: try another seed.'}`
})

// ── Charts ──────────────────────────────────────────────────────────────────
// One scale for both plans, so they can be compared by eye

const W = 300
const H = 130
const top = computed(() => Math.max(ran.value.bankroll * 1.25, ...(results.value ?? []).flatMap(r => r.bands.map(b => b[2]))) || 1)
const x = (i: number, count: number) => i / Math.max(1, count - 1) * W
const y = (cents: number) => H - Math.min(1, cents / top.value) * H
const points = (values: number[]) => values.map((v, i) => `${x(i, values.length).toFixed(1)},${y(v).toFixed(1)}`)

const charts = computed(() => (results.value ?? []).map((r) => {
  const [low, middle, high] = [0, 1, 2].map(i => r.bands.map(band => band[i]!)) as [number[], number[], number[]]
  const bins = binBalances(r.finals, top.value, BINS)
  return { band: [...points(high), ...points(low).reverse()].join(' '), middle: points(middle).join(' '), bands: r.bands, bins }
}))
const tallest = computed(() => Math.max(1, ...charts.value.flatMap(chart => chart.bins)))

/** Which checkpoint the pointer is on, shared by both charts */
const mark = ref<number | null>(null)
function follow(event: PointerEvent, count: number) {
  const box = (event.currentTarget as Element).getBoundingClientRect()
  mark.value = Math.round(clampNumber((event.clientX - box.left) / box.width, 0, 1, 0) * (count - 1))
}
const bandText = (bands: PlanResult['bands']) => {
  const i = mark.value ?? bands.length - 1
  const [low, middle, high] = bands[i]!
  return `After ${countRounds(Math.round(i / (bands.length - 1) * ran.value.rounds))}: middle ${dollars(middle)}, 8 in 10 between ${dollars(low)} and ${dollars(high)}`
}
const bin = ref<number | null>(null)
const binText = (bins: number[]) => {
  if (bin.value === null) return 'Point at a bar to read it'
  const from = bin.value / BINS * top.value
  return `${dollars(from)} ${bin.value === BINS - 1 ? 'or more' : `to ${dollars(from + top.value / BINS)}`}: ${bins[bin.value]} sessions`
}
</script>

<template>
  <div class="space-y-6">
    <form
      class="space-y-4 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5"
      @submit.prevent="running ? stop() : run()"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <fieldset
          v-for="(plan, p) in plans"
          :key="p"
          class="rounded-lg border-2 px-4 pb-4 pt-1"
          :style="{ borderColor: COLORS[p] }"
        >
          <legend class="px-1 font-bold text-white">
            {{ NAMES[p] }}
          </legend>
          <div class="flex flex-wrap gap-x-4 gap-y-3">
            <label
              v-for="field in fields"
              :key="field.key"
              class="text-xs text-neutral-300"
            >
              {{ field.label }}
              <select
                v-if="field.options"
                v-model="plan[field.key]"
                class="box mt-1 block"
              >
                <option
                  v-for="[value, label] in field.options"
                  :key="value"
                  :value="value"
                >
                  {{ label }}
                </option>
              </select>
              <span
                v-else
                class="mt-1 block"
              ><input
                v-model.number="plan[field.key]"
                type="number"
                step="any"
                :min="field.min"
                :max="field.max"
                class="box w-20"
              > ×</span>
            </label>
          </div>
        </fieldset>
      </div>
      <div class="flex flex-wrap items-end gap-x-4 gap-y-3 text-xs text-neutral-300">
        <label>Bet, dollars
          <input
            v-model.number="bet"
            type="number"
            min="1"
            max="1000"
            step="any"
            class="box mt-1 block w-20"
          >
        </label>
        <label>Bankroll, dollars
          <input
            v-model.number="bankroll"
            type="number"
            min="30"
            max="1000000"
            step="any"
            class="box mt-1 block w-24"
          >
        </label>
        <label>Rounds per session
          <select
            v-model="rounds"
            class="box mt-1 block"
          >
            <option
              v-for="count in [50, 200, 1000, 5000]"
              :key="count"
              :value="count"
            >
              {{ count.toLocaleString('en-US') }}
            </option>
          </select>
        </label>
        <label>House edge, %
          <input
            v-model.number="edge"
            type="number"
            min="0.5"
            max="10"
            step="any"
            class="box mt-1 block w-20"
          >
        </label>
        <label>Seed
          <input
            v-model.number="seed"
            type="number"
            min="0"
            max="1000000000"
            class="box mt-1 block w-28"
          >
        </label>
        <button
          type="button"
          class="box cursor-pointer hover:border-amber-500"
          @click="seed = Math.floor(Math.random() * 1e9)"
        >
          New seed
        </button>
        <button
          type="submit"
          class="cursor-pointer rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-black hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {{ running ? 'Stop' : 'Run 1,000 sessions' }}
        </button>
      </div>
      <p class="text-xs text-neutral-400">
        Bets follow the table limits, $1 to $1,000. A player with less than $1 left is bust.
        The same seed always gives the same luck.
      </p>
    </form>

    <section
      v-if="results"
      aria-label="Results"
      class="space-y-6"
    >
      <p
        role="status"
        class="text-neutral-200"
      >
        {{ running ? `Playing… ${sessions.toLocaleString('en-US')} of 1,000 sessions` : verdict }}
      </p>

      <div class="space-y-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
        <h2 class="font-semibold text-neutral-200">
          How the sessions ended
        </h2>
        <div
          v-for="(r, p) in results"
          :key="p"
        >
          <p class="flex items-center gap-2 text-sm text-neutral-200">
            <i
              class="swatch"
              :style="{ background: COLORS[p] }"
            /><strong class="whitespace-nowrap">{{ NAMES[p] }}</strong>
            <span class="text-xs text-neutral-400">{{ describe(ran.plans[p]!) }}</span>
          </p>
          <div
            class="mt-1 flex h-4 gap-0.5 overflow-hidden rounded"
            aria-hidden="true"
          >
            <i
              class="bg-red-500"
              :style="{ flexGrow: r.busts }"
            /><i
              class="bg-neutral-500"
              :style="{ flexGrow: r.behind }"
            /><i
              class="bg-emerald-500"
              :style="{ flexGrow: r.ahead }"
            />
          </div>
          <p class="mt-1 flex flex-wrap gap-x-4 text-xs text-neutral-300">
            <span><i class="swatch bg-red-500" /> Bust {{ share(r.busts) }}</span>
            <span><i class="swatch bg-neutral-500" /> Behind or even {{ share(r.behind) }}</span>
            <span><i class="swatch bg-emerald-500" /> Ahead {{ share(r.ahead) }}</span>
          </p>
        </div>
      </div>

      <div class="overflow-x-auto rounded-xl border border-neutral-800">
        <table class="w-full text-sm">
          <thead class="bg-neutral-900/80 text-neutral-300">
            <tr>
              <th class="px-3 py-2 text-left font-medium sm:px-4">
                Per session
              </th>
              <th
                v-for="(name, p) in NAMES"
                :key="name"
                scope="col"
                class="px-3 py-2 text-right font-medium sm:px-4"
              >
                <i
                  class="swatch"
                  :style="{ background: COLORS[p] }"
                /> {{ name }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-800/50">
            <tr
              v-for="row in rows"
              :key="row.label"
            >
              <th
                scope="row"
                class="px-3 py-2 text-left font-normal text-neutral-300 sm:px-4"
              >
                {{ row.label }}
              </th>
              <td
                v-for="(cell, p) in row.cells"
                :key="p"
                class="px-3 py-2 text-right font-mono text-neutral-200 sm:px-4"
              >
                {{ cell }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
        <h2 class="font-semibold text-neutral-200">
          The money, round by round
        </h2>
        <p class="mt-1 text-xs text-neutral-400">
          The line is the middle player. The band holds 8 players in 10. The dashed line is the money they started with.
        </p>
        <div class="mt-3 grid gap-5 sm:grid-cols-2">
          <figure
            v-for="(chart, p) in charts"
            :key="p"
          >
            <figcaption class="text-sm font-semibold text-neutral-200">
              <i
                class="swatch"
                :style="{ background: COLORS[p] }"
              /> {{ NAMES[p] }}
            </figcaption>
            <div class="plot">
              <span class="high">{{ dollars(top) }}</span>
              <svg
                :viewBox="`0 0 ${W} ${H}`"
                preserveAspectRatio="none"
                role="img"
                :aria-label="bandText(chart.bands)"
                @pointermove="follow($event, chart.bands.length)"
                @pointerdown="follow($event, chart.bands.length)"
                @pointerleave="mark = null"
              >
                <polygon
                  :points="chart.band"
                  :fill="COLORS[p]"
                  fill-opacity="0.28"
                />
                <line
                  x1="0"
                  :x2="W"
                  :y1="y(ran.bankroll)"
                  :y2="y(ran.bankroll)"
                  stroke="#a3a3a3"
                  stroke-dasharray="4 4"
                />
                <polyline
                  :points="chart.middle"
                  fill="none"
                  :stroke="COLORS[p]"
                  stroke-width="2"
                />
                <line
                  v-if="mark !== null"
                  :x1="x(mark, chart.bands.length)"
                  :x2="x(mark, chart.bands.length)"
                  y1="0"
                  :y2="H"
                  stroke="#ffffff"
                />
              </svg>
              <span class="low">$0</span>
            </div>
            <p class="mt-1 min-h-8 text-xs text-neutral-300">
              {{ bandText(chart.bands) }}
            </p>
          </figure>
        </div>
      </div>

      <div class="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
        <h2 class="font-semibold text-neutral-200">
          Where they finished
        </h2>
        <p class="mt-1 text-xs text-neutral-400">
          Each bar counts the sessions that ended with that much money, from $0 on the left to {{ dollars(top) }} or more on the right.
        </p>
        <div class="mt-3 grid gap-5 sm:grid-cols-2">
          <figure
            v-for="(chart, p) in charts"
            :key="p"
          >
            <figcaption class="text-sm font-semibold text-neutral-200">
              <i
                class="swatch"
                :style="{ background: COLORS[p] }"
              /> {{ NAMES[p] }}
            </figcaption>
            <div
              class="bars"
              role="img"
              :aria-label="`Finishing money for ${NAMES[p]}. The table above gives the middle and both ends.`"
              @pointerleave="bin = null"
            >
              <span
                v-for="(count, i) in chart.bins"
                :key="i"
                @pointerenter="bin = i"
                @pointerdown="bin = i"
              ><i :style="{ height: `${count / tallest * 100}%`, background: COLORS[p], opacity: bin === null || bin === i ? 1 : 0.5 }" /></span>
            </div>
            <p class="mt-1 text-xs text-neutral-300">
              {{ binText(chart.bins) }}
            </p>
          </figure>
        </div>
      </div>
      <p class="text-xs text-neutral-400">
        Each session is {{ countRounds(ran.rounds) }} from {{ formatCents(ran.bankroll) }} at a {{ percent(ran.edge / 100, ran.edge % 1 ? 1 : 0) }} house edge.
        <template v-if="game === 'gauntlet' || game === 'jackpot'">
          The Lab's pilot never misses anything it steers for, which is better flying than most.
        </template>
      </p>
    </section>
  </div>
</template>

<style scoped>
.box { padding: 0.35rem 0.5rem; border: 1px solid #525252; border-radius: 6px; background: #262626; color: #f5f5f5; font-size: 0.875rem; }
.box:focus-visible { outline: 2px solid #f59e0b; outline-offset: 1px; }
.swatch { display: inline-block; width: 10px; height: 10px; border-radius: 2px; }
.plot { position: relative; margin-top: 0.35rem; border-bottom: 1px solid #525252; }
.plot svg { display: block; width: 100%; height: 150px; touch-action: pan-y; }
.plot span { position: absolute; left: 0; color: #a3a3a3; font-size: 0.7rem; pointer-events: none; }
.plot .high { top: 0; }
.plot .low { bottom: 0; }
.bars { display: flex; height: 120px; margin-top: 0.35rem; border-bottom: 1px solid #525252; }
.bars span { display: flex; flex: 1; align-items: flex-end; padding-inline: 1px; }
.bars i { width: 100%; border-radius: 3px 3px 0 0; }
</style>
