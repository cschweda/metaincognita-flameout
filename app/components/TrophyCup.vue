<!-- app/components/AppTrophyCup.vue -->
<script setup lang="ts">
import type { Tier } from '~/utils/trophies'

defineProps<{ tier: Tier }>()
const METAL: Record<Tier, [string, string]> = {
  bronze: ['#d98a4e', '#8a4a1e'],
  silver: ['#e6edf2', '#8796a3'],
  gold: ['#ffd84a', '#c08a00'],
  platinum: ['#b8f4ff', '#4aa6c4']
}
</script>

<template>
  <svg
    viewBox="0 0 48 52"
    aria-hidden="true"
  >
    <path
      d="M10 8H3c0 12 4 17 11 18M38 8h7c0 12-4 17-11 18"
      fill="none"
      :stroke="METAL[tier][1]"
      stroke-width="4"
    />
    <path
      d="M9 3h30c0 18-4 28-15 30C13 31 9 21 9 3z"
      :fill="METAL[tier][0]"
    />
    <path
      d="M27 3h12c0 18-4 28-15 30 6-6 5-18 3-30zM21 32h6v9h9v8H12v-8h9z"
      :fill="METAL[tier][1]"
    />
  </svg>
</template>
