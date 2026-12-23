<script setup lang="ts">
import type { GameChoice } from '~/types/flameout'
import { SPRITES, pixels } from '~/utils/pixel-art'
import type { SpriteName } from '~/utils/pixel-art'

/**
 * The demo on the setup screen: a few seconds of the chosen game, then it
 * holds its last frame. Every animation is written as "from", so the plain
 * markup is that last frame, which is also what reduced motion shows.
 */
defineProps<{ game: GameChoice }>()

const WIDTH = 160
const HEIGHT = 90

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 47 + 11) % WIDTH,
  y: (i * 29 + 5) % 74,
  fill: i % 5 === 0 ? '#fff6dc' : '#5a4b96'
}))

// The flight: x moves steadily and y with the square of time, which is what
// the jet's own easing curves produce, so it stays on its trail.
const TRAIL = Array.from({ length: 45 }, (_, i) => {
  const t = i / 44
  return { x: Math.round(8 + t * 116), y: Math.round(78 - t * t * 56), delay: `${(t * 2.4).toFixed(2)}s` }
})

const RUNGS = [70, 58, 46, 34, 22]
const REELS: { x: number, stop: SpriteName, delay: string }[] = [
  { x: 35, stop: 'seven', delay: '1.2s' },
  { x: 71, stop: 'seven', delay: '1.8s' },
  { x: 107, stop: 'cherry', delay: '2.6s' }
]

const sprite = (name: SpriteName, recolor?: Record<string, string>) => pixels(SPRITES[name], recolor)
</script>

<template>
  <svg
    :key="game"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="xMidYMid slice"
    shape-rendering="crispEdges"
    aria-hidden="true"
    class="scene"
  >
    <defs>
      <g
        v-for="name in (['jet', 'burst', 'coin', 'crate', 'seven', 'cherry'] as const)"
        :id="`px-${name}`"
        :key="name"
      >
        <rect
          v-for="run in sprite(name)"
          :key="`${run.x}-${run.y}`"
          :x="run.x"
          :y="run.y"
          :width="run.width"
          height="1"
          :fill="run.fill"
        />
      </g>
      <g
        v-for="ball in [{ id: 'green', color: '#7be04e' }, { id: 'red', color: '#ff4f5e' }]"
        :id="`px-${ball.id}`"
        :key="ball.id"
      >
        <rect
          v-for="run in sprite('ball', { x: ball.color })"
          :key="`${run.x}-${run.y}`"
          :x="run.x"
          :y="run.y"
          :width="run.width"
          height="1"
          :fill="run.fill"
        />
      </g>
    </defs>

    <rect
      :width="WIDTH"
      :height="HEIGHT"
      fill="#170c3a"
    />
    <rect
      v-for="star in STARS"
      :key="`${star.x}-${star.y}`"
      :x="star.x"
      :y="star.y"
      width="1"
      height="1"
      :fill="star.fill"
    />
    <rect
      y="82"
      :width="WIDTH"
      height="8"
      fill="#2c1a63"
    />
    <rect
      y="82"
      :width="WIDTH"
      height="1"
      fill="#5a4b96"
    />

    <!-- Every game that flies -->
    <g v-if="game !== 'ladder' && game !== 'jackpot' && game !== 'predictor'">
      <template v-if="game === 'short'">
        <rect
          v-for="i in 20"
          :key="i"
          :x="(i - 1) * 8"
          y="22"
          width="4"
          height="1"
          fill="#ff7285"
        />
      </template>
      <rect
        v-for="dot in (game === 'short' ? TRAIL.slice(0, 32) : TRAIL)"
        :key="dot.x"
        class="appear"
        :style="{ animationDelay: dot.delay }"
        :x="dot.x"
        :y="dot.y"
        width="3"
        height="2"
        fill="#7be04e"
      />
      <template v-if="game === 'gauntlet'">
        <use
          v-for="crate in [{ x: 40, y: 48 }, { x: 78, y: 26 }, { x: 104, y: 62 }]"
          :key="crate.x"
          href="#px-crate"
          :x="crate.x"
          :y="crate.y"
          class="drift"
        />
      </template>
      <g
        v-if="game === 'short'"
        class="appear"
        style="animation-delay: 1.72s"
      >
        <use
          href="#px-burst"
          x="86"
          y="44"
        />
      </g>
      <g
        class="fly-x"
        :class="{ doomed: game === 'short' }"
      >
        <g class="fly-y">
          <use
            href="#px-jet"
            x="124"
            y="17"
          />
        </g>
      </g>
      <use
        v-if="game === 'double'"
        href="#px-coin"
        x="66"
        y="50"
        class="pop"
        style="animation-delay: 1.3s"
      />
      <use
        v-if="game === 'double' || game === 'classic'"
        href="#px-coin"
        x="142"
        y="17"
        class="pop"
        style="animation-delay: 2.4s"
      />
    </g>

    <g v-else-if="game === 'ladder'">
      <rect
        v-for="x in [58, 100]"
        :key="x"
        :x="x"
        y="14"
        width="3"
        height="68"
        fill="#8f80cc"
      />
      <rect
        v-for="y in RUNGS"
        :key="y"
        x="58"
        :y="y"
        width="45"
        height="2"
        fill="#8f80cc"
      />
      <use
        v-for="(y, i) in RUNGS.slice(0, 4)"
        :key="y"
        href="#px-green"
        x="77"
        :y="y - 8"
        class="pop"
        :style="{ animationDelay: `${0.3 + i * 0.5}s` }"
      />
      <use
        href="#px-red"
        x="77"
        y="14"
        class="pop"
        style="animation-delay: 2.5s"
      />
    </g>

    <g v-else-if="game === 'predictor'">
      <circle
        v-for="r in [34, 23, 12]"
        :key="r"
        cx="80"
        cy="45"
        :r="r"
        fill="none"
        stroke="#b99bff"
        stroke-width="1"
      />
      <path
        d="M80 45 L80 11 L94 14 Z"
        fill="#b99bff"
        opacity="0.6"
        class="sweep"
      />
      <use
        v-for="blip in [{ id: 'green', x: 92, y: 24, d: '0.5s' }, { id: 'green', x: 56, y: 30, d: '1.1s' }, { id: 'red', x: 88, y: 56, d: '1.7s' }]"
        :key="blip.d"
        :href="`#px-${blip.id}`"
        :x="blip.x"
        :y="blip.y"
        class="pop"
        :style="{ animationDelay: blip.d }"
      />
    </g>

    <g v-else>
      <rect
        x="24"
        y="18"
        width="112"
        height="54"
        fill="#ffd23f"
      />
      <svg
        v-for="reel in REELS"
        :key="reel.x"
        :x="reel.x - 5"
        y="24"
        width="28"
        height="42"
        :viewBox="`0 0 28 42`"
      >
        <rect
          width="28"
          height="42"
          fill="#fff6dc"
        />
        <g
          class="spin"
          :style="{ animationDuration: reel.delay }"
        >
          <use
            v-for="i in 9"
            :key="i"
            :href="i === 1 ? `#px-${reel.stop}` : i % 2 ? '#px-seven' : '#px-cherry'"
            transform="translate(2 9) scale(3)"
            :y="(i - 1) * -14"
          />
        </g>
      </svg>
    </g>
  </svg>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .appear { animation: appear 1ms both }
  .pop { animation: pop 0.25s steps(3) both }
  .fly-x { animation: fly-x 2.4s linear both }
  .fly-y { animation: fly-y 2.4s cubic-bezier(0.33, 0, 0.67, 0.33) both }
  .drift { animation: drift 2.4s linear both }
  .spin { animation: spin 2s cubic-bezier(0.2, 0.6, 0.3, 1) both }
  .sweep { animation: sweep 2.4s linear both; transform-origin: 80px 45px }
}
.doomed { opacity: 0 }
@media (prefers-reduced-motion: no-preference) {
  .doomed { animation: fly-x 2.4s linear both, vanish 1.72s step-end both }
}
@keyframes appear { from { opacity: 0 } }
@keyframes pop { from { opacity: 0; transform: translateY(6px) } }
@keyframes fly-x { from { transform: translateX(-116px) } }
@keyframes fly-y { from { transform: translateY(56px) } }
@keyframes drift { from { transform: translateX(70px) } }
@keyframes spin { from { transform: translateY(336px) } }
@keyframes sweep { from { transform: rotate(-360deg) } }
@keyframes vanish { from { opacity: 1 } to { opacity: 0 } }
</style>
