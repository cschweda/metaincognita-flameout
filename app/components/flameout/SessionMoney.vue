<!-- Your money: how much, up or down, how far to the goal, the way home, and how it all ended. -->
<script setup lang="ts">
import { DEFAULT_SETTINGS } from '~/types/flameout'

interface Played { id: number, bet: number, payout: number, balanceAfter: number }

const props = defineProps<{
  /** All in cents */
  money: number
  brought: number
  goal: number | null
  /** Gone home */
  over: boolean
  /** Nothing is riding, so this is a moment you could leave at */
  between: boolean
  played: number
  /** What one go is called here */
  unit: string
  history: readonly Played[]
  /** What it cost, and what luck did */
  notes: readonly string[]
}>()
const emit = defineEmits<{ home: [], again: [] }>()

const cash = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const shown = useCountUp(() => props.money)
const net = computed(() => shown.value - props.brought)
const broke = computed(() => props.between && props.money < DEFAULT_SETTINGS.minBet)
const made = computed(() => props.goal !== null && props.between && props.played > 0 && props.money >= props.goal)

/** The last move, floating off the meter: the bet as it goes, the payout as it comes. */
const move = ref<{ id: number, cents: number } | null>(null)
watch(() => props.money, (now, before) => {
  move.value = props.played === 0 && now === props.brought ? null : { id: (move.value?.id ?? 0) + 1, cents: now - before }
})

const asking = ref(false)
const endingOpen = ref(false)
watch(() => props.between, () => {
  asking.value = false
})
function goHome() {
  asking.value = false
  emit('home')
  endingOpen.value = true
}
function again() {
  endingOpen.value = false
  emit('again')
}

// ── The ending ──────────────────────────────────────────────────────────────

const ended = computed(() => props.money - props.brought)
const title = computed(() => {
  if (props.goal !== null && props.money >= props.goal) return 'You made it!'
  if (props.money < DEFAULT_SETTINGS.minBet) return 'The money\'s gone'
  if (ended.value > 0) return 'You quit while you were ahead'
  return ended.value < 0 ? 'You kept some of it' : 'You broke even'
})
const best = computed(() => Math.max(0, ...props.history.map(round => round.payout - round.bet)))
/** The most you had after any round. A re-buy would blur it, so only for a goal. */
const peak = computed(() => {
  if (props.goal === null) return null
  const high = props.history.reduce<Played | null>((top, round) => round.balanceAfter > (top?.balanceAfter ?? 0) ? round : top, null)
  return high && high.balanceAfter > Math.max(props.brought, props.money) ? high : null
})
</script>

<template>
  <section
    class="money"
    aria-label="Your money"
    data-test="money"
  >
    <div
      class="bar"
      :class="{ 'is-goal': made && !over }"
    >
      <div class="have">
        <span class="label">{{ over ? 'You left with' : 'Your money' }}</span>
        <strong data-test="money-now">{{ cash(shown) }}</strong>
        <span
          v-if="move"
          :key="move.id"
          class="move"
          :class="move.cents < 0 ? 'down' : 'up'"
          aria-hidden="true"
        >{{ move.cents < 0 ? '−' : '+' }}{{ cash(Math.abs(move.cents)) }}</span>
      </div>
      <div class="middle">
        <span
          class="net"
          :class="net < 0 ? 'down' : net > 0 ? 'up' : ''"
        >{{ net === 0 ? 'Even' : `${net > 0 ? 'Up' : 'Down'} ${cash(Math.abs(net))}` }}</span>
        <template v-if="goal !== null">
          <span
            class="goal"
            role="status"
            data-test="money-goal"
          >
            <template v-if="over">Session over</template>
            <template v-else-if="made">You made it!</template>
            <template v-else-if="broke">The money's gone</template>
            <template v-else>Goal {{ cash(goal) }}</template>
          </span>
          <span
            class="track"
            aria-hidden="true"
          >
            <i
              :class="net < 0 ? 'down' : 'up'"
              :style="{ width: `${Math.min(100, shown / goal * 100)}%` }"
            />
            <b :style="{ left: `${brought / goal * 100}%` }" />
          </span>
        </template>
      </div>
      <div class="out">
        <template v-if="over">
          <button
            type="button"
            @click="endingOpen = true"
          >
            Results
          </button>
          <button
            type="button"
            class="main"
            data-test="money-again"
            @click="again"
          >
            New session
          </button>
        </template>
        <button
          v-else-if="made || asking || (broke && goal !== null)"
          type="button"
          class="main"
          data-test="go-home-now"
          @click="goHome"
        >
          {{ broke ? 'Results' : 'Take it home' }}
        </button>
        <button
          v-else
          type="button"
          :disabled="!between || played === 0"
          data-test="go-home"
          @click="asking = true"
        >
          Go home
        </button>
      </div>
    </div>

    <UModal
      v-model:open="endingOpen"
      :title="title"
      description="How the session went."
    >
      <template #body>
        <div
          class="space-y-4 text-sm text-neutral-200"
          data-test="ending"
        >
          <div class="rounded-xl border border-amber-400/50 bg-neutral-950 px-4 py-4 text-center">
            <p>You brought {{ cash(brought) }} and left with</p>
            <p class="text-4xl sm:text-5xl font-black text-amber-300 tabular-nums">
              {{ cash(money) }}
            </p>
            <p
              class="mt-1 text-lg font-bold"
              :class="ended < 0 ? 'text-red-400' : 'text-emerald-400'"
              data-test="ending-net"
            >
              {{ ended === 0 ? 'Even' : `${cash(Math.abs(ended))} ${ended > 0 ? 'ahead' : 'behind'}` }}
            </p>
          </div>
          <ul class="space-y-2">
            <li v-if="best > 0">
              Your best {{ unit }} made you <strong class="text-white">{{ cash(best) }}</strong>.
            </li>
            <li
              v-if="peak"
              data-test="ending-peak"
            >
              You had <strong class="text-white">{{ cash(peak.balanceAfter) }}</strong> after {{ unit }} {{ peak.id }} of {{ played }}. Nobody can tell a high point until it has passed, which is what a goal is for.
            </li>
            <li
              v-for="note in notes"
              :key="note"
            >
              {{ note }}
            </li>
          </ul>
          <div class="flex flex-wrap justify-end gap-2">
            <UButton
              to="/"
              color="neutral"
              variant="ghost"
              label="Change game or goal"
            />
            <UButton
              color="primary"
              label="New session"
              data-test="ending-again"
              @click="again"
            />
          </div>
        </div>
      </template>
    </UModal>
  </section>
</template>

<style scoped>
.money { container-type: inline-size; width: 100%; }
.bar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 4px 18px; padding: 6px 14px; border: 2px solid #ffd23f; border-radius: 12px; background: #140a37; color: #fff; font-variant-numeric: tabular-nums; }
.have { position: relative; }
.label { display: block; color: #d3c8ff; font-size: 0.72rem; }
.have strong { display: block; color: #ffd23f; font-size: 2.1rem; font-weight: 900; line-height: 1; letter-spacing: -0.02em; }
.move { position: absolute; bottom: 2px; left: 100%; margin-left: 8px; font-size: 1.1rem; font-weight: 800; line-height: 1; white-space: nowrap; opacity: 0; pointer-events: none; }
.middle { display: grid; grid-template-columns: 1fr auto; align-items: baseline; justify-self: end; gap: 4px 10px; width: min(100%, 270px); }
.net, .goal { white-space: nowrap; }
.net { font-size: 1.05rem; font-weight: 800; }
.goal { font-size: 0.85rem; font-weight: 600; }
.track { position: relative; grid-column: 1 / -1; height: 8px; border-radius: 4px; background: #41299a; }
.track i { position: absolute; inset: 0 auto 0 0; border-radius: 4px; }
.track b { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #fff; }
.up { color: #9df06a; }
.down { color: #ff9aa8; }
.track .up { background: #6fd13c; }
.track .down { background: #ff6b7d; }
.out { display: flex; gap: 8px; }
.out button { min-height: 40px; padding: 6px 14px; border: 2px solid #ffd23f; border-radius: 8px; font-size: 0.85rem; font-weight: 700; white-space: nowrap; cursor: pointer; }
.out button:hover:not(:disabled) { border-color: #fff; }
.out button:disabled { opacity: 0.55; cursor: default; }
.out .main { background: #ffd23f; color: #140a37; }
.out button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.is-goal { border-color: #9df06a; box-shadow: 0 0 26px #6fd13c99; }
@media (prefers-reduced-motion: no-preference) {
  .move { animation: money-move 1.4s ease-out; }
  .track i { transition: width 0.5s; }
}
@keyframes money-move { 0% { opacity: 0; transform: translateY(8px); } 15%, 70% { opacity: 1; } 100% { opacity: 0; transform: translateY(-14px); } }
/* No room for the floating amount: the figure itself still moves */
@container (max-width: 680px) {
  .move { display: none; }
}
@media (max-width: 640px) {
  .bar { grid-template-columns: auto minmax(0, 1fr); gap: 5px 12px; padding: 5px 10px 7px; }
  .have strong { font-size: 1.55rem; }
  .out { justify-content: flex-end; }
  .out button { min-height: 38px; padding: 4px 12px; font-size: 0.8rem; }
  .middle { grid-row: 2; grid-column: 1 / -1; justify-self: stretch; width: 100%; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; }
  .net { font-size: 0.85rem; }
  .goal { order: 3; font-size: 0.8rem; }
  .track { grid-column: auto; }
}
@media (max-width: 359px) {
  .have strong { font-size: 1.1rem; }
  .out { gap: 5px; }
  .out button { padding-inline: 8px; }
}
</style>
