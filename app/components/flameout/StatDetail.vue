<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { buildStatDetail } from '~/utils/flameout-stat-details'
import type { StatKey } from '~/utils/flameout-stat-details'

/** The explanation and data behind one Session-panel stat; open while `stat` is set. */
const stat = defineModel<StatKey | null>('stat', { required: true })

const store = useFlameoutStore()

// Keep the last detail while the modal animates shut, so it doesn't empty first.
const lastKey = ref<StatKey>('rounds')
watch(stat, (key) => {
  if (key) lastKey.value = key
}, { immediate: true })

const detail = computed(() => buildStatDetail(lastKey.value, {
  history: store.roundHistory,
  bankroll: store.bankroll,
  settings: store.settings,
  maxDrawdown: store.maxDrawdown
}))

const open = computed({
  get: () => stat.value !== null,
  set: (value: boolean) => {
    if (!value) stat.value = null
  }
})
</script>

<template>
  <UModal
    v-model:open="open"
    :title="detail.title"
    :description="detail.body[0]"
  >
    <template #body>
      <div
        class="space-y-4 text-sm"
        data-testid="stat-detail"
      >
        <p
          v-for="(paragraph, i) in detail.body.slice(1)"
          :key="i"
          class="text-neutral-400 leading-relaxed"
        >
          {{ paragraph }}
        </p>

        <dl class="rounded-lg bg-neutral-900/60 border border-neutral-800 divide-y divide-neutral-800/60">
          <div
            v-for="fact in detail.facts"
            :key="fact.label"
            class="flex justify-between gap-4 px-3 py-2"
          >
            <dt class="text-neutral-400">
              {{ fact.label }}
            </dt>
            <dd class="font-mono text-neutral-200 text-right">
              {{ fact.value }}
            </dd>
          </div>
        </dl>

        <FlameoutWinRateSparkline
          v-if="detail.winRate?.length"
          :points="detail.winRate"
        />

        <div
          v-if="detail.rounds.length"
          class="space-y-1.5"
        >
          <div class="text-[10px] text-neutral-400 uppercase tracking-wider font-medium">
            {{ detail.roundsLabel }}
          </div>
          <div
            class="rounded-lg border border-neutral-800 overflow-auto max-h-64"
            tabindex="0"
            role="region"
            :aria-label="detail.roundsLabel"
          >
            <table class="w-full text-xs">
              <thead class="bg-neutral-900 sticky top-0">
                <tr class="text-neutral-400 uppercase tracking-wider text-[10px]">
                  <th class="px-2 py-1.5 text-left">
                    Round
                  </th>
                  <th class="px-2 py-1.5 text-right">
                    Crash
                  </th>
                  <th class="px-2 py-1.5 text-right">
                    Bet
                  </th>
                  <th class="px-2 py-1.5 text-right">
                    Cashout
                  </th>
                  <th class="px-2 py-1.5 text-right">
                    Profit
                  </th>
                  <th class="px-2 py-1.5 text-right">
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-800/50">
                <tr
                  v-for="round in detail.rounds"
                  :key="round.id"
                >
                  <td class="px-2 py-1.5 text-neutral-400 font-mono">
                    #{{ round.id }}
                  </td>
                  <td class="px-2 py-1.5 text-right font-mono text-amber-400">
                    {{ formatMultiplier(round.crashPoint) }}
                  </td>
                  <td class="px-2 py-1.5 text-right font-mono text-neutral-300">
                    {{ formatCents(round.bet) }}
                  </td>
                  <td
                    class="px-2 py-1.5 text-right font-mono"
                    :class="round.cashoutMultiplier ? 'text-emerald-400' : 'text-neutral-400'"
                  >
                    {{ round.cashoutMultiplier ? formatMultiplier(round.cashoutMultiplier) : '—' }}
                  </td>
                  <td
                    class="px-2 py-1.5 text-right font-mono"
                    :class="round.profit > 0 ? 'text-emerald-400' : round.profit < 0 ? 'text-red-400' : 'text-neutral-400'"
                  >
                    {{ round.profit >= 0 ? '+' : '' }}{{ formatCents(round.profit) }}
                  </td>
                  <td class="px-2 py-1.5 text-right font-mono text-neutral-300">
                    {{ formatCents(round.balanceAfter) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <p
          v-if="detail.note"
          class="text-xs text-neutral-400 leading-relaxed"
        >
          {{ detail.note }}
        </p>
      </div>
    </template>
  </UModal>
</template>
