<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import type { SessionSample, SystemOdds } from '~/types/flameout'
import { STRATEGY_OPTIONS } from '~/composables/useFlameoutStrategy'
import { formatShare } from '~/utils/flameout-math'

const props = defineProps<{
  sample: SessionSample
  /** What the sample was run with, not what the form says now. */
  rounds: number
  bankrollCents: number
}>()

// Red and green are for the outcome here, not the system. The grey between
// them keeps the two apart for colour-blind readers, and every share is also
// printed in the table.
const OUTCOMES = [
  { key: 'busts', label: 'Went bust', color: '#dc2626' },
  { key: 'behind', label: 'Survived, not ahead', color: '#737373' },
  { key: 'ahead', label: 'Finished ahead', color: '#10b981' }
] as const

const labelFor = (system: SystemOdds) => STRATEGY_OPTIONS.find(o => o.value === system.type)!.label

const share = (count: number) => formatShare(count, props.sample.sessions)

function describe(system: SystemOdds): string {
  return OUTCOMES.map(o => `${o.label}: ${share(system[o.key])}`).join(', ')
}

function signedCents(cents: number): string {
  const rounded = Math.round(cents)
  return `${rounded > 0 ? '+' : ''}${formatCents(rounded)}`
}

// 95% margin at its widest, for a share near 50%
const marginPoints = computed(() => Math.max(1, Math.round(98 / Math.sqrt(props.sample.sessions))))

const luckiest = computed(() =>
  props.sample.systems.reduce((best, s) => s.ahead > best.ahead ? s : best))
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
      <span
        v-for="outcome in OUTCOMES"
        :key="outcome.key"
        class="flex items-center gap-1.5"
      >
        <span
          class="w-2.5 h-2.5 rounded-sm inline-block"
          :style="{ backgroundColor: outcome.color }"
          aria-hidden="true"
        />
        {{ outcome.label }}
      </span>
    </div>

    <div
      class="rounded-lg border border-neutral-800 overflow-x-auto focus-visible:outline-2 focus-visible:outline-amber-500"
      role="region"
      aria-label="Odds by betting system"
      tabindex="0"
    >
      <table class="w-full text-xs">
        <thead class="bg-neutral-900/80">
          <tr class="text-neutral-400 uppercase sm:tracking-wider">
            <th class="px-2 sm:px-3 py-2 text-left">
              System
            </th>
            <th class="px-2 sm:px-3 py-2 text-left w-2/5 min-w-20">
              Outcomes
            </th>
            <th class="px-2 sm:px-3 py-2 text-right">
              Bust
            </th>
            <th class="px-2 sm:px-3 py-2 text-right">
              Ahead
            </th>
            <th
              class="px-2 sm:px-3 py-2 text-right"
              title="Half the sessions ended with more than this, half with less"
            >
              Median end
            </th>
            <th
              class="px-2 sm:px-3 py-2 text-right"
              title="Average profit or loss per session, busts included"
            >
              Average P/L
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-800/50">
          <tr
            v-for="system in sample.systems"
            :key="system.type"
            class="hover:bg-neutral-900/40"
          >
            <td class="px-2 sm:px-3 py-2.5 text-neutral-300 whitespace-nowrap">
              {{ labelFor(system) }}
            </td>
            <td class="px-2 sm:px-3 py-2.5">
              <div
                class="flex gap-0.5 h-3"
                role="img"
                :aria-label="describe(system)"
              >
                <template
                  v-for="outcome in OUTCOMES"
                  :key="outcome.key"
                >
                  <div
                    v-if="system[outcome.key] > 0"
                    class="h-full rounded-sm min-w-0.5"
                    :style="{ flex: `${system[outcome.key]} 1 0`, backgroundColor: outcome.color }"
                    :title="`${outcome.label}: ${share(system[outcome.key])}`"
                  />
                </template>
              </div>
            </td>
            <td class="px-2 sm:px-3 py-2.5 text-right font-mono text-neutral-200">
              {{ share(system.busts) }}
            </td>
            <td class="px-2 sm:px-3 py-2.5 text-right font-mono text-neutral-200">
              {{ share(system.ahead) }}
            </td>
            <td class="px-2 sm:px-3 py-2.5 text-right font-mono text-neutral-400">
              {{ formatCents(Math.round(system.medianFinalBalance)) }}
            </td>
            <td
              class="px-2 sm:px-3 py-2.5 text-right font-mono"
              :class="system.averageResult < 0 ? 'text-red-400' : 'text-emerald-400'"
            >
              {{ signedCents(system.averageResult) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="text-xs text-neutral-400 leading-relaxed">
      <template v-if="luckiest.averageResult >= 0">
        {{ labelFor(luckiest) }} finished ahead in {{ share(luckiest.ahead) }} of these sessions and is
        up on average. That is luck that hasn't averaged out yet, not an edge: try more rounds or
        another seed.
      </template>
      <template v-else-if="luckiest.ahead * 2 > sample.sessions">
        {{ labelFor(luckiest) }} finished ahead in
        <strong class="text-neutral-200">{{ share(luckiest.ahead) }}</strong> of sessions and still
        lost <strong class="text-neutral-200">{{ formatCents(Math.round(-luckiest.averageResult)) }}</strong>
        on average. Its losing sessions lost more than its winning ones won. A system that usually
        wins is not the same as one that makes money.
      </template>
      <template v-else-if="luckiest.ahead === 0">
        Not one session finished ahead.
      </template>
      <template v-else-if="sample.systems.length === 1">
        {{ labelFor(luckiest) }} finished ahead in {{ share(luckiest.ahead) }} of sessions.
      </template>
      <template v-else>
        {{ labelFor(luckiest) }} did best, finishing ahead in {{ share(luckiest.ahead) }} of
        sessions.
      </template>
      Each session starts with {{ formatCents(bankrollCents) }} and plays up to
      {{ rounds.toLocaleString() }} rounds. With {{ sample.sessions.toLocaleString() }} sessions,
      the percentages are good to about ±{{ marginPoints }} points.
    </p>
  </div>
</template>
