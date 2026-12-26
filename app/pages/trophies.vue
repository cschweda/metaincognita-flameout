<script setup lang="ts">
import { TROPHIES } from '~/utils/trophies'

useSeoMeta({
  title: 'Trophies | Flameout',
  description: 'Eleven trophies for trying the games and learning the math. None needs a bigger bet, a long session or a big win.'
})

const trophies = useTrophyStore()
const asking = ref(false)
function clear(): void {
  trophies.clearAll()
  asking.value = false
}
</script>

<template>
  <div class="flex-1 bg-neutral-950 text-white overflow-y-auto">
    <div class="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 class="text-2xl font-bold">
          Trophies: {{ trophies.earned.length }} of {{ TROPHIES.length }}
        </h1>
        <p class="mt-1 text-sm text-neutral-300">
          Every trophy is for trying or learning something. None needs a bigger bet, a long session or a big win.
        </p>
      </div>
      <ul class="grid gap-3 sm:grid-cols-2">
        <li
          v-for="t in TROPHIES"
          :key="t.id"
          class="flex items-center gap-4 rounded-lg border px-4 py-3"
          :class="trophies.earned.includes(t.id) ? 'border-amber-400/60 bg-amber-400/10' : 'border-neutral-700 bg-neutral-900'"
          data-test="trophy"
        >
          <TrophyCup
            :tier="t.tier"
            class="w-12 shrink-0"
            :class="{ 'grayscale opacity-40': !trophies.earned.includes(t.id) }"
          />
          <div>
            <h2 class="font-bold">
              {{ t.name }}
            </h2>
            <p class="text-sm text-neutral-300">
              {{ t.how }}
            </p>
            <p class="text-xs text-neutral-400">
              {{ t.tier[0]!.toUpperCase() + t.tier.slice(1) }}, {{ trophies.earned.includes(t.id) ? 'earned' : 'not earned yet' }}
            </p>
          </div>
        </li>
      </ul>
      <div
        v-if="trophies.earned.length > 0"
        class="flex items-center gap-2 text-sm"
      >
        <UButton
          v-if="!asking"
          variant="ghost"
          color="neutral"
          @click="asking = true"
        >
          Clear trophies
        </UButton>
        <template v-else>
          <span>Clear them all? This can't be undone.</span>
          <UButton
            color="error"
            data-test="clear-trophies"
            @click="clear"
          >
            Clear
          </UButton>
          <UButton
            variant="ghost"
            color="neutral"
            @click="asking = false"
          >
            Keep
          </UButton>
        </template>
      </div>
    </div>
  </div>
</template>
