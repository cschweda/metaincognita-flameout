<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import { countRounds } from '~/utils/flameout-math'
import { signedCents } from '~/utils/game-math'
import { gameInfo } from '~/utils/current-game'
import type { OwnRound } from '~/utils/own-history'

useSeoMeta({
  title: 'Round History | Flameout',
  description: 'Every round of your session in each Flameout game: bets, results, and the running balance.'
})

const { game, crash, ownKey, ownStore, hasCrash, otherCrash } = useGameBooks()

const rounds = computed(() => ownKey.value ? [...ownStore.value?.history ?? []].reverse() : [])
const recorded = computed(() => ownKey.value ? rounds.value.length : hasCrash.value ? crash.roundHistory.length : 0)

function ending(round: OwnRound): string {
  if (ownKey.value === 'ladder') return round.lost ? `Red ball after rung ${round.steps}` : `Cashed out on rung ${round.steps}`
  return `${round.lost ? `Soaked at fountain ${round.steps + 1}` : `Landed after ${round.steps}`}${round.weather ? `, ${round.weather}` : ''}`
}
</script>

<template>
  <div class="flex-1 bg-neutral-950 overflow-y-auto">
    <div class="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <FlameoutGamePicker page="/history" />
      <div>
        <h1 class="text-2xl font-bold text-neutral-200">
          {{ gameInfo(game).name }}: History
        </h1>
        <p class="text-neutral-400 text-sm mt-1">
          {{ countRounds(recorded) }} recorded, newest first
        </p>
      </div>

      <FlameoutNoSession
        v-if="!recorded"
        :other="otherCrash"
        page="/history"
      />
      <div
        v-else
        class="rounded-xl border border-neutral-800 overflow-x-auto focus-visible:outline-2 focus-visible:outline-amber-500"
        role="region"
        aria-label="Round history"
        tabindex="0"
      >
        <FlameoutCrashHistory v-if="hasCrash" />
        <table
          v-else
          class="w-full text-xs sm:text-sm"
        >
          <thead class="bg-neutral-900/80">
            <tr class="text-neutral-400 text-xs uppercase sm:tracking-wider">
              <th class="px-2 sm:px-4 py-2.5 text-left">
                #
              </th>
              <th class="px-2 sm:px-4 py-2.5 text-left">
                How it ended
              </th>
              <th
                v-for="heading in ['Bet', 'Profit', 'Balance']"
                :key="heading"
                class="px-2 sm:px-4 py-2.5 text-right"
              >
                {{ heading }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-800/50">
            <tr
              v-for="round in rounds"
              :key="round.id"
              class="hover:bg-neutral-900/40"
            >
              <td class="px-2 sm:px-4 py-2 text-neutral-400 font-mono text-xs">
                {{ round.id }}
              </td>
              <td class="px-2 sm:px-4 py-2 text-neutral-200">
                {{ ending(round) }}
              </td>
              <td class="px-2 sm:px-4 py-2 text-right text-neutral-300 font-mono">
                {{ formatCents(round.bet) }}
              </td>
              <td
                class="px-2 sm:px-4 py-2 text-right font-mono"
                :class="round.payout > round.bet ? 'text-emerald-400' : round.payout < round.bet ? 'text-red-400' : 'text-neutral-400'"
              >
                {{ signedCents(round.payout - round.bet) }}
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
