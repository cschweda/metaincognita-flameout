<script setup lang="ts">
import { formatCents } from '~/types/flameout'
import { probabilityOfReaching } from '~/utils/flameout-math'
import { gameMath, luckOf, luckWords, ownDraws, signedCents } from '~/utils/game-math'
import { gameInfo } from '~/utils/current-game'

useSeoMeta({
  title: 'Stats & Exact Odds | Flameout',
  description: 'The exact odds of every Flameout game, and your own session set against them: what it cost, what it should have cost, and how much was luck.'
})

const { game, crash, ownKey, ownStore, hasCrash, otherCrash, edge } = useGameBooks()

const table = computed(() => gameMath(game.value, edge.value))

const played = computed(() => ownStore.value
  ? ownStore.value.wagered > 0
  : hasCrash.value && crash.bankroll.roundsPlayed > 0)

// Settled money only: a bet still riding is neither won nor lost
const money = computed(() => {
  if (ownStore.value) {
    const { wagered, returned } = ownStore.value
    const riding = ownStore.value.phase === 'climbing' || ownStore.value.phase === 'flying' ? ownStore.value.bet : 0
    const cost = 'edgeCost' in ownStore.value ? ownStore.value.edgeCost + ownStore.value.choiceCost : wagered * edge.value / 100
    return { cost, net: returned - wagered + riding }
  }
  const { totalWagered, totalReturned } = crash.bankroll
  return { cost: totalWagered * edge.value / 100, net: totalReturned - totalWagered }
})

const luck = computed(() => {
  if (ownKey.value && ownStore.value) {
    const draws = luckOf(ownDraws(ownKey.value, ownStore.value.history))
    return { ...draws, what: ownKey.value === 'ladder' ? 'balls were green' : 'fountains let you past' }
  }
  const chance = probabilityOfReaching(2, edge.value)
  return { ...luckOf(crash.roundHistory.map(round => ({ chance, hit: round.crashPoint >= 2 }))), what: 'flights reached 2×' }
})
</script>

<template>
  <div class="flex-1 bg-neutral-950 overflow-y-auto">
    <div class="max-w-4xl mx-auto px-4 py-6 space-y-8">
      <FlameoutGamePicker page="/stats" />
      <h1 class="text-2xl font-bold text-neutral-200">
        {{ gameInfo(game).name }}: Stats
      </h1>

      <section
        aria-labelledby="yours"
        class="space-y-6"
      >
        <h2
          id="yours"
          class="text-lg font-bold text-neutral-200"
        >
          Your session
        </h2>
        <FlameoutNoSession
          v-if="!played"
          :other="otherCrash"
          page="/stats"
        />
        <template v-else>
          <div class="grid gap-3 md:grid-cols-2">
            <div class="rounded-xl border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-neutral-300">
              <h3 class="font-semibold text-white">
                The price, and the luck
              </h3>
              <p class="mt-2">
                What you bet should have cost about <strong class="font-mono text-white">{{ formatCents(Math.round(money.cost)) }}</strong>.
                You are at <strong class="font-mono text-white">{{ signedCents(money.net) }}</strong>.
                The difference, <strong class="font-mono text-white">{{ signedCents(Math.round(money.net + money.cost)) }}</strong>, is luck.
              </p>
            </div>
            <div class="rounded-xl border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-neutral-300">
              <h3 class="font-semibold text-white">
                How lucky?
              </h3>
              <p class="mt-2">
                <strong class="font-mono text-white">{{ luck.hits }}</strong> of {{ luck.tries }} {{ luck.what }}.
                Chance says {{ luck.expected.toFixed(1) }}, give or take {{ luck.spread.toFixed(1) }}.
                {{ luckWords(luck) }}
              </p>
            </div>
          </div>
          <FlameoutOwnSession
            v-if="ownKey"
            :game="ownKey"
          />
          <FlameoutCrashSession v-else />
        </template>
      </section>

      <section
        aria-labelledby="math"
        class="space-y-3"
      >
        <h2
          id="math"
          class="text-lg font-bold text-neutral-200"
        >
          The exact math, at a {{ edge }}% house edge
        </h2>
        <p class="text-sm text-neutral-300">
          {{ table.lead }}
        </p>
        <div
          class="overflow-x-auto rounded-xl border border-neutral-800 focus-visible:outline-2 focus-visible:outline-amber-500"
          role="region"
          aria-labelledby="math"
          tabindex="0"
        >
          <table class="w-full text-xs sm:text-sm">
            <thead class="bg-neutral-900/80 text-neutral-400">
              <tr>
                <th
                  v-for="(heading, i) in table.head"
                  :key="heading"
                  scope="col"
                  class="px-2 py-2.5 font-medium sm:px-4"
                  :class="i ? 'text-right' : 'text-left'"
                >
                  {{ heading }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-800/50">
              <tr
                v-for="(row, r) in table.rows"
                :key="row[0]"
                :class="r === table.best ? 'bg-emerald-500/15' : ''"
              >
                <component
                  :is="i ? 'td' : 'th'"
                  v-for="(cell, i) in row"
                  :key="i"
                  class="px-2 py-2 sm:px-4"
                  :class="i ? 'text-right font-mono text-neutral-300' : 'text-left font-medium text-neutral-200'"
                >
                  {{ cell }}<span
                    v-if="!i && r === table.best"
                    class="ml-2 text-xs text-emerald-300"
                  >best</span>
                </component>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-sm text-neutral-300">
          {{ table.note }}
        </p>
        <p class="text-sm">
          <NuxtLink
            :to="{ path: '/lab', query: { game } }"
            class="text-amber-400 underline"
          >
            Test it over 1,000 sessions in the Lab
          </NuxtLink>
        </p>
      </section>
    </div>
  </div>
</template>
