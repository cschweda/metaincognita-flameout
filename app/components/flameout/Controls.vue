<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { MIN_CASHOUT, calculatePayoutCents, maxShortTarget, normalizeCashoutTarget, normalizeShortTarget, shortMultiple, shortPayoutCents } from '~/utils/flameout-math'
import { roundHeadline } from '~/utils/flameout-round'
import { track } from '~/utils/analytics'

const store = useFlameoutStore()
const engine = useFlameoutEngine()

const betInput = ref(store.pendingBet / 100)

watch(betInput, (val) => {
  store.pendingBet = Math.round(val * 100)
})

// The store is the truth and it can change underneath this component: the
// game page loads the saved session in its onMounted, which runs AFTER this
// setup has already copied the defaults, and "Continue here" re-reads it
// again later. Without these two watchers the fields showed $10 and "off"
// while the button and the engine used the saved bet and a live target.
watch(() => store.pendingBet, (cents) => {
  if (Math.round(Number(betInput.value) * 100) !== cents) betInput.value = cents / 100
})

const isDouble = computed(() => store.settings.gameMode === 'double')
const isShort = computed(() => store.settings.gameMode === 'short')

// The most the first bet can be, leaving the second one covered
const betCeiling = computed(() =>
  Math.max(0, Math.min(store.settings.maxBet, store.bankroll.balance - (store.pendingStake - store.pendingBet))))

function halveBet() {
  betInput.value = Math.max(store.settings.minBet / 100, Math.floor(betInput.value / 2 * 100) / 100)
}

function doubleBet() {
  betInput.value = Math.min(betCeiling.value / 100, betInput.value * 2)
}

function maxBet() {
  betInput.value = betCeiling.value / 100
}

function handleAction() {
  if (store.phase === 'WAITING') {
    engine.placeBetAndStart(store.pendingBet)
  } else if (store.canCashOut) {
    engine.cashOut()
  }
}

const autoCashoutInput = ref<number | null>(store.settings.autoCashoutTarget)

watch(autoCashoutInput, (val) => {
  const target = normalizeCashoutTarget(val)
  store.updateSettings({ autoCashoutTarget: target })
  // Show what the game will actually use: 2.456 becomes 2.46, 1.001 is off
  if (val !== target) autoCashoutInput.value = target
})

// What cashing out this instant would pay: the bet and the winnings together,
// from the same function the store pays with, so the button never shows a
// cent the cashout won't deliver.
const livePayout = computed(() => {
  const round = store.currentRound
  if (!round || round.betAmount === 0) return 0
  return calculatePayoutCents(round.betAmount, Math.max(1, round.currentMultiplier))
})

// The money result of this round once it is decided. Null when there was no
// bet to win or lose.
const roundMoney = computed(() => {
  const result = store.roundResult
  return result && { ...result, lost: -result.profit }
})

const liveBets = computed(() => {
  const round = store.currentRound
  if (!round?.second) return []
  return [
    { slot: 'first' as const, name: 'Bet 1', bet: round, canCash: store.canCashOut },
    { slot: 'second' as const, name: 'Bet 2', bet: round.second, canCash: store.canCashOutSecond }
  ].map(({ slot, name, bet, canCash }) => ({
    slot,
    name,
    canCash,
    out: bet.cashedOut ? bet.cashoutMultiplier : null,
    pays: calculatePayoutCents(bet.betAmount, bet.cashoutMultiplier ?? Math.max(1, round.currentMultiplier))
  }))
})

// Nothing cashes out below MIN_CASHOUT, so the button waits for it
const cashoutReady = computed(() => (store.currentRound?.currentMultiplier ?? 1) >= MIN_CASHOUT)

watch(() => store.settings.autoCashoutTarget, (target) => {
  if (normalizeCashoutTarget(autoCashoutInput.value) !== target) autoCashoutInput.value = target
})

// The auto-cashout field locks while a bet is at risk: the engine reads the
// target every frame, so an edit mid-flight would fire on the partially
// typed value — typing "2" on the way to "25" at 3.1× would instantly cash
// out at 2.00×, below the on-screen multiplier.
const betInFlight = computed(() =>
  store.phase === 'RUNNING'
  && (store.currentRound?.betAmount ?? 0) > 0
  && !store.currentRound?.cashedOut)

const secondInFlight = computed(() =>
  store.phase === 'RUNNING' && !!store.currentRound?.second && !store.currentRound.second.cashedOut)

// The mode's own fields write to the settings when the field is committed, and
// show whatever the store made of the value.
const secondBetInput = computed({
  get: () => store.settings.secondBet > 0 ? store.settings.secondBet / 100 : null,
  set: (dollars: number | string | null) => {
    store.updateSettings({ secondBet: Math.max(0, Math.round(Number(dollars || 0) * 100)) })
  }
})
const secondTargetInput = computed({
  get: () => store.settings.secondCashoutTarget,
  set: (target: number | string | null) => {
    store.updateSettings({ secondCashoutTarget: normalizeCashoutTarget(target) })
  }
})
const shortInput = computed({
  get: () => store.settings.shortTarget,
  set: (target: number | string | null) => {
    store.updateSettings({ shortTarget: normalizeShortTarget(target, store.settings.houseEdgePercent) })
  }
})

function toggleAutoBet() {
  store.updateSettings({ autoBet: !store.settings.autoBet })
  if (store.settings.autoBet) track('Auto Bet Enabled')
}

// Reported from the field's own change event, not from a watcher: the target
// also changes when a saved session loads, and that is not the player.
function reportAutoCashout(event: Event) {
  const typed = (event.target as HTMLInputElement).valueAsNumber
  if (normalizeCashoutTarget(typed) !== null) track('Auto Cashout Set')
}
</script>

<template>
  <div class="border-t border-neutral-800 bg-neutral-900/60 shrink-0">
    <div class="flex flex-col items-center gap-2 py-3 px-4">
      <!-- Main action button — BIG and impossible to miss -->

      <!-- As tall as its tallest state (Cash Out), so the canvas above keeps
           its size from one phase to the next -->
      <div class="w-full min-h-[86px] flex items-center justify-center">
        <!-- WAITING: Place Bet -->
        <button
          v-if="store.phase === 'WAITING'"
          :disabled="!store.canPlaceBet"
          class="w-full max-w-md py-4 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-600 hover:from-emerald-800 hover:to-emerald-700 text-white font-bold text-xl tracking-wide transition-all duration-150 shadow-lg shadow-emerald-900/30 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          @click="handleAction"
        >
          <UIcon
            name="i-lucide-rocket"
            class="w-5 h-5"
          />
          {{ isDouble && store.settings.secondBet > 0 ? 'Place Both Bets' : 'Place Bet' }} ({{ formatCents(store.pendingStake) }})
        </button>

        <!-- RUNNING during a jackpot spin: round time is frozen, cashout locked -->
        <div
          v-else-if="store.phase === 'RUNNING' && store.jackpotSpinActive"
          class="w-full max-w-md py-4 rounded-xl bg-amber-500/10 border-2 border-amber-500/40 text-amber-400 font-bold text-lg text-center flex items-center justify-center gap-2"
        >
          <UIcon
            name="i-lucide-loader-circle"
            class="w-5 h-5 motion-safe:animate-spin"
          />
          Reels spinning — multiplier frozen
        </div>

        <!-- RUNNING, Short It: nothing to press, so say what has to happen -->
        <div
          v-else-if="store.phase === 'RUNNING' && store.currentRound?.shortTarget"
          class="w-full max-w-md py-4 rounded-xl bg-rose-500/10 border-2 border-rose-500/40 text-rose-300 font-bold text-lg text-center"
        >
          Crash before <span class="font-mono">{{ formatMultiplier(store.currentRound.shortTarget) }}</span>!
          <div class="text-sm font-medium mt-0.5">
            Pays <span class="font-mono">{{ formatCents(shortPayoutCents(store.currentRound.betAmount, store.currentRound.shortTarget, store.settings.houseEdgePercent)) }}</span>
          </div>
        </div>

        <!-- RUNNING, Two Bets: one button for each bet -->
        <div
          v-else-if="store.phase === 'RUNNING' && store.currentRound?.second"
          class="w-full max-w-md grid grid-cols-2 gap-3"
        >
          <button
            v-for="bet in liveBets"
            :key="bet.slot"
            :disabled="!bet.canCash || !cashoutReady"
            class="py-3.5 rounded-xl font-black leading-tight transition-colors duration-100 border-2"
            :class="bet.out
              ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-400'
              : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300 text-neutral-950 disabled:opacity-60'"
            @click="engine.cashOut(bet.slot)"
          >
            <span class="block text-sm">{{ bet.out ? `${bet.name} out at ${formatMultiplier(bet.out)}` : `Cash out ${bet.name.toLowerCase()}` }}</span>
            <span class="block text-xl font-mono tabular-nums">{{ formatCents(bet.pays) }}</span>
          </button>
        </div>

        <!-- RUNNING: Cash Out — pulsing, urgent, unmissable -->
        <button
          v-else-if="store.phase === 'RUNNING' && store.canCashOut"
          :disabled="!cashoutReady"
          class="disabled:opacity-60 disabled:cursor-not-allowed w-full max-w-md py-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-neutral-950 font-black text-2xl tracking-wide transition-all duration-100 shadow-xl shadow-amber-900/40 active:scale-[0.97] motion-safe:animate-pulse flex items-center justify-center gap-3 ring-2 ring-amber-400/50 ring-offset-2 ring-offset-neutral-950"
          @click="handleAction"
        >
          <UIcon
            name="i-lucide-hand"
            class="w-7 h-7"
          />
          <span class="flex flex-col items-start leading-none">
            <span>CASH OUT <span class="font-mono tabular-nums">{{ formatCents(livePayout) }}</span></span>
            <span class="text-sm font-bold mt-1 opacity-80">
              at <span class="font-mono tabular-nums">{{ formatMultiplier(store.currentRound?.currentMultiplier || 1) }}</span>
            </span>
          </span>
        </button>

        <!-- RUNNING but already cashed out: show winnings -->
        <div
          v-else-if="store.phase === 'RUNNING' && store.currentRound?.cashedOut"
          class="w-full max-w-md py-4 rounded-xl bg-emerald-600/20 border-2 border-emerald-500/40 text-emerald-400 font-bold text-lg text-center"
        >
          Cashed out at {{ formatMultiplier(store.currentRound?.cashoutMultiplier || 0) }}
          <div
            v-if="roundMoney"
            class="text-sm font-medium mt-0.5"
          >
            Paid <span class="font-mono">{{ formatCents(roundMoney.paid) }}</span>
            (<span class="font-mono">+{{ formatCents(roundMoney.profit) }}</span> profit)
          </div>
        </div>

        <!-- CRASHED -->
        <div
          v-else-if="store.phase === 'CRASHED'"
          class="w-full max-w-md py-4 rounded-xl border-2 font-bold text-lg text-center"
          :class="roundMoney?.won
            ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-400'
            : 'bg-red-600/20 border-red-500/40 text-red-400'"
        >
          {{ roundMoney?.won ? 'Won! ' : '' }}{{ store.currentRound ? roundHeadline(store.currentRound, store.exploded) : '' }}
          <div
            v-if="roundMoney"
            class="text-sm font-medium mt-0.5"
          >
            <template v-if="roundMoney.won">
              Paid <span class="font-mono">{{ formatCents(roundMoney.paid) }}</span>
              (<span class="font-mono">+{{ formatCents(roundMoney.profit) }}</span> profit)
            </template>
            <template v-else-if="roundMoney.paid > 0">
              Paid <span class="font-mono">{{ formatCents(roundMoney.paid) }}</span> of
              <span class="font-mono">{{ formatCents(roundMoney.staked) }}</span> staked, so you lost
              <span class="font-mono">{{ formatCents(roundMoney.lost) }}</span>
            </template>
            <template v-else>
              Lost <span class="font-mono">{{ formatCents(roundMoney.lost) }}</span>
            </template>
          </div>
        </div>

        <!-- SETTLING -->
        <div
          v-else
          class="w-full max-w-md py-3 rounded-xl bg-neutral-800/50 border border-neutral-700 text-neutral-400 font-medium text-center"
        >
          {{ store.phase === 'BUSTED' ? 'Out of money' : 'Next round...' }}
        </div>
      </div>

      <!-- Kept OUT of the v-if chain above: sitting between the Place Bet
           button and the first v-else-if, it became the chain's head, and the
           "Next round..." fallback rendered under Place Bet whenever there
           was no bet problem to show. -->
      <p
        v-if="store.betProblem"
        role="status"
        class="text-xs text-amber-400 -mt-1"
      >
        {{ store.betProblem }}
      </p>

      <!-- Controls rows: one for each bet in Two Bets -->
      <div class="flex flex-wrap items-center justify-center gap-2">
        <!-- Bet input -->
        <div class="flex items-center gap-1">
          <span class="text-xs text-neutral-400">$</span>
          <input
            v-model.number="betInput"
            aria-label="Bet amount, dollars"
            type="number"
            :min="store.settings.minBet / 100"
            :max="betCeiling / 100"
            step="any"
            :disabled="store.phase !== 'WAITING'"
            class="w-20 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-neutral-200 font-mono text-right focus:border-amber-500 focus:outline-none disabled:opacity-50"
          >
        </div>

        <!-- Quick bet buttons -->
        <button
          class="px-2 py-1 rounded text-xs bg-neutral-800 border border-neutral-700 text-neutral-400 hover:text-neutral-200 hover:border-neutral-600 disabled:opacity-50"
          :disabled="store.phase !== 'WAITING'"
          @click="halveBet"
        >
          ½
        </button>
        <button
          class="px-2 py-1 rounded text-xs bg-neutral-800 border border-neutral-700 text-neutral-400 hover:text-neutral-200 hover:border-neutral-600 disabled:opacity-50"
          :disabled="store.phase !== 'WAITING'"
          @click="doubleBet"
        >
          2×
        </button>
        <button
          class="px-2 py-1 rounded text-xs bg-neutral-800 border border-neutral-700 text-neutral-400 hover:text-neutral-200 hover:border-neutral-600 disabled:opacity-50"
          :disabled="store.phase !== 'WAITING'"
          @click="maxBet"
        >
          Max
        </button>

        <span
          class="h-4 w-px bg-neutral-700"
          aria-hidden="true"
        />

        <!-- Short It: the level the round has to crash below -->
        <div
          v-if="isShort"
          class="flex items-center gap-1"
        >
          <span class="text-xs text-neutral-400">Crash below:</span>
          <input
            v-model.lazy.number="shortInput"
            aria-label="Win if the round crashes below this multiplier"
            type="number"
            :min="MIN_CASHOUT"
            :max="maxShortTarget(store.settings.houseEdgePercent)"
            step="0.01"
            :disabled="betInFlight"
            class="w-16 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-neutral-200 font-mono text-right focus:border-amber-500 focus:outline-none disabled:opacity-50"
          >
          <span class="text-xs text-neutral-300">× pays <span class="font-mono text-rose-300">{{ shortMultiple(store.settings.shortTarget, store.settings.houseEdgePercent).toFixed(2) }}×</span></span>
        </div>

        <!-- Auto-cashout — commits on blur/Enter (lazy), locked mid-flight -->
        <div
          v-else
          class="flex items-center gap-1"
        >
          <span class="text-xs text-neutral-400">Auto-cashout:</span>
          <input
            v-model.lazy.number="autoCashoutInput"
            aria-label="Auto-cashout multiplier, blank for off"
            type="number"
            :min="MIN_CASHOUT"
            :max="10000"
            step="0.01"
            placeholder="off"
            :disabled="betInFlight"
            :title="betInFlight ? 'Locked while a bet is in flight' : 'Cash out automatically at this multiplier'"
            class="w-16 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-neutral-200 font-mono text-right focus:border-amber-500 focus:outline-none disabled:opacity-50"
            @change="reportAutoCashout"
          >
          <span class="text-xs text-neutral-400">×</span>
        </div>

        <span
          class="h-4 w-px bg-neutral-700"
          aria-hidden="true"
        />

        <!-- Auto-bet toggle -->
        <button
          class="flex items-center gap-1 px-2 py-1 rounded text-xs border transition-all"
          :class="store.settings.autoBet
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-400'
            : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-neutral-300'"
          :aria-pressed="store.settings.autoBet"
          @click="toggleAutoBet"
        >
          <UIcon
            name="i-lucide-repeat"
            class="w-3 h-3"
          />
          Auto-bet
        </button>

        <!-- Spacebar hint -->
        <span class="text-[10px] text-neutral-400 ml-1">
          [Space]
        </span>
      </div>

      <!-- Second bet. Clear the amount to play a single bet. -->
      <div
        v-if="isDouble"
        class="flex flex-wrap items-center justify-center gap-2"
      >
        <span class="text-xs text-sky-300 font-medium">Bet 2</span>
        <div class="flex items-center gap-1">
          <span class="text-xs text-neutral-400">$</span>
          <input
            v-model.lazy.number="secondBetInput"
            aria-label="Second bet amount, dollars, blank for none"
            type="number"
            min="0"
            :max="store.settings.maxBet / 100"
            step="any"
            placeholder="none"
            :disabled="store.phase !== 'WAITING'"
            class="w-20 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-neutral-200 font-mono text-right focus:border-amber-500 focus:outline-none disabled:opacity-50"
          >
        </div>
        <div class="flex items-center gap-1">
          <span class="text-xs text-neutral-400">Auto-cashout:</span>
          <input
            v-model.lazy.number="secondTargetInput"
            aria-label="Second bet auto-cashout multiplier, blank for off"
            type="number"
            :min="MIN_CASHOUT"
            :max="10000"
            step="0.01"
            placeholder="off"
            :disabled="secondInFlight"
            class="w-16 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-neutral-200 font-mono text-right focus:border-amber-500 focus:outline-none disabled:opacity-50"
          >
          <span class="text-xs text-neutral-400">×</span>
        </div>
      </div>
    </div>
  </div>
</template>
