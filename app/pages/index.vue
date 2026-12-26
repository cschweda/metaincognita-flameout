<script setup lang="ts">
import { GAME_MODES, LISTED_GAMES, dollarsToCents } from '~/types/flameout'
import type { GameMode, OwnGame } from '~/types/flameout'
import { clampNumber, countRounds, timeToMultiplier } from '~/utils/flameout-math'
import { GAME_LOOKS, LOGO, pixels } from '~/utils/pixel-art'
import { DEFAULT_MULTIPLE } from '~/utils/session-goal'
import { track } from '~/utils/analytics'
import { play } from '~/utils/casinoAudio'
import { currentGame } from '~/utils/current-game'

// Aviator, JetX, Spaceman and Cash or Crash: the best-known four.
const inspirationList = new Intl.ListFormat('en', { type: 'conjunction' }).format(CRASH_INSPIRATION_NAMES.slice(2, 6))

const router = useRouter()
const store = useFlameoutStore()
const engine = useFlameoutEngine()
const ladder = useLadderStore()
const pigeon = usePigeonStore()

// Shared with the Stats, Lab, History and Story links below, which follow it
const gameMode = currentGame
const houseEdge = ref(3)
const startingBankroll = ref(1000)
const goalMultiple = ref<number | null>(DEFAULT_MULTIPLE)
const speedFactor = ref(1)

const selected = computed(() => GAME_MODES.find(mode => mode.id === gameMode.value)!)
const look = computed(() => GAME_LOOKS[gameMode.value])

// Hot at the top, cooling down the letters
const LOGO_FIRE = ['#fff6dc', '#ffe58a', '#ffd23f', '#ffb52e', '#ff9a2e', '#ff7a3c', '#ff4f5e']
const logo = pixels(LOGO).map(run => ({ ...run, fill: LOGO_FIRE[run.y]! }))

const houseEdgePresets = [1, 3, 5]

const speedPresets = [
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 5, label: '5×' }
]

const bankrollPresets = [100, 500, 1000, 5000, 10000]

// What the two settings mean in play, worked out from the current choice.
// Clamped the way the store will clamp them, so a half-typed value reads sanely.
const edgeMeaning = computed(() => {
  const edge = clampNumber(houseEdge.value, 0.5, 10, 3)
  return `On average the house keeps ${edge.toLocaleString('en-US', { style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger' })} of every $100 you bet.`
})
const speedMeaning = computed(() => {
  if (ownGame.value) return `${ownGame.value.name} waits for you, so speed changes nothing there.`
  const median = 2 * (1 - clampNumber(houseEdge.value, 0.5, 10, 3) / 100)
  return `Half of all flights are over within ${(timeToMultiplier(median, speedFactor.value) / 1000).toFixed(1)} seconds.`
})

const hasResumableSession = ref(false)
const showStartConfirm = ref(false)

onMounted(() => {
  // A session you went home from is over: its figures stay on the Stats page,
  // but there is nothing to resume
  ownGames.ladder.saved.value = ladder.load() && !ladder.cashedOut
  ownGames.pigeon.saved.value = pigeon.load() && !pigeon.cashedOut
  const saved = store.loadFromLocalStorage() && store.phase !== 'SETUP'
  hasResumableSession.value = saved && !store.cashedOut
  if (!saved) {
    store.clearSession()
    return
  }
  // A round may have crashed while the app was closed — settle it so the
  // resume banner's numbers are current (never starts the next round).
  engine.resolveInterrupted()
})

const count = (n: number, one: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`

// These two keep their own sessions, so starting one leaves the crash game's
// alone, and the other way round
const ownGames = {
  ladder: { name: 'Ladder', path: '/ladder', saved: ref(false), played: () => count(ladder.runs, 'run'), start: ladder.start, edge: () => ladder.houseEdgePercent },
  pigeon: { name: 'Fountain Pigeon', path: '/pigeon', saved: ref(false), played: () => count(pigeon.flights, 'flight'), start: pigeon.start, edge: () => pigeon.houseEdgePercent }
}
const ownGame = computed(() => gameMode.value in ownGames ? ownGames[gameMode.value as OwnGame] : null)
const savedOwnGames = computed(() => Object.values(ownGames).filter(game => game.saved.value))

const replacesSession = computed(() => ownGame.value ? ownGame.value.saved.value : hasResumableSession.value)
const savedGameName = computed(() => GAME_MODES.find(mode => mode.id === store.settings.gameMode)?.name)
const replacedName = computed(() => ownGame.value?.name ?? savedGameName.value)
const replacedProgress = computed(() => ownGame.value?.played() ?? countRounds(store.bankroll.roundsPlayed))

function startGame() {
  // Starting fresh destroys the saved session — get the same confirmation
  // the in-game New Game button asks for.
  if (replacesSession.value) {
    showStartConfirm.value = true
    return
  }
  beginNewSession()
}

function beginNewSession() {
  showStartConfirm.value = false
  if (ownGame.value) {
    ownGame.value.start(houseEdge.value, startingBankroll.value, goalMultiple.value)
    track('Game Started', { mode: gameMode.value, edge: `${ownGame.value.edge()}%` })
    router.push(ownGame.value.path)
    return
  }
  store.initializeGame({
    houseEdgePercent: houseEdge.value,
    startingBankroll: startingBankroll.value,
    speedFactor: speedFactor.value,
    gameMode: gameMode.value as GameMode,
    goalMultiple: goalMultiple.value
  })
  // What the game will actually run with, after the store's clamps
  track('Game Started', {
    mode: store.settings.gameMode,
    edge: `${store.settings.houseEdgePercent}%`,
    speed: `${store.settings.speedFactor}x`
  })
  router.push('/game')
}

// One listener for every button on the screen
function clickSound(e: MouseEvent) {
  if (e.target instanceof Element && e.target.closest('button')) play('button')
}

function resumeGame() {
  router.push('/game')
}

function resumeReplaced() {
  showStartConfirm.value = false
  router.push(ownGame.value?.path ?? '/game')
}
</script>

<template>
  <div
    class="arcade flex-1 overflow-y-auto px-4 pt-6 pb-8"
    @click="clickSound"
  >
    <div class="mx-auto w-full max-w-[1080px] space-y-5">
      <header class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h1>
          <span class="sr-only">Flameout Simulator</span>
          <svg
            :viewBox="`0 0 ${LOGO[0].length} ${LOGO.length}`"
            shape-rendering="crispEdges"
            aria-hidden="true"
            class="h-9 sm:h-12 w-auto"
          >
            <rect
              v-for="run in logo"
              :key="`${run.x}-${run.y}`"
              :x="run.x"
              :y="run.y"
              :width="run.width"
              height="1"
              :fill="run.fill"
            />
          </svg>
        </h1>
        <p class="text-sm text-violet-200">
          A crash game simulator. No real money. Just math.
        </p>
      </header>

      <!-- Saved sessions -->
      <div
        v-if="hasResumableSession || savedOwnGames.length"
        class="flex flex-wrap gap-3"
      >
        <button
          v-if="hasResumableSession"
          class="chunky continue"
          @click="resumeGame"
        >
          Resume {{ savedGameName }}
          <span class="font-normal">({{ countRounds(store.bankroll.roundsPlayed) }} played)</span>
        </button>
        <button
          v-for="game in savedOwnGames"
          :key="game.path"
          class="chunky continue"
          @click="router.push(game.path)"
        >
          Resume {{ game.name }}
          <span class="font-normal">({{ game.played() }} played)</span>
        </button>
      </div>

      <!-- Game select -->
      <section aria-labelledby="choose-game">
        <h2
          id="choose-game"
          class="mb-2 text-lg font-extrabold text-white"
        >
          Choose your game
        </h2>
        <div class="grid grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-3">
          <button
            v-for="mode in LISTED_GAMES"
            :key="mode.id"
            class="tile"
            :style="{ '--game': GAME_LOOKS[mode.id].color }"
            :aria-pressed="gameMode === mode.id"
            @click="gameMode = mode.id"
          >
            <FlameoutPixelSprite
              :name="GAME_LOOKS[mode.id].sprite"
              class="h-9 sm:h-11 w-full"
            />
            <span>{{ mode.name }}</span>
          </button>
        </div>
      </section>

      <div
        class="flex flex-col gap-5 lg:grid lg:grid-cols-[1.35fr_1fr]"
        :style="{ '--game': look.color }"
      >
        <div class="flex flex-col gap-3">
          <!-- The screen: a short demo of the chosen game -->
          <section
            aria-live="polite"
            class="screen"
          >
            <FlameoutGameScene
              :game="gameMode"
              class="block w-full aspect-[16/8] sm:aspect-[16/9] lg:aspect-[16/8]"
            />
            <div class="p-4 sm:p-5">
              <h2 class="flex flex-wrap items-baseline gap-x-3 text-3xl font-black tracking-tight text-white">
                {{ selected.name }}
                <span class="game-text text-base font-bold tracking-normal">{{ selected.tagline }}</span>
              </h2>
              <p class="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-violet-100 sm:min-h-[3.2em]">
                {{ selected.description }}
              </p>
            </div>
          </section>
        </div>

        <!-- Right after the picture, because that is all it changes; across both
           columns on a desktop, where one is too narrow for every look. The Ladder and
           Fountain Pigeon draw their own scenery, so there it would do nothing. -->
        <fieldset
          v-if="!ownGame"
          class="look-row -mt-2 lg:order-last lg:col-span-2"
        >
          <legend class="sr-only">
            Look
          </legend>
          <span aria-hidden="true">Look</span>
          <FlameoutLookPicker compact />
          <span class="note">Pictures only. Same odds.</span>
        </fieldset>

        <section
          aria-labelledby="settings"
          class="max-lg:contents lg:flex lg:flex-col lg:gap-5"
        >
          <h2
            id="settings"
            class="sr-only"
          >
            Settings
          </h2>

          <fieldset>
            <legend>Starting bankroll</legend>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="amount in bankrollPresets"
                :key="amount"
                class="chunky"
                :aria-pressed="startingBankroll === amount"
                @click="startingBankroll = amount"
              >
                ${{ amount.toLocaleString('en-US') }}
              </button>
              <label class="custom">
                $
                <span class="sr-only">Custom starting bankroll, dollars</span>
                <input
                  v-model.number="startingBankroll"
                  type="number"
                  min="100"
                  max="1000000"
                  step="100"
                  class="w-24"
                >
              </label>
            </div>
          </fieldset>

          <FlameoutGoalPicker
            v-model="goalMultiple"
            :game="gameMode"
            :edge="clampNumber(houseEdge, 0.5, 10, 3)"
            :bankroll="dollarsToCents(clampNumber(startingBankroll, 1, 1_000_000, 1000))"
          />

          <fieldset>
            <legend>House edge</legend>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="edge in houseEdgePresets"
                :key="edge"
                class="chunky"
                :aria-pressed="houseEdge === edge"
                @click="houseEdge = edge"
              >
                {{ edge }}%
              </button>
              <label class="custom">
                <span class="sr-only">Custom house edge, percent</span>
                <input
                  v-model.number="houseEdge"
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.5"
                  class="w-16"
                >
                %
              </label>
            </div>
            <p>{{ edgeMeaning }}</p>
          </fieldset>

          <fieldset :disabled="ownGame !== null">
            <legend>Game speed</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="preset in speedPresets"
                :key="preset.value"
                class="chunky"
                :aria-pressed="speedFactor === preset.value"
                @click="speedFactor = preset.value"
              >
                {{ preset.label }}
              </button>
            </div>
            <p>{{ speedMeaning }}</p>
          </fieldset>

          <!-- Pinned to the bottom of the screen on narrow ones, which is why the
               section around it has no box of its own there -->
          <div class="launch">
            <button
              class="start"
              @click="startGame"
            >
              Start {{ selected.name }}
            </button>
          </div>
        </section>
      </div>

      <!-- Overwrite confirmation — starting fresh destroys the saved session -->
      <UModal
        v-model:open="showStartConfirm"
        title="Start a new game?"
        :description="`You have a saved ${replacedName} game (${replacedProgress} played). Starting a new game replaces it.`"
      >
        <template #body>
          <div class="flex flex-wrap justify-end gap-2">
            <UButton
              color="neutral"
              variant="outline"
              label="Cancel"
              @click="showStartConfirm = false"
            />
            <UButton
              color="primary"
              :label="`Resume ${replacedName}`"
              icon="i-lucide-play"
              @click="resumeReplaced"
            />
            <UButton
              color="error"
              label="Start New Game"
              icon="i-lucide-flame"
              @click="beginNewSession"
            />
          </div>
        </template>
      </UModal>

      <footer class="space-y-1 pt-2 text-xs text-violet-200">
        <p>
          <NuxtLink
            to="/learn"
            class="underline hover:text-white"
          >
            Learn the math behind crash games
          </NuxtLink>
        </p>
        <p>
          All amounts are for simulation purposes only. No real money is wagered.
          Modelled on real-money crash games such as {{ inspirationList }}.
          <NuxtLink
            to="/learn#inspiration"
            class="underline hover:text-white"
          >
            Not affiliated with any of them
          </NuxtLink>.
        </p>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.arcade {
  background: #1f1150;
  accent-color: #ffd23f;
}

/* Raised keys: a hard edge below that disappears when pressed */
.chunky,
.tile,
.start {
  cursor: pointer;
  border-radius: 6px;
  transition: transform 80ms, box-shadow 80ms;
}
.chunky:focus-visible,
.tile:focus-visible,
.start:focus-visible,
.custom input:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.chunky {
  padding: 0.45rem 0.8rem;
  background: #41299a;
  box-shadow: 0 4px 0 #140a37;
  color: #fff;
  font-weight: 700;
  font-size: 0.9rem;
}
.chunky:hover { background: #5135b8 }
.chunky:active,
.chunky[aria-pressed='true'] {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #140a37;
}
.chunky[aria-pressed='true'] {
  background: var(--game);
  color: #140a37;
}
.chunky.continue { background: #fff6dc; color: #140a37 }
.chunky.continue:hover { background: #ffd23f }

.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 0.25rem 0.6rem;
  background: #140a37;
  border: 3px solid #41299a;
  color: #e4dcff;
  font-weight: 800;
  font-size: 0.8rem;
}
.tile:hover { border-color: var(--game) }
.tile[aria-pressed='true'] {
  background: #2c1a63;
  border-color: var(--game);
  color: var(--game);
  box-shadow: 0 5px 0 var(--game);
  transform: translateY(-3px);
}

.screen {
  overflow: hidden;
  background: #140a37;
  border: 4px solid var(--game);
  border-radius: 14px;
}
.game-text { color: var(--game) }

fieldset legend {
  margin-bottom: 0.5rem;
  color: #fff;
  font-weight: 800;
  font-size: 0.95rem;
}
.look-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  color: #fff;
  font-weight: 800;
  font-size: 0.95rem;
}
.look-row .note { color: #d3c8ff; font-weight: 400; font-size: 0.8rem }
fieldset p {
  margin-top: 0.65rem;
  color: #d3c8ff;
  font-size: 0.8rem;
}
fieldset:disabled .chunky { opacity: 0.4; cursor: not-allowed }
.custom {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: #d3c8ff;
  font-size: 0.9rem;
}
.custom input {
  padding: 0.4rem 0.5rem;
  background: #140a37;
  border: 2px solid #7a66c9;
  border-radius: 4px;
  color: #fff;
  font-weight: 700;
}

.start {
  width: 100%;
  padding: 1rem;
  background: var(--game);
  box-shadow: 0 7px 0 #140a37;
  color: #140a37;
  font-weight: 900;
  font-size: 1.5rem;
  letter-spacing: -0.01em;
}
.start:hover { filter: brightness(1.1) }
.start:active { transform: translateY(6px); box-shadow: 0 1px 0 #140a37 }

@media (max-width: 1023px) {
  .launch {
    position: sticky;
    bottom: -2rem;
    z-index: 10;
    margin-inline: -1rem;
    padding: 0.75rem 1rem 1.25rem;
    background: #1f1150;
    border-top: 3px solid #41299a;
  }
}
</style>
