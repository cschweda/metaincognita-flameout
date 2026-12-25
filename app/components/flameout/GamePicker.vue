<script setup lang="ts">
import { LISTED_GAMES } from '~/types/flameout'
import { GAME_LOOKS } from '~/utils/pixel-art'
import { currentGame } from '~/utils/current-game'

/** The same page, for another game. */
defineProps<{ page: string }>()
</script>

<template>
  <nav
    aria-label="Choose a game"
    class="grid grid-cols-4 gap-2 sm:grid-cols-7"
  >
    <NuxtLink
      v-for="mode in LISTED_GAMES"
      :key="mode.id"
      :to="{ path: page, query: { game: mode.id } }"
      replace
      class="tile"
      :style="{ '--game': GAME_LOOKS[mode.id].color }"
      :aria-current="currentGame === mode.id ? 'page' : undefined"
    >
      <FlameoutPixelSprite
        :name="GAME_LOOKS[mode.id].sprite"
        class="h-7 w-10"
      />
      {{ mode.name }}
    </NuxtLink>
  </nav>
</template>

<style scoped>
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 0.25rem;
  border: 2px solid #333;
  border-radius: 10px;
  background: #151515;
  color: #d4d4d4;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.15;
  text-align: center;
}
.tile:hover { border-color: var(--game); }
.tile[aria-current] { border-color: var(--game); background: color-mix(in srgb, var(--game) 16%, #0a0a0a); color: #fff; }
.tile:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
</style>
