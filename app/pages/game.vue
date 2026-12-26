<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import type { GameMode } from '~/types/flameout'
import { isDialogOpen, isEditableTarget, isKeyboardFocusedControl } from '~/utils/keyboard'
import { countRounds } from '~/utils/flameout-math'
import { roundHeadline } from '~/utils/flameout-round'

const route = useRoute()
const router = useRouter()
const store = useFlameoutStore()
const engine = useFlameoutEngine()
const { theme } = useVisualTheme()
const showLooks = ref(false)
// Closing the picker normally hands focus back to its button, where the next
// Space would open it again instead of cashing out. Only someone who opened it
// from the keyboard needs that place kept. (A keyboard click has detail 0.)
let looksOpenedByPointer = false
function noteLooksOpener(e: MouseEvent) {
  looksOpenedByPointer = e.detail > 0
}
function keepLooksFocus(e: Event) {
  if (looksOpenedByPointer) e.preventDefault()
}

// Keyboard: space to bet/cashout — but never while typing in a field
function handleKeydown(e: KeyboardEvent) {
  // Key repeat would place a bet and instantly cash out at ~1.00×
  if (e.repeat) return
  if (isDialogOpen()) return
  if (isEditableTarget(e.target) || isKeyboardFocusedControl(e.target)) return
  if (e.code === 'Space') {
    e.preventDefault()
    if (store.heldByOtherTab) return
    // Same gate as the Place Bet button — an invalid bet must not reach the
    // engine (placeBetAndStart also refuses, this just keeps them in sync)
    if (store.phase === 'WAITING' && store.canPlaceBet) {
      engine.placeBetAndStart(store.pendingBet)
    } else if (store.canCashOut || store.canCashOutSecond) {
      engine.cashOut()
    }
  }
}

// A button that kept focus after a mouse click (½, Max, Auto-bet) is still
// "pressed" by Space on key-up in some browsers, on top of the bet or
// cashout the key-down just made. Swallow that second action.
function handleKeyup(e: KeyboardEvent) {
  if (e.code !== 'Space' || isDialogOpen()) return
  if (isEditableTarget(e.target) || isKeyboardFocusedControl(e.target)) return
  e.preventDefault()
}

function enterSession() {
  // A ?demo link starts a throwaway session — but only when there is nothing
  // to throw away. initializeGame() persists immediately, so without the load
  // check any link carrying ?demo silently replaced a saved session.
  const demo = route.query.demo as string | undefined
  if (demo && !store.isPlaying && !store.loadFromLocalStorage()) {
    // Auto-start a demo session
    const mode = (route.query.mode as GameMode) || 'classic'
    store.initializeGame({
      houseEdgePercent: 3,
      startingBankroll: 1000,
      speedFactor: 1,
      gameMode: mode
    })
    store.pendingBet = 1000
    engine.startBettingPhase()
    engine.placeBetAndStart(1000)
    return
  }

  if (!store.isPlaying) {
    const loaded = store.loadFromLocalStorage()
    if (!loaded || !store.isPlaying) {
      router.replace('/')
      return
    }
  }

  // A round may have been interrupted by navigating away — resolve whatever
  // happened while the loop was down (crash, auto-cashout) and continue.
  if (store.phase === 'RUNNING' || store.phase === 'CRASHED' || store.phase === 'SETTLING') {
    engine.resumeFromInterruption()
    return
  }

  // Open the betting screen. With auto-bet on this places the bet straight
  // away, so coming back to the game resumes the loop instead of waiting for
  // a click the player already opted out of.
  if (store.phase === 'WAITING') {
    engine.startBettingPhase()
  }
}

// Another tab took the session (see the storage listener in the layout).
// Picking this tab back up re-reads what that tab saved and resolves any
// round that played out in the meantime — exactly like a fresh page load.
function continueHere() {
  store.heldByOtherTab = false
  if (!store.loadFromLocalStorage() || !store.isPlaying) {
    router.replace('/')
    return
  }
  enterSession()
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('keyup', handleKeyup)
  showSidebar.value = window.matchMedia(WIDE_SCREEN).matches
  store.heldByOtherTab = false
  enterSession()
})

onUnmounted(() => {
  engine.cleanup()
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('keyup', handleKeyup)
})

// After the onMounted above: a session being loaded makes no sound
const sound = useFlameoutSound()

// Closed until we know there is room for it. Below the lg breakpoint the
// sidebar is an overlay on top of the game, not a 320px column beside it —
// on a phone the column left about 70px for the game itself.
const showSidebar = ref(false)
const WIDE_SCREEN = '(min-width: 1024px)'
const showNewGameConfirm = ref(false)

function confirmNewGame() {
  showNewGameConfirm.value = false
  engine.cleanup()
  store.clearSession()
  router.replace('/')
}

// The same again: the settings and the goal you had
function newSession() {
  const { houseEdgePercent, startingBankroll, speedFactor, gameMode } = store.settings
  engine.cleanup()
  store.initializeGame({
    houseEdgePercent, startingBankroll: startingBankroll / 100, speedFactor, gameMode,
    goalMultiple: store.goal === null ? null : store.goal / startingBankroll
  })
}

const sessionNotes = computed(() => {
  const { totalWagered, sideGameNet } = store.bankroll
  const edge = store.settings.houseEdgePercent
  const notes = [`You bet ${formatCents(totalWagered)} in all. The house keeps ${edge}% of that on average, which is ${formatCents(Math.round(totalWagered * edge / 100))}. The rest was luck.`]
  if (sideGameNet !== 0) notes.push(`What you picked up on the way ${sideGameNet > 0 ? 'made' : 'cost'} you ${formatCents(Math.abs(sideGameNet))}.`)
  return notes
})

const signedCents = (cents: number) => `${cents >= 0 ? '+' : ''}${formatCents(cents)}`

const won = computed(() => store.roundResult?.won === true)

const resultText = computed(() => store.roundResult ? signedCents(store.roundResult.profit) : '')

// Only once every bet is settled: during the round this would give it away
const crashReveal = computed(() =>
  store.phase === 'CRASHED' && !store.exploded
    ? `Would have crashed at ${formatMultiplier(store.currentRound?.crashPoint || 1)}`
    : '')

const phaseLabel = computed(() => {
  switch (store.phase) {
    case 'WAITING': return 'Place Your Bet'
    case 'RUNNING': return 'LIVE'
    case 'CRASHED':
      return store.currentRound ? roundHeadline(store.currentRound, store.exploded) : ''
    case 'SETTLING': return 'Settling...'
    case 'BUSTED': return 'Busted!'
    default: return ''
  }
})

const phaseBadgeClass = computed(() => {
  switch (store.phase) {
    case 'WAITING': return 'bg-blue-600/80 text-blue-100'
    case 'RUNNING': return 'bg-emerald-700 text-white'
    case 'CRASHED':
      if (won.value) return 'bg-emerald-600/80 text-emerald-100'
      return 'bg-red-600/80 text-red-100'
    case 'BUSTED': return 'bg-red-700/80 text-red-100'
    default: return 'bg-neutral-700 text-neutral-300'
  }
})

const multiplierColor = computed(() => {
  const m = store.currentRound?.currentMultiplier || 1
  if (store.phase === 'CRASHED' && won.value) return 'text-emerald-400'
  if (store.phase === 'CRASHED') return 'text-red-500'
  if (m >= 10) return 'text-red-400'
  if (m >= 5) return 'text-orange-400'
  if (m >= 3) return 'text-amber-400'
  if (m >= 2) return 'text-yellow-400'
  return 'text-emerald-400'
})

// Round results announced to screen readers (the canvas itself is silent)
const liveAnnouncement = computed(() => {
  if (crashReveal.value) return `${phaseLabel.value}. ${resultText.value}. ${crashReveal.value}`
  if (store.phase === 'CRASHED' && resultText.value) return `${phaseLabel.value}. ${resultText.value}`
  if (store.phase === 'CRASHED' || store.phase === 'BUSTED') return phaseLabel.value
  if (store.phase === 'WAITING') return 'Place your bet'
  return ''
})
</script>

<template>
  <div class="flex-1 flex flex-col min-h-0">
    <!-- Screen reader announcements for round results -->
    <div
      aria-live="polite"
      class="sr-only"
    >
      {{ liveAnnouncement }}
    </div>

    <!-- Game header -->
    <header class="flex items-center justify-between px-4 py-2 bg-neutral-900/80 border-b border-neutral-800 shrink-0">
      <div class="flex items-center gap-3">
        <h1 class="text-amber-400 font-bold text-sm">
          Flameout
        </h1>
        <span
          v-if="store.showProfitSplit"
          class="text-xs font-mono text-neutral-400 max-md:hidden"
        >
          crash
          <span :class="store.crashProfitLoss >= 0 ? 'text-emerald-400' : 'text-red-400'">{{ signedCents(store.crashProfitLoss) }}</span>
          · side game
          <span :class="store.bankroll.sideGameNet >= 0 ? 'text-emerald-400' : 'text-red-400'">{{ signedCents(store.bankroll.sideGameNet) }}</span>
        </span>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-neutral-400 text-xs max-sm:hidden">Round #{{ store.bankroll.roundsPlayed + 1 }}</span>
        <span class="text-neutral-400 text-xs max-sm:hidden">{{ store.settings.houseEdgePercent }}% edge</span>
        <!-- Closes on a pick: while it is open, Space does not reach the game -->
        <UPopover
          v-model:open="showLooks"
          :content="{ onCloseAutoFocus: keepLooksFocus }"
        >
          <button
            class="text-neutral-400 hover:text-neutral-300 transition-colors text-xs flex items-center gap-1"
            @click="noteLooksOpener"
          >
            <UIcon
              name="i-lucide-palette"
              class="w-3.5 h-3.5"
            />
            <span class="max-sm:sr-only">Look</span>
          </button>
          <template #content>
            <FlameoutLookPicker
              class="w-72 p-3"
              @pick="showLooks = false"
            />
          </template>
        </UPopover>
        <button
          class="text-neutral-400 hover:text-neutral-300 transition-colors"
          :aria-label="showSidebar ? 'Hide stats sidebar' : 'Show stats sidebar'"
          :aria-expanded="showSidebar"
          @click="showSidebar = !showSidebar"
        >
          <UIcon
            :name="showSidebar ? 'i-lucide-panel-right-close' : 'i-lucide-panel-right-open'"
            class="w-4 h-4"
          />
        </button>
        <button
          class="text-neutral-400 hover:text-red-400 transition-colors text-xs flex items-center gap-1"
          @click="showNewGameConfirm = true"
        >
          <UIcon
            name="i-lucide-rotate-ccw"
            class="w-3.5 h-3.5"
          />
          <span class="max-sm:sr-only">New Game</span>
        </button>
      </div>
    </header>

    <!-- Only once a session is loaded, or the money would roll up from nothing -->
    <div
      v-if="store.isPlaying"
      class="shrink-0 px-2 pt-2 sm:px-4"
    >
      <FlameoutSessionMoney
        class="mx-auto max-w-3xl"
        :money="store.bankroll.balance"
        :brought="store.bankroll.initialBalance"
        :goal="store.goal"
        :over="store.cashedOut"
        :between="store.phase === 'WAITING' || store.phase === 'BUSTED'"
        :played="store.bankroll.roundsPlayed"
        unit="round"
        :history="store.roundHistory"
        :notes="sessionNotes"
        @home="store.goHome()"
        @again="newSession"
      />
    </div>

    <!-- Main content -->
    <div class="flex-1 flex overflow-hidden min-h-0 relative">
      <!-- Left: game area -->
      <div
        class="look relative flex-1 flex flex-col min-w-0 min-h-0"
        :style="theme.vars"
      >
        <!-- Phase badge: over the sky on a phone, where the flight needs the height -->
        <div class="flex items-center justify-center py-2 shrink-0 max-sm:absolute max-sm:inset-x-0 max-sm:top-0 max-sm:z-10 max-sm:pointer-events-none">
          <span
            class="px-3 py-1 rounded-full text-xs font-bold"
            :class="phaseBadgeClass"
          >
            {{ phaseLabel }}
          </span>
        </div>

        <FlameoutPredictor
          v-if="store.settings.gameMode === 'predictor'"
          class="look-panel"
        />

        <!-- Canvas area -->
        <div class="flex-1 flex items-center justify-center px-4 relative min-h-0">
          <FlameoutCanvas
            @crate="sound.crate"
            @reel-stop="sound.reelStop"
            @spin-result="sound.spinResult"
          />
        </div>

        <!-- Multiplier display -->
        <!-- Fixed height: it holds up to three lines or nothing depending on the
             phase, and letting it resize moved and resized the canvas above it. -->
        <div class="flex items-center justify-center h-[108px] shrink-0">
          <div
            v-if="store.phase === 'RUNNING'"
            class="text-center"
          >
            <div
              class="look-number text-5xl font-bold font-mono tabular-nums transition-colors"
              :class="multiplierColor"
            >
              {{ formatMultiplier(store.currentRound?.currentMultiplier || 1) }}
            </div>
          </div>
          <div
            v-else-if="store.phase === 'CRASHED'"
            class="text-center"
          >
            <div
              class="look-number text-5xl font-bold font-mono tabular-nums"
              :class="won ? 'text-emerald-400' : 'text-red-500'"
            >
              {{ formatMultiplier((store.exploded ? store.currentRound?.crashPoint : store.currentRound?.currentMultiplier) || 1) }}
            </div>
            <div
              v-if="resultText"
              class="text-lg font-mono mt-1"
              :class="won ? 'text-emerald-400' : 'text-red-400'"
            >
              {{ resultText }}
            </div>
            <div
              v-if="crashReveal"
              class="text-neutral-300 text-sm"
            >
              {{ crashReveal }}
            </div>
          </div>
          <div
            v-else-if="store.phase === 'BUSTED'"
            class="text-center"
          >
            <p class="text-2xl font-bold text-red-500">
              {{ store.goal === null ? 'Bankroll Exhausted' : 'The money\'s gone' }}
            </p>
            <UButton
              v-if="store.goal === null && !store.cashedOut"
              color="primary"
              label="Re-buy"
              class="mt-3"
              @click="engine.rebuy()"
            />
          </div>
        </div>

        <!-- Controls -->
        <FlameoutControls />

        <!-- History strip -->
        <FlameoutHistoryStrip />
      </div>

      <!-- How to play overlay (first visit) -->
      <FlameoutHowToPlay />

      <!-- Right: stats sidebar -->
      <aside
        class="border-l border-neutral-800 shrink-0 transition-all duration-300 overflow-hidden max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:max-w-full max-lg:shadow-2xl max-lg:shadow-black/60"
        :class="showSidebar ? 'w-80' : 'w-0 border-l-0'"
        :inert="!showSidebar"
      >
        <FlameoutStats />
      </aside>
    </div>

    <!-- The session moved to another tab — this one waits to be chosen -->
    <UModal
      :open="store.heldByOtherTab"
      :dismissible="false"
      :close="false"
      title="Playing in another tab"
      description="This session was just used in another tab or window, so this one has paused. Continuing here picks up from wherever that tab left off."
    >
      <template #body>
        <div class="flex justify-end">
          <UButton
            color="primary"
            label="Continue here"
            @click="continueHere"
          />
        </div>
      </template>
    </UModal>

    <!-- New game confirmation -->
    <UModal
      v-model:open="showNewGameConfirm"
      title="Start New Game?"
      :description="`This will clear your current session (${countRounds(store.bankroll.roundsPlayed)}, ${formatCents(store.profitLoss)} P&L) and return to the setup screen.`"
    >
      <template #body>
        <div class="flex justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            label="Cancel"
            @click="showNewGameConfirm = false"
          />
          <UButton
            color="error"
            label="New Game"
            icon="i-lucide-rotate-ccw"
            @click="confirmNewGame"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
