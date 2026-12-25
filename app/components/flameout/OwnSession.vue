<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import type { OwnGame } from '~/types/flameout'
import { luckOf, ownDraws, percent, signedCents } from '~/utils/game-math'

/** The books of a game with its own session: the money, then every draw against its odds. */
const props = defineProps<{ game: OwnGame }>()
const ladder = useLadderStore()
const pigeon = usePigeonStore()

const store = computed(() => props.game === 'ladder' ? ladder : pigeon)
const played = computed(() => props.game === 'ladder' ? ladder.runs : pigeon.flights)
const words = computed(() => props.game === 'ladder'
  ? { rounds: 'Runs', step: 'Ball', passed: 'Green' }
  : { rounds: 'Flights', step: 'Fountain', passed: 'Got past' })

const cards = computed(() => {
  // A bet still riding is neither won nor lost, so it waits
  const { returned, bet, phase } = store.value
  const wagered = store.value.wagered - (phase === 'climbing' || phase === 'flying' ? bet : 0)
  const wins = store.value.history.filter(round => round.payout > round.bet).length
  const net = returned - wagered
  return [
    { label: words.value.rounds, value: played.value.toLocaleString('en-US') },
    { label: 'Ended ahead', value: store.value.history.length ? percent(wins / store.value.history.length) : '—' },
    { label: 'Total bet', value: formatCents(wagered) },
    { label: 'Paid back', value: wagered ? percent(returned / wagered) : '—' },
    { label: 'Net', value: signedCents(net), tone: net >= 0 ? 'text-emerald-400' : 'text-red-400' }
  ]
})

const steps = computed(() => {
  const draws = ownDraws(props.game, store.value.history)
  const last = Math.max(-1, ...draws.map(draw => draw.step))
  return Array.from({ length: last + 1 }, (_, step) => {
    const luck = luckOf(draws.filter(draw => draw.step === step))
    return { step: step + 1, ...luck }
  })
})
</script>

<template>
  <div class="space-y-6">
    <dl class="grid grid-cols-2 gap-3 md:grid-cols-5">
      <div
        v-for="card in cards"
        :key="card.label"
        class="rounded-lg border border-neutral-800 bg-neutral-900/80 p-4"
      >
        <dt class="text-xs text-neutral-400">
          {{ card.label }}
        </dt>
        <dd
          class="mt-1 font-mono text-lg font-bold"
          :class="card.tone ?? 'text-neutral-200'"
        >
          {{ card.value }}
        </dd>
      </div>
    </dl>
    <p
      v-if="game === 'ladder'"
      class="text-sm text-neutral-300"
    >
      The house edge has cost you {{ formatCents(Math.round(ladder.edgeCost)) }} on average, and your choices
      {{ formatCents(Math.round(ladder.choiceCost)) }} more. Perfect play makes the second number zero.
    </p>

    <section
      v-if="steps.length"
      class="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5"
    >
      <h2 class="font-semibold text-neutral-200">
        {{ words.step }} by {{ words.step.toLowerCase() }}
      </h2>
      <p class="mt-1 text-xs text-neutral-400">
        Bars are what happened. The white line is the chance you had. They close in on each other as you play more.
      </p>
      <table class="mt-3 w-full text-sm">
        <thead class="text-left text-xs text-neutral-400">
          <tr>
            <th class="w-16 py-1 font-normal">
              {{ words.step }}
            </th>
            <th class="font-normal">
              {{ words.passed }}
            </th>
            <th class="w-24 text-right font-normal">
              You
            </th>
            <th class="w-16 text-right font-normal">
              Chance
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in steps"
            :key="row.step"
          >
            <th class="py-1 text-left font-mono font-normal text-neutral-300">
              {{ row.step }}
            </th>
            <td>
              <div
                class="relative h-3 rounded-sm bg-neutral-800"
                aria-hidden="true"
              >
                <div
                  class="h-full rounded-sm bg-amber-600"
                  :style="{ width: `${row.hits / row.tries * 100}%` }"
                />
                <div
                  class="absolute -inset-y-0.5 w-0.5 bg-white"
                  :style="{ left: `${row.expected / row.tries * 100}%` }"
                />
              </div>
            </td>
            <td class="text-right font-mono text-neutral-200">
              {{ row.hits }} of {{ row.tries }}
            </td>
            <td class="text-right font-mono text-neutral-400">
              {{ percent(row.expected / row.tries, 0) }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>
