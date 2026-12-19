<script setup lang="ts">
import type { WinRatePoint } from '~/utils/flameout-stat-details'

/**
 * Running win rate, round by round: a line for the rate, and under it one
 * tick per round — up and green for a win, down and red for a loss, so the
 * result never rests on colour alone. Hover or use the arrow keys to read
 * any round.
 */
const props = defineProps<{ points: WinRatePoint[] }>()

const LINE_H = 64
const TICK_H = 20
const PAD = 4

const count = computed(() => props.points.length)
const step = computed(() => 100 / Math.max(1, count.value))
const x = (i: number) => (i + 0.5) * step.value
const y = (rate: number) => PAD + (1 - rate) * (LINE_H - 2 * PAD)

const linePoints = computed(() => props.points.map((p, i) => `${x(i).toFixed(3)},${y(p.rate).toFixed(2)}`).join(' '))
// Leave a gap between ticks while there is room for one
const tickWidth = computed(() => (count.value <= 80 ? step.value * 0.7 : step.value))

const active = ref<number | null>(null)
const shown = computed(() => (active.value === null ? null : props.points[active.value] ?? null))
const last = computed(() => props.points[count.value - 1] ?? null)

function percent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`
}

function onMove(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  if (box.width === 0 || count.value === 0) return
  const i = Math.floor(((event.clientX - box.left) / box.width) * count.value)
  active.value = Math.min(count.value - 1, Math.max(0, i))
}

function onKey(event: KeyboardEvent) {
  if (count.value === 0) return
  const from = active.value ?? count.value - 1
  if (event.key === 'ArrowLeft') active.value = Math.max(0, from - 1)
  else if (event.key === 'ArrowRight') active.value = Math.min(count.value - 1, from + 1)
  else if (event.key === 'Home') active.value = 0
  else if (event.key === 'End') active.value = count.value - 1
  else return
  event.preventDefault()
}

const summary = computed(() => last.value
  ? `Win rate after each of ${count.value} rounds, now ${percent(last.value.rate)}. Use the left and right arrow keys to read each round.`
  : 'No rounds yet')
</script>

<template>
  <div
    v-if="count > 0"
    class="space-y-1.5"
    data-testid="win-rate-sparkline"
  >
    <div class="flex items-baseline justify-between gap-3">
      <div class="text-[10px] text-neutral-400 uppercase tracking-wider font-medium">
        Win rate, round by round
      </div>
      <div class="flex items-center gap-3 text-[10px] text-neutral-400">
        <span class="flex items-center gap-1"><span class="inline-block w-1.5 h-2 rounded-sm bg-emerald-400 -translate-y-0.5" />Won</span>
        <span class="flex items-center gap-1"><span class="inline-block w-1.5 h-2 rounded-sm bg-red-400 translate-y-0.5" />Lost</span>
      </div>
    </div>

    <div class="flex gap-2">
      <!-- Scale for the line; the tick strip below it has none -->
      <div
        class="flex flex-col justify-between text-[10px] font-mono text-neutral-400 text-right w-8 shrink-0"
        :style="{ height: `${LINE_H}px` }"
        aria-hidden="true"
      >
        <span>100%</span>
        <span>50%</span>
        <span>0%</span>
      </div>

      <div
        class="relative flex-1 min-w-0 rounded cursor-crosshair focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        tabindex="0"
        role="img"
        :aria-label="summary"
        @mousemove="onMove"
        @mouseleave="active = null"
        @blur="active = null"
        @keydown="onKey"
      >
        <svg
          class="block w-full"
          :height="LINE_H"
          :viewBox="`0 0 100 ${LINE_H}`"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            v-for="rate in [1, 0.5, 0]"
            :key="rate"
            x1="0"
            x2="100"
            :y1="y(rate)"
            :y2="y(rate)"
            class="stroke-neutral-800"
            stroke-width="1"
            :stroke-dasharray="rate === 0.5 ? '3 3' : undefined"
            vector-effect="non-scaling-stroke"
          />
          <polyline
            v-if="count > 1"
            :points="linePoints"
            fill="none"
            class="stroke-neutral-200"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>

        <svg
          class="block w-full mt-1"
          :height="TICK_H"
          :viewBox="`0 0 100 ${TICK_H}`"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect
            v-for="(point, i) in points"
            :key="point.id"
            :x="x(i) - tickWidth / 2"
            :y="point.won ? 0 : TICK_H / 2 + 1"
            :width="tickWidth"
            :height="TICK_H / 2 - 1"
            :class="point.won ? 'fill-emerald-400' : 'fill-red-400'"
          />
        </svg>

        <!-- Marker for the round being read (or the latest one) -->
        <template v-if="shown || last">
          <div
            v-if="shown"
            class="absolute inset-y-0 w-px bg-neutral-500 pointer-events-none"
            :style="{ left: `${x(active!)}%` }"
          />
          <div
            class="absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-neutral-100 ring-2 ring-neutral-900 pointer-events-none"
            :style="{ left: `${x(active ?? count - 1)}%`, top: `${y((shown ?? last!).rate)}px` }"
          />
        </template>
      </div>
    </div>

    <p
      class="text-xs text-neutral-400 pl-10"
      aria-live="polite"
    >
      <template v-if="shown">
        After round #{{ shown.id }} ({{ shown.won ? 'won' : 'lost' }}):
        <span class="font-mono text-neutral-200">{{ percent(shown.rate) }}</span>
      </template>
      <template v-else-if="last">
        Now, after {{ count }} {{ count === 1 ? 'round' : 'rounds' }}:
        <span class="font-mono text-neutral-200">{{ percent(last.rate) }}</span>
      </template>
    </p>
  </div>
</template>
