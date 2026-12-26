<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import { calculatePayoutCents } from '~/utils/flameout-math'
import { GREEN_BALLS, RED_BALLS, TOP_RUNG, bestRung, climbChance, rungPays, shouldClimb } from '~/utils/flameout-ladder'
import { LADDER_STORAGE_KEY } from '~/stores/ladder'

useSeoMeta({
  title: 'Ladder | Flameout',
  description: 'Draw balls from a bag without putting them back, climb the ladder, and find out what your choice of when to stop costs you.'
})

const router = useRouter()
const store = useLadderStore()
useLadderSound()

const climbing = computed(() => store.phase === 'climbing')
const showHint = ref(false)

const rungs = computed(() => Array.from({ length: TOP_RUNG }, (_, i) => {
  const rung = TOP_RUNG - i
  return { rung, pays: rungPays(rung, store.houseEdgePercent) }
}))

const percent = (chance: number) => `${(chance * 100).toFixed(1)}%`
const signed = (cents: number) => `${cents >= 0 ? '+' : ''}${formatCents(cents)}`

const greensLeft = computed(() => GREEN_BALLS - (climbing.value ? store.rung : 0))
const chance = computed(() => climbChance(climbing.value ? store.rung : 0))
const nextPays = computed(() =>
  calculatePayoutCents(store.bet, rungPays(store.rung + 1, store.houseEdgePercent)))

const betInput = computed({
  get: () => store.pendingBet / 100,
  set: (dollars: number | string) => {
    store.pendingBet = Math.round(Number(dollars || 0) * 100)
  }
})

const headline = computed(() => {
  switch (store.phase) {
    case 'fell': return store.rung === 0 ? 'Red on the first ball' : `Red ball. You fell from rung ${store.rung}`
    case 'cashed': return store.rung === TOP_RUNG ? 'You reached the top!' : `Cashed out on rung ${store.rung}`
    case 'climbing': return `You're on rung ${store.rung}`
    default: return 'Draw a green ball to climb'
  }
})

const resultText = computed(() => {
  if (store.phase === 'cashed') return `Paid ${formatCents(store.lastPayout)}, ${signed(store.lastPayout - store.bet)}`
  if (store.phase === 'fell') return `Lost ${formatCents(store.bet)}`
  return ''
})

// Judge the choices, not the luck: a run can win after a bad one
const verdict = computed(() => {
  if (store.phase !== 'cashed' && store.phase !== 'fell') return ''
  if (store.runChoiceCost < 0.5) {
    return store.phase === 'fell'
      ? 'Your choices were right. The ball wasn\'t.'
      : 'That was the right place to stop.'
  }
  return `Your choices gave up ${formatCents(Math.round(store.runChoiceCost))} on average. The best plan stops on rung ${bestRung(store.houseEdgePercent)}.`
})

const sessionNotes = computed(() => [
  `You bet ${formatCents(store.wagered)} in all. On average the house edge took ${formatCents(Math.round(store.edgeCost))} of it, and your own choices added ${formatCents(Math.round(store.choiceCost))}. The rest was luck.`
])
const newSession = () => store.start(store.houseEdgePercent, store.buyIn / 100, store.goal === null ? null : store.goal / store.buyIn)

// Another tab moved this session on; take what it saved
function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== LADDER_STORAGE_KEY) return
  if (!store.load()) router.replace('/')
}

onMounted(() => {
  if (!store.active && !store.load()) {
    router.replace('/')
    return
  }
  window.addEventListener('storage', onStorage)
})
onUnmounted(() => window.removeEventListener('storage', onStorage))
</script>

<template>
  <div class="ladder-page flex-1 overflow-y-auto px-4 py-5">
    <div
      v-if="store.active"
      class="mx-auto flex flex-col md:grid w-full max-w-[1000px] gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
    >
      <!-- The ladder itself -->
      <ol
        aria-label="Rungs, top first"
        class="rungs order-2 md:order-1"
      >
        <li
          v-for="{ rung, pays } in rungs"
          :key="rung"
          :class="{
            here: rung === store.rung && store.phase !== 'ready',
            passed: rung < store.rung && store.phase !== 'ready',
            fell: store.phase === 'fell' && rung === store.rung
          }"
          :aria-current="climbing && rung === store.rung ? 'step' : undefined"
        >
          <span class="w-6 text-right">{{ rung }}</span>
          <span class="ball" />
          <span class="ml-auto font-mono">{{ pays.toFixed(2) }}×</span>
        </li>
      </ol>

      <!-- On a phone these panels join the ladder in one column, with the
           ladder straight after the buttons -->
      <div class="max-md:contents md:order-2 md:flex md:flex-col md:gap-5">
        <header class="order-1 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 class="text-3xl font-black tracking-tight text-white">
            Ladder
          </h1>
          <FlameoutSessionMoney
            :money="store.balance"
            :brought="store.invested"
            :goal="store.goal"
            :over="store.cashedOut"
            :between="!climbing"
            :played="store.runs"
            unit="run"
            :history="store.history"
            :notes="sessionNotes"
            @home="store.goHome()"
            @again="newSession"
          />
        </header>

        <section class="panel order-1">
          <div aria-live="polite">
            <h2 class="text-xl font-extrabold text-white">
              {{ headline }}
            </h2>
            <p
              v-if="resultText"
              class="mt-1 font-bold"
              :class="store.phase === 'cashed' && store.lastPayout > store.bet ? 'text-lime-300' : 'text-rose-300'"
            >
              {{ resultText }}
            </p>
            <p
              v-if="verdict"
              class="mt-1 text-sm text-violet-100"
            >
              {{ verdict }}
            </p>
          </div>

          <div
            v-if="climbing"
            class="mt-4 grid grid-cols-2 gap-3"
          >
            <button
              class="key cash"
              @click="store.cash()"
            >
              Cash out
              <span class="block font-mono text-base">{{ formatCents(store.cashValue) }}</span>
            </button>
            <button
              class="key climb"
              @click="store.climb()"
            >
              Climb
              <span class="block text-base font-bold">for <span class="font-mono">{{ formatCents(nextPays) }}</span></span>
            </button>
          </div>
          <div
            v-else-if="store.cashedOut || store.busted"
            class="mt-4"
          >
            <p class="mb-3 text-sm text-violet-100">
              {{ store.cashedOut ? 'You went home. Start a new session to play again.' : 'Your balance is too low for the $1 minimum bet.' }}
            </p>
            <button
              v-if="store.goal === null && !store.cashedOut"
              class="key climb w-full"
              @click="store.rebuy()"
            >
              Re-buy
            </button>
          </div>
          <form
            v-else
            class="mt-4 flex flex-wrap items-end gap-3"
            @submit.prevent="store.begin()"
          >
            <label class="text-sm font-bold text-white">
              Bet, dollars
              <input
                v-model.number="betInput"
                type="number"
                min="1"
                :max="Math.min(100000, store.balance) / 100"
                step="any"
                class="mt-1 block w-28"
              >
            </label>
            <button
              type="submit"
              class="key climb flex-1"
              :disabled="!store.canBet"
            >
              Draw the first ball
            </button>
            <p
              v-if="!store.canBet"
              role="status"
              class="basis-full text-sm text-amber-200"
            >
              Bet between $1.00 and {{ formatCents(Math.min(100000, store.balance)) }}.
            </p>
          </form>
        </section>

        <!-- The bag: everything needed to work out the odds -->
        <section
          aria-labelledby="bag"
          class="panel order-3"
        >
          <h2
            id="bag"
            class="font-extrabold text-white"
          >
            In the bag
          </h2>
          <div
            class="my-3 flex flex-wrap gap-1.5"
            aria-hidden="true"
          >
            <span
              v-for="i in GREEN_BALLS"
              :key="`g${i}`"
              class="ball green"
              :class="{ drawn: i > greensLeft }"
            />
            <span
              v-for="i in RED_BALLS"
              :key="`r${i}`"
              class="ball red"
            />
          </div>
          <p class="text-sm text-violet-100">
            {{ greensLeft }} green and {{ RED_BALLS }} red, so the next ball is green
            <strong class="text-white">{{ percent(chance) }}</strong> of the time.
            Balls you draw stay out, which makes every climb riskier than the last.
          </p>
          <label class="mt-3 flex items-center gap-2 text-sm text-violet-100">
            <input
              v-model="showHint"
              type="checkbox"
            >
            Show me the best move
          </label>
          <p
            v-if="showHint"
            class="mt-2 text-sm font-bold text-lime-300"
          >
            <template v-if="climbing">
              {{ shouldClimb(store.rung, store.houseEdgePercent) ? 'Climb: on average it is worth more than cashing out.' : 'Cash out: on average climbing is worth less.' }}
            </template>
            <template v-else>
              Climb to rung {{ bestRung(store.houseEdgePercent) }}, then stop.
            </template>
          </p>
        </section>

        <section
          aria-labelledby="cost"
          class="panel order-3"
        >
          <h2
            id="cost"
            class="font-extrabold text-white"
          >
            What it has cost you
          </h2>
          <dl class="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm text-violet-100">
            <dt>Runs played ({{ store.runsCashed }} cashed out)</dt>
            <dd>{{ store.runs }}</dd>
            <dt>Total bet</dt>
            <dd>{{ formatCents(store.wagered) }}</dd>
            <dt>House edge, even with perfect play</dt>
            <dd>{{ formatCents(Math.round(store.edgeCost)) }}</dd>
            <dt>Added by your own choices</dt>
            <dd>{{ formatCents(Math.round(store.choiceCost)) }}</dd>
          </dl>
          <p class="mt-3 text-xs text-violet-200">
            These costs are averages, not what luck did to your balance. In the crash game every cash-out
            has the same edge, so no choice matters. Here the choice does matter, and the best you can do
            is still lose the house edge.
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ladder-page { background: #1f1150 }
.panel {
  padding: 1rem 1.15rem;
  background: #140a37;
  border-radius: 10px;
}
dd { text-align: right; font-family: ui-monospace, monospace; color: #fff }

.rungs {
  align-self: start;
  padding: 0.6rem 0;
  border-inline: 6px solid #7a66c9;
}
.rungs li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.9rem;
  border-bottom: 4px solid #41299a;
  color: #e4dcff;
  font-weight: 700;
}
@media (max-width: 767px) {
  .rungs { align-self: stretch }
  .rungs li { padding-block: 0.15rem; border-bottom-width: 3px; font-size: 0.9rem }
}
.rungs li .ball { visibility: hidden }
.rungs li.passed .ball,
.rungs li.here .ball { visibility: visible; background: #8ee65f }
.rungs li.here { background: #2f4f2a; border-color: #8ee65f; color: #fff }
.rungs li.fell { background: #5c1a34; border-color: #ff7285 }
.rungs li.fell .ball { background: #ff4f5e }

.ball {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
}
.ball.green { background: #8ee65f }
.ball.red { background: #ff4f5e }
.ball.drawn { background: none; border: 2px dashed #7a66c9 }

input[type='number'] {
  padding: 0.55rem 0.6rem;
  background: #1f1150;
  border: 2px solid #7a66c9;
  border-radius: 4px;
  color: #fff;
}
input[type='checkbox'] { width: 1rem; height: 1rem; accent-color: #8ee65f }
.key {
  padding: 0.7rem 1rem;
  border-radius: 6px;
  color: #140a37;
  font-weight: 900;
  font-size: 1.2rem;
  line-height: 1.25;
  box-shadow: 0 5px 0 #41299a;
  transition: transform 80ms, box-shadow 80ms;
}
.key:hover { filter: brightness(1.1) }
.key:active { transform: translateY(4px); box-shadow: 0 1px 0 #41299a }
.key:disabled { opacity: 0.45; cursor: not-allowed }
.key.cash { background: #ffd23f }
.key.climb { background: #8ee65f }
.key:focus-visible,
input:focus-visible { outline: 3px solid #fff; outline-offset: 2px }
</style>
