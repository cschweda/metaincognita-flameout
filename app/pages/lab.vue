<script setup lang="ts">
import { gameInfo } from '~/utils/current-game'

useSeoMeta({
  title: 'Sim Lab | Flameout',
  description: 'Play 1,000 sessions of any Flameout game in seconds. Compare two plans on the same luck, see how often each goes bust, and check the result against the exact odds.'
})

const { game, edge } = useGameBooks()
</script>

<template>
  <div class="flex-1 bg-neutral-950 overflow-y-auto">
    <div class="max-w-4xl mx-auto px-4 py-6 space-y-8">
      <FlameoutGamePicker page="/lab" />
      <div>
        <h1 class="text-2xl font-bold text-neutral-200">
          {{ gameInfo(game).name }}: Sim Lab
        </h1>
        <p class="mt-1 text-sm text-neutral-400">
          Two players, two plans, 1,000 sessions each on exactly the same luck. It runs the game's own rules, only faster.
        </p>
      </div>
      <FlameoutSimLab
        :key="game"
        :game="game"
        :session-edge="edge"
      />
      <FlameoutStrategyLab v-if="game === 'classic'" />
    </div>
  </div>
</template>
