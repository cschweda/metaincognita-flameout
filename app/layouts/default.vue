<script setup lang="ts">
import { STORAGE_KEY } from '~/stores/flameout'
import { initCasinoAudio, setOnFloor } from '~/utils/casinoAudio'

const route = useRoute()
const router = useRouter()
const store = useFlameoutStore()
const engine = useFlameoutEngine()

const isSetup = computed(() => route.path === '/')
const isGame = computed(() => route.path === '/game')
// The Ladder and Fountain Pigeon, each a page with its own session
const ownGame = computed(() => ['/ladder', '/pigeon'].find(path => route.path.replace(/\/+$/, '') === path))
const isSubPage = computed(() => ['/history', '/analysis', '/learn'].includes(route.path))

const showLeaveConfirm = ref(false)

function handleBack() {
  if (isGame.value) {
    showLeaveConfirm.value = true
  } else if (ownGame.value) {
    router.push('/') // these save after every move
  } else if (isSubPage.value) {
    // Vue Router records the previous in-app page here. Someone who arrived on
    // this page directly has none, and going back would leave the site.
    if (window.history.state?.back) router.back()
    else router.push('/')
  }
}

function confirmLeave() {
  showLeaveConfirm.value = false
  // Cancel any in-flight round timers before parking the session
  engine.cleanup()
  store.saveToLocalStorage()
  store.setPhase('SETUP')
  router.push('/')
}

// Two tabs share one saved session. Without this, each kept playing its own
// stale copy and whichever saved last silently overwrote the other. `storage`
// fires only in the tabs that did NOT write, so the rule is simple: adopt
// what the other tab saved, and stop driving rounds here until the player
// chooses this tab again (the game page shows the prompt).
function onStorage(e: StorageEvent) {
  // key === null is localStorage.clear()
  if (e.key !== null && e.key !== STORAGE_KEY) return
  engine.cleanup()
  if (e.key === null || e.newValue === null) {
    // The other tab ended the session (New Game) — nothing left to resume
    store.$reset()
    if (isGame.value) router.replace('/')
    return
  }
  if (!store.loadFromLocalStorage()) return
  if (isGame.value) store.heldByOtherTab = true
}

// The crowd is around you where you choose and play a game, not on the pages
// you read. Netlify serves each page with a trailing slash.
const onFloor = computed(() => ['', '/game', '/ladder', '/pigeon'].includes(route.path.replace(/\/+$/, '')))
let silence = () => {}

onMounted(() => {
  window.addEventListener('storage', onStorage)
  silence = initCasinoAudio()
  watch(onFloor, setOnFloor, { immediate: true })
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  silence()
  setOnFloor(false)
})

// Runs on nav-link click before NuxtLink routes — parks the live session
function saveSession() {
  // A tab that has yielded the session holds a copy, not the truth
  if (store.isPlaying && !store.heldByOtherTab) {
    store.saveToLocalStorage()
  }
}
</script>

<template>
  <div class="h-screen bg-neutral-950 flex flex-col overflow-hidden">
    <!-- Top status bar -->
    <nav
      aria-label="Leave or go back"
      class="h-9 flex items-center justify-between px-3 bg-neutral-900 border-b border-neutral-800 shrink-0 z-50"
    >
      <div class="flex items-center gap-2">
        <!-- Out of the simulator entirely, on every route including the index.
             Not to be confused with "Back" beside it: that is this app's own
             in-app leave and keeps its confirmation modal. The hub exit is the
             door out of the suite, and it never confirms and never hides. -->
        <AppHubLink />
        <span
          class="h-4 w-px bg-neutral-800"
          aria-hidden="true"
        />
        <button
          v-if="!isSetup"
          class="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-200 transition-colors"
          @click="handleBack"
        >
          <UIcon
            name="i-lucide-arrow-left"
            class="w-3.5 h-3.5"
          />
          <span>Back</span>
        </button>
        <span
          v-else
          class="text-xs text-neutral-400"
        >
          <span class="text-amber-400">Flameout</span> Simulator
        </span>
      </div>
      <div class="flex items-center gap-2 sm:gap-3">
        <div
          v-if="store.isPlaying && !isSetup && !ownGame"
          class="flex items-center gap-1"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
          <!-- Below 640px the bar has to give something up to fit the hub exit,
               and the wordmark is worth more than this label. sr-only, not
               hidden — the status stays in the accessibility tree, and the
               pulsing dot still carries it visually. -->
          <span class="text-[10px] text-neutral-400 max-sm:sr-only">Session active</span>
        </div>
        <SoundSwitches />
      </div>
    </nav>

    <!-- Page content -->
    <main class="flex-1 flex flex-col min-h-0">
      <slot />
    </main>

    <!-- Bottom status bar -->
    <nav
      aria-label="Pages"
      class="h-9 flex items-center justify-between px-3 bg-neutral-900 border-t border-neutral-800 shrink-0 z-50"
    >
      <div class="flex items-center gap-3 sm:gap-4">
        <NuxtLink
          :to="ownGame ? ownGame : store.isPlaying ? '/game' : '/'"
          class="flex items-center gap-1.5 text-xs transition-colors"
          :class="isGame || isSetup || ownGame ? 'text-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-gamepad-2"
            class="w-3.5 h-3.5"
          />
          <span>Play</span>
        </NuxtLink>
        <NuxtLink
          to="/history"
          class="flex items-center gap-1.5 text-xs transition-colors"
          :class="route.path === '/history' ? 'text-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-scroll-text"
            class="w-3.5 h-3.5"
          />
          <span>History</span>
        </NuxtLink>
        <NuxtLink
          to="/analysis"
          class="flex items-center gap-1.5 text-xs transition-colors"
          :class="route.path === '/analysis' ? 'text-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-chart-no-axes-combined"
            class="w-3.5 h-3.5"
          />
          <span>Analysis</span>
        </NuxtLink>
        <NuxtLink
          to="/learn"
          class="flex items-center gap-1.5 text-xs transition-colors"
          :class="route.path === '/learn' ? 'text-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-book-open"
            class="w-3.5 h-3.5"
          />
          <span>Learn</span>
        </NuxtLink>
      </div>
      <a
        href="https://github.com/cschweda/metaincognita-flameout"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-300 transition-colors"
      >
        <UIcon
          name="i-simple-icons-github"
          class="w-3.5 h-3.5"
        />
        <span class="max-sm:sr-only">GitHub</span>
      </a>
    </nav>

    <!-- Leave confirmation modal -->
    <UModal
      v-model:open="showLeaveConfirm"
      title="Leave Game?"
      description="Your session will be saved. You can resume later from the setup screen."
    >
      <template #body>
        <div class="flex justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            label="Cancel"
            @click="showLeaveConfirm = false"
          />
          <UButton
            color="primary"
            label="Leave & Save"
            @click="confirmLeave"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
