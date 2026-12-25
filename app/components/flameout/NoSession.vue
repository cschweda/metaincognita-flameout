<script setup lang="ts">
import type { GameMode } from '~/types/flameout'
import { currentGame, gameInfo } from '~/utils/current-game'

defineProps<{
  /** The crash game that the saved session belongs to instead */
  other: GameMode | null
  page: string
}>()
</script>

<template>
  <div class="rounded-xl border border-dashed border-neutral-700 px-4 py-8 text-center text-sm text-neutral-300">
    <p>
      Nothing played on {{ gameInfo(currentGame).name }} yet.
      <NuxtLink
        to="/"
        class="text-amber-400 underline"
      >Set up a game</NuxtLink>
    </p>
    <p
      v-if="other"
      class="mt-2 text-neutral-400"
    >
      The six crash games share one session, and yours is on
      <NuxtLink
        :to="{ path: page, query: { game: other } }"
        replace
        class="text-amber-400 underline"
      >{{ gameInfo(other).name }}</NuxtLink>.
    </p>
  </div>
</template>
