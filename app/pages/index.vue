<script setup lang="ts">
import { GAME_MODES } from '~/types/flameout'
import type { GameMode } from '~/types/flameout'
import { countRounds } from '~/utils/flameout-math'
import { track } from '~/utils/analytics'

// Aviator, JetX, Spaceman and Cash or Crash: the best-known four.
const inspirationList = new Intl.ListFormat('en', { type: 'conjunction' }).format(CRASH_INSPIRATION_NAMES.slice(2, 6))

const router = useRouter()
const store = useFlameoutStore()
const engine = useFlameoutEngine()

const gameMode = ref<GameMode>('classic')
const houseEdge = ref(3)
const startingBankroll = ref(1000)
const speedFactor = ref(1)

const houseEdgePresets = [
  { value: 1, label: '1%', description: '99% RTP — Low edge (Stake-style)' },
  { value: 3, label: '3%', description: '97% RTP — Standard (Aviator-style)' },
  { value: 5, label: '5%', description: '95% RTP — High edge' }
]

const speedPresets = [
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 5, label: '5×' }
]

const bankrollPresets = [100, 500, 1000, 5000, 10000]

const hasResumableSession = ref(false)
const showStartConfirm = ref(false)

onMounted(() => {
  hasResumableSession.value = store.loadFromLocalStorage() && store.phase !== 'SETUP'
  if (!hasResumableSession.value) {
    store.clearSession()
    return
  }
  // A round may have crashed while the app was closed — settle it so the
  // resume banner's numbers are current (never starts the next round).
  engine.resolveInterrupted()
})

function startGame() {
  // Starting fresh destroys the saved session — get the same confirmation
  // the in-game New Game button asks for.
  if (hasResumableSession.value) {
    showStartConfirm.value = true
    return
  }
  beginNewSession()
}

function beginNewSession() {
  showStartConfirm.value = false
  store.initializeGame({
    houseEdgePercent: houseEdge.value,
    startingBankroll: startingBankroll.value,
    speedFactor: speedFactor.value,
    gameMode: gameMode.value
  })
  // What the game will actually run with, after the store's clamps
  track('Game Started', {
    mode: store.settings.gameMode,
    edge: `${store.settings.houseEdgePercent}%`,
    speed: `${store.settings.speedFactor}x`
  })
  router.push('/game')
}

function resumeGame() {
  router.push('/game')
}
</script>

<template>
  <div class="flex-1 bg-neutral-950 flex items-start justify-center px-4 py-10 overflow-y-auto">
    <div class="w-full max-w-[800px] lg:max-w-[1040px] space-y-8">
      <!-- Header -->
      <div class="text-center space-y-2">
        <h1 class="text-4xl font-bold tracking-tight">
          <span class="text-amber-400">Flameout</span>
          <span class="text-neutral-300"> Simulator</span>
        </h1>
        <p class="text-neutral-400 text-sm">
          A crash game simulator. No real money. Just math.
        </p>
      </div>

      <!-- Resume banner -->
      <div
        v-if="hasResumableSession"
        class="rounded-xl bg-amber-500/10 border border-amber-500/20 p-4 flex items-center justify-between"
      >
        <div>
          <p class="text-amber-400 text-sm font-medium">
            Session in progress
          </p>
          <p class="text-neutral-400 text-xs mt-0.5">
            {{ countRounds(store.bankroll.roundsPlayed) }} played
          </p>
        </div>
        <UButton
          color="primary"
          label="Resume"
          @click="resumeGame"
        />
      </div>

      <!--
        Two columns on wide screens, so Start Game sits beside the settings
        and is on screen without scrolling: mode and Start on the left, the
        optional settings on the right. One column below that, where Start
        stays pinned to the bottom of the screen.
      -->
      <div class="grid gap-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:items-start">
        <!-- Game Mode selector -->
        <div class="space-y-3">
          <label class="text-sm font-medium text-neutral-300 block text-center lg:text-left">Game Mode</label>
          <div class="grid grid-cols-3 gap-3 max-w-[640px] mx-auto lg:grid-cols-1 lg:max-w-none">
            <button
              v-for="mode in GAME_MODES"
              :key="mode.id"
              class="rounded-xl border p-4 text-left transition-all relative overflow-hidden"
              :class="gameMode === mode.id
                ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/30'
                : 'border-neutral-700 bg-neutral-800/50 hover:border-neutral-600'"
              :aria-pressed="gameMode === mode.id"
              @click="gameMode = mode.id"
            >
              <div class="flex items-center gap-2 mb-1">
                <UIcon
                  :name="mode.icon"
                  class="w-4 h-4"
                  :class="gameMode === mode.id ? 'text-amber-400' : 'text-neutral-400'"
                />
                <span
                  class="font-bold text-sm"
                  :class="gameMode === mode.id ? 'text-amber-400' : 'text-neutral-300'"
                >{{ mode.name }}</span>
              </div>
              <p class="text-[10px] lg:text-xs text-neutral-400 leading-tight lg:leading-snug">
                {{ mode.description }}
              </p>
              <div
                v-if="gameMode === mode.id"
                class="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400"
              />
            </button>
          </div>
        </div>

        <!-- Setup card -->
        <div class="rounded-2xl bg-neutral-900/80 border border-neutral-800 shadow-2xl shadow-black/20 p-6 sm:p-8 space-y-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div>
            <h2 class="text-sm font-medium text-neutral-300">
              Settings
            </h2>
            <p class="text-xs text-neutral-400 mt-0.5">
              Optional. The defaults are a good place to start.
            </p>
          </div>

          <div class="border-t border-neutral-800" />

          <!-- House Edge -->
          <div class="space-y-3">
            <label class="text-sm font-medium text-neutral-300">House Edge / RTP</label>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="preset in houseEdgePresets"
                :key="preset.value"
                class="rounded-lg border p-3 text-center transition-all"
                :class="houseEdge === preset.value
                  ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                  : 'border-neutral-700 bg-neutral-800/50 text-neutral-400 hover:border-neutral-600'"
                :aria-pressed="houseEdge === preset.value"
                @click="houseEdge = preset.value"
              >
                <div class="text-lg font-bold">
                  {{ preset.label }}
                </div>
                <div class="text-[10px] mt-1">
                  {{ preset.description }}
                </div>
              </button>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-xs text-neutral-400">Custom:</span>
              <UInput
                v-model.number="houseEdge"
                aria-label="Custom house edge, percent"
                type="number"
                :min="0.5"
                :max="10"
                step="0.5"
                size="xs"
                class="w-20"
              />
              <span class="text-xs text-neutral-400">%</span>
            </div>
          </div>

          <div class="border-t border-neutral-800" />

          <!-- Starting Bankroll -->
          <div class="space-y-3">
            <label class="text-sm font-medium text-neutral-300">Starting Bankroll</label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="amount in bankrollPresets"
                :key="amount"
                class="rounded-lg border px-4 py-2 text-sm font-mono transition-all"
                :class="startingBankroll === amount
                  ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                  : 'border-neutral-700 bg-neutral-800/50 text-neutral-400 hover:border-neutral-600'"
                :aria-pressed="startingBankroll === amount"
                @click="startingBankroll = amount"
              >
                ${{ amount.toLocaleString() }}
              </button>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-xs text-neutral-400">Custom: $</span>
              <UInput
                v-model.number="startingBankroll"
                aria-label="Custom starting bankroll, dollars"
                type="number"
                :min="100"
                :max="1000000"
                step="100"
                size="xs"
                class="w-28"
              />
            </div>
          </div>

          <div class="border-t border-neutral-800" />

          <!-- Speed -->
          <div class="space-y-3">
            <label class="text-sm font-medium text-neutral-300">Game Speed</label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="preset in speedPresets"
                :key="preset.value"
                class="rounded-lg border px-4 py-2 text-sm transition-all"
                :class="speedFactor === preset.value
                  ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                  : 'border-neutral-700 bg-neutral-800/50 text-neutral-400 hover:border-neutral-600'"
                :aria-pressed="speedFactor === preset.value"
                @click="speedFactor = preset.value"
              >
                {{ preset.label }}
              </button>
            </div>
          </div>
        </div>

        <!-- Start: under the modes on wide screens, pinned to the bottom on narrow ones -->
        <div class="space-y-2 lg:col-start-1 lg:row-start-2 max-lg:sticky max-lg:-bottom-10 max-lg:z-10 max-lg:-mx-4 max-lg:px-4 max-lg:pt-3 max-lg:pb-4 max-lg:bg-neutral-950/95 max-lg:backdrop-blur max-lg:border-t max-lg:border-neutral-800">
          <button
            class="w-full py-5 rounded-xl bg-gradient-to-r from-amber-700 to-orange-700 hover:from-amber-800 hover:to-orange-800 text-white font-bold text-xl tracking-wide transition-all duration-200 shadow-lg shadow-amber-900/30 hover:shadow-amber-800/40 active:scale-[0.98] flex items-center justify-center gap-3"
            @click="startGame"
          >
            <UIcon
              name="i-lucide-flame"
              class="w-6 h-6"
            />
            Start Game
          </button>
          <p class="text-center text-xs text-neutral-400 max-lg:hidden">
            Pick a mode, then press Start Game. The settings are optional.
          </p>
        </div>
      </div>

      <!-- Overwrite confirmation — starting fresh destroys the saved session -->
      <UModal
        v-model:open="showStartConfirm"
        title="Start a new game?"
        :description="`This replaces your saved session (${countRounds(store.bankroll.roundsPlayed)} played). Use Resume to continue it instead.`"
      >
        <template #body>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="outline"
              label="Cancel"
              @click="showStartConfirm = false"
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

      <!-- Footer -->
      <div class="text-center space-y-2">
        <NuxtLink
          to="/learn"
          class="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-amber-400 transition-colors"
        >
          <UIcon
            name="i-lucide-book-open"
            class="w-3.5 h-3.5"
          />
          Learn the math behind crash games →
        </NuxtLink>
        <p class="text-neutral-400 text-xs">
          All amounts are for simulation purposes only. No real money is wagered.
        </p>
        <p class="text-neutral-400 text-xs">
          Modelled on real-money crash games such as {{ inspirationList }}.
          <NuxtLink
            to="/learn#inspiration"
            class="underline hover:text-amber-400 transition-colors"
          >
            Not affiliated with any of them
          </NuxtLink>.
        </p>
      </div>
    </div>
  </div>
</template>
