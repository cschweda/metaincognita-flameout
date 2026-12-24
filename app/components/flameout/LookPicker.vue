<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useVisualTheme } from '~/composables/useVisualTheme'
import { VISUAL_THEMES } from '~/visual-themes'
import type { VisualTheme, VisualThemeId } from '~/visual-themes'

/** One tile per look. Each picture is drawn by the look itself, held still. */
defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ pick: [id: VisualThemeId] }>()
const { themeId, setTheme } = useVisualTheme()

const W = 320
const H = 160
const canvases = ref<HTMLCanvasElement[]>([])

function paint(canvas: HTMLCanvasElement, theme: VisualTheme) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const backdrop = theme.createBackdrop()
  backdrop.resize(W, H, 1)
  backdrop.draw(ctx, W, H, {
    multiplier: 1.5, phase: 'RUNNING', cashedOut: false, won: false, approach: 0, globalTime: 0, drift: false, reducedMotion: true
  })
  const color = theme.curveColor(1.5)
  for (const pass of theme.curve) {
    ctx.beginPath()
    ctx.moveTo(24, H - 22)
    ctx.quadraticCurveTo(150, H - 30, 236, 50)
    ctx.lineWidth = pass.width
    ctx.lineCap = pass.dash ? 'butt' : 'round'
    ctx.setLineDash(pass.dash ? [...pass.dash] : [])
    ctx.globalAlpha = pass.alpha
    ctx.strokeStyle = pass.color ?? color
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.globalAlpha = 1
  theme.drawFlyer(ctx, 240, 46, -0.75, color, 2, true, 0)
}

onMounted(() => {
  canvases.value.forEach((canvas) => {
    const theme = VISUAL_THEMES.find(t => t.id === canvas.dataset.look)
    if (theme) paint(canvas, theme)
  })
})

function pick(id: VisualThemeId) {
  setTheme(id)
  emit('pick', id)
}
</script>

<template>
  <div
    role="group"
    aria-label="Look"
    class="looks"
    :class="{ compact }"
  >
    <button
      v-for="look in VISUAL_THEMES"
      :key="look.id"
      type="button"
      :aria-pressed="themeId === look.id"
      @click="pick(look.id)"
    >
      <canvas
        ref="canvases"
        :data-look="look.id"
        :width="W"
        :height="H"
        aria-hidden="true"
      />
      <span>{{ look.name }}</span>
    </button>
  </div>
</template>

<style scoped>
.looks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
button { overflow: hidden; border: 3px solid #41299a; border-radius: 6px; background: #140a37; color: #e4dcff; font-size: 0.8rem; font-weight: 800; cursor: pointer; }
button:hover { border-color: #b99bff; }
button[aria-pressed='true'] { border-color: #ffd23f; color: #ffd23f; }
button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
canvas { display: block; width: 100%; height: auto; }
span { display: block; padding: 0.35rem 0.25rem; }
.compact { display: flex; flex-wrap: wrap; }
.compact button { display: flex; align-items: center; }
.compact canvas { width: 60px; }
.compact span { padding: 0.35rem 0.5rem; }
/* All of them on one line under the demo picture */
@media (min-width: 1024px) {
  .compact { gap: 0.3rem; }
  .compact button { font-size: 0.7rem; }
  .compact canvas { width: 36px; }
  .compact span { padding: 0.15rem 0.35rem; }
}
</style>
