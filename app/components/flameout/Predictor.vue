<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { VIP_PRICE_CENTS } from '~/utils/flameout-predictor'

/**
 * The fake signal service, and the scoreboard that gives it away. It is shown
 * as a demonstration from the first round: nobody should leave believing it.
 */
const store = useFlameoutStore()
const predictor = computed(() => store.predictor)

const percent = (part: number, whole: number) => whole > 0 ? `${Math.round(part / whole * 100)}%` : '—'

const rows = computed(() => [
  { name: 'Free calls', tally: predictor.value.free },
  { name: 'VIP calls', tally: predictor.value.paid }
].filter(row => row.tally.calls > 0))

const canBuy = computed(() =>
  store.phase === 'WAITING' && store.bankroll.balance >= VIP_PRICE_CENTS + store.settings.minBet)

function useSignal() {
  store.updateSettings({ autoCashoutTarget: predictor.value.signal })
}
</script>

<template>
  <section
    aria-label="Predictor"
    class="mx-4 rounded-lg border border-violet-400/40 bg-violet-500/10 px-3 py-2 text-xs shrink-0 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="text-violet-200">
        {{ predictor.vip ? 'VIP signal' : 'Signal' }}: safe to
        <strong class="font-mono text-base text-white">{{ formatMultiplier(predictor.signal) }}</strong>,
        “{{ predictor.confidence }}% sure”
      </span>
      <button
        class="rounded border border-violet-400/60 px-2 py-1 text-violet-100 hover:bg-violet-500/20 disabled:opacity-50"
        :disabled="store.phase !== 'WAITING'"
        @click="useSignal"
      >
        Use as auto-cashout
      </button>
      <button
        v-if="!predictor.vip"
        class="rounded bg-violet-300 px-2 py-1 font-bold text-violet-950 hover:bg-violet-200 disabled:opacity-50"
        :disabled="!canBuy"
        @click="store.buyVip()"
      >
        Go VIP for {{ formatCents(VIP_PRICE_CENTS) }}
      </button>
    </div>

    <table
      v-if="rows.length"
      class="text-right text-neutral-300"
    >
      <caption class="sr-only">
        How often the calls came true
      </caption>
      <thead class="text-neutral-400">
        <tr>
          <td />
          <th
            v-for="heading in ['Claimed', 'Came true', 'Pure chance']"
            :key="heading"
            scope="col"
            class="font-normal pl-3"
          >
            {{ heading }}
          </th>
        </tr>
      </thead>
      <tbody class="font-mono">
        <tr
          v-for="row in rows"
          :key="row.name"
        >
          <th
            scope="row"
            class="font-sans font-normal text-left"
          >
            {{ row.name }} ({{ row.tally.calls }})
          </th>
          <td class="pl-3">
            {{ percent(row.tally.claimed, row.tally.calls) }}
          </td>
          <td class="pl-3 text-white font-bold">
            {{ percent(row.tally.hits, row.tally.calls) }}
          </td>
          <td class="pl-3">
            {{ percent(row.tally.chance, row.tally.calls) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="basis-full text-neutral-300">
      This service is a fake we built. Its calls are random numbers, picked before the crash point exists.
      No app can predict the next crash in a fair game.
    </p>
  </section>
</template>
