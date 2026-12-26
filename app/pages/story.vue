<script setup lang="ts">
import { LISTED_GAMES } from '~/types/flameout'
import { GAME_LOOKS } from '~/utils/pixel-art'
import { GAME_STORIES } from '~/utils/game-stories'
import { gameInfo } from '~/utils/current-game'

useSeoMeta({
  title: 'The Story Behind Each Game | Flameout',
  description: 'Where crash games, hedged bets, short selling, skill slots and superstitious pigeons come from, and what each one does to the person playing.'
})

const { game } = useGameBooks()
onMounted(() => useTrophyStore().earn('story'))
const story = computed(() => GAME_STORIES[game.value])
const next = computed(() => LISTED_GAMES[(LISTED_GAMES.findIndex(mode => mode.id === game.value) + 1) % LISTED_GAMES.length]!)
</script>

<template>
  <div class="flex-1 bg-neutral-950 overflow-y-auto">
    <div
      class="max-w-4xl mx-auto px-4 py-6 space-y-8"
      :style="{ '--game': GAME_LOOKS[game].color }"
    >
      <FlameoutGamePicker page="/story" />
      <article class="grid gap-6 md:grid-cols-[1fr_300px]">
        <header class="md:col-span-2">
          <p class="game-ink text-sm font-semibold">
            {{ gameInfo(game).name }}: Story
          </p>
          <h1 class="mt-1 text-3xl font-black text-white">
            {{ story.title }}
          </h1>
        </header>
        <div class="space-y-4 leading-relaxed text-neutral-300">
          <p
            v-for="text in story.roots"
            :key="text"
          >
            {{ text }}
          </p>
          <h2 class="pt-2 text-lg font-bold text-white">
            What it does to you
          </h2>
          <p>{{ story.hook }}</p>
        </div>
        <aside class="space-y-4">
          <FlameoutGameScene
            :key="game"
            :game="game"
            class="game-edge w-full rounded-xl border-2"
          />
          <div class="game-edge rounded-xl border-2 bg-neutral-900 p-4 text-sm text-neutral-200">
            <h2 class="font-bold text-white">
              Try it in the Lab
            </h2>
            <p class="mt-1">
              {{ story.experiment }}
            </p>
            <NuxtLink
              :to="{ path: '/lab', query: { game } }"
              class="game-ink mt-2 inline-block font-bold underline"
            >
              Open the {{ gameInfo(game).name }} Lab
            </NuxtLink>
          </div>
        </aside>
      </article>
      <p class="flex flex-wrap gap-x-6 gap-y-2 border-t border-neutral-800 pt-4 text-sm">
        <NuxtLink
          :to="{ path: '/story', query: { game: next.id } }"
          replace
          class="text-amber-400 underline"
        >
          Next story: {{ next.name }}
        </NuxtLink>
        <NuxtLink
          to="/learn#history"
          class="text-amber-400 underline"
        >
          A short history of crash games
        </NuxtLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.game-ink { color: var(--game); }
.game-edge { border-color: color-mix(in srgb, var(--game) 60%, #0a0a0a); }
</style>
