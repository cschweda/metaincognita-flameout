<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { countRounds } from '~/utils/flameout-math'

useSeoMeta({
  title: 'Round History | Flameout',
  description: 'Every round of your Flameout session: crash points, bets, cashouts, and running balance.'
})

const store = useFlameoutStore()
const engine = useFlameoutEngine()

onMounted(() => {
  if (!store.isPlaying) {
    store.loadFromLocalStorage()
  }
  // A round may have crashed (or auto-cashed) while no loop was running —
  // settle it so the table includes its outcome. Never starts a new round.
  engine.resolveInterrupted()
})

const reversedHistory = computed(() => [...store.roundHistory].reverse())

function crashColor(point: number): string {
  if (point === 1.00) return 'text-red-500'
  if (point < 1.20) return 'text-red-400'
  if (point < 1.50) return 'text-orange-400'
  if (point < 2.00) return 'text-yellow-400'
  if (point < 5.00) return 'text-emerald-400'
  return 'text-emerald-300'
}
</script>

<template>
  <div class="flex-1 bg-neutral-950 overflow-y-auto">
    <div class="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-neutral-200">
          Round History
        </h1>
        <p class="text-neutral-400 text-sm mt-1">
          {{ countRounds(store.roundHistory.length) }} recorded
        </p>
      </div>

      <div
        v-if="reversedHistory.length === 0"
        class="text-center py-16"
      >
        <p class="text-neutral-400">
          No rounds played yet. Start a game to see history.
        </p>
      </div>

      <div
        v-else
        class="rounded-xl border border-neutral-800 overflow-x-auto focus-visible:outline-2 focus-visible:outline-amber-500"
        role="region"
        aria-label="Round history"
        tabindex="0"
      >
        <table class="w-full text-xs sm:text-sm">
          <thead class="bg-neutral-900/80">
            <tr class="text-neutral-400 text-xs uppercase sm:tracking-wider">
              <th class="px-2 sm:px-4 py-2.5 text-left">
                #
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-right">
                Crash
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-right">
                Bet
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-right">
                Cashout
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-right">
                Profit
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-right">
                Balance
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-800/50">
            <tr
              v-for="round in reversedHistory"
              :key="round.id"
              class="hover:bg-neutral-900/40"
            >
              <td class="px-2 sm:px-4 py-2 text-neutral-400 font-mono text-xs">
                {{ round.id }}
              </td>
              <td
                class="px-2 sm:px-4 py-2 text-right font-mono font-bold"
                :class="crashColor(round.crashPoint)"
              >
                {{ formatMultiplier(round.crashPoint) }}
              </td>
              <td class="px-2 sm:px-4 py-2 text-right text-neutral-300 font-mono">
                {{ round.bet > 0 ? formatCents(round.bet) : '—' }}
              </td>
              <td
                class="px-2 sm:px-4 py-2 text-right font-mono"
                :class="round.cashoutMultiplier ? 'text-emerald-400' : 'text-neutral-400'"
              >
                {{ round.cashoutMultiplier ? formatMultiplier(round.cashoutMultiplier) : '—' }}
              </td>
              <td
                class="px-2 sm:px-4 py-2 text-right font-mono"
                :class="round.profit > 0 ? 'text-emerald-400' : round.profit < 0 ? 'text-red-400' : 'text-neutral-400'"
              >
                {{ round.bet > 0 ? (round.profit >= 0 ? '+' : '') + formatCents(round.profit) : '—' }}
              </td>
              <td class="px-2 sm:px-4 py-2 text-right text-neutral-400 font-mono">
                {{ formatCents(round.balanceAfter) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
