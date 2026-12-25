<script setup lang="ts">
import { createPigeonScene } from '~/fountain-pigeon/scene'
import type { PigeonScene } from '~/fountain-pigeon/scene'

/** Draws whatever `view` returns, every frame. Decoration only: the page says it all in words. */
const props = defineProps<{ view: () => PigeonScene }>()

const canvas = ref<HTMLCanvasElement | null>(null)

onMounted(() => {
  const element = canvas.value!
  const ctx = element.getContext('2d')
  if (!ctx) return
  const scene = createPigeonScene()
  let [w, h] = [0, 0]
  let frame = 0

  const observer = new ResizeObserver(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    [w, h] = [element.clientWidth, element.clientHeight]
    if (!w || !h) return
    element.width = Math.round(w * dpr)
    element.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    scene.resize(w, h, dpr)
  })
  observer.observe(element)

  const loop = () => {
    if (w && h) scene.draw(ctx, w, h, props.view())
    frame = requestAnimationFrame(loop)
  }
  loop()
  onUnmounted(() => {
    cancelAnimationFrame(frame)
    observer.disconnect()
  })
})
</script>

<template>
  <canvas
    ref="canvas"
    aria-hidden="true"
  />
</template>
