<script setup lang="ts">
import { SPRITES, pixels } from '~/utils/pixel-art'
import type { SpriteName } from '~/utils/pixel-art'

/** One sprite as a standalone decorative image. */
const props = defineProps<{ name: SpriteName }>()
const rows = computed(() => SPRITES[props.name])
</script>

<template>
  <svg
    :viewBox="`0 0 ${rows[0]!.length} ${rows.length}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      v-for="run in pixels(rows)"
      :key="`${run.x}-${run.y}`"
      :x="run.x"
      :y="run.y"
      :width="run.width"
      height="1"
      :fill="run.fill"
    />
  </svg>
</template>
