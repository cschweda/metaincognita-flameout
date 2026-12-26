<script setup lang="ts">
import { STORAGE_KEY } from '~/stores/flameout'
import { initCasinoAudio, setOnFloor } from '~/utils/casinoAudio'
import { GAME_PAGES, OWN_PATHS, currentGame, isOwnGame } from '~/utils/current-game'

const route = useRoute()
const router = useRouter()
const store = useFlameoutStore()
const engine = useFlameoutEngine()

const isSetup = computed(() => route.path === '/')
// Netlify serves each page with a trailing slash
const path = computed(() => route.path.replace(/\/+$/, ''))
const isGame = computed(() => path.value === '/game')
// The Ladder and Fountain Pigeon, each a page with its own session
const ownGame = computed(() => ['/ladder', '/pigeon'].find(own => own === path.value))
const isSubPage = computed(() => [...GAME_PAGES.map(page => page.path), '/learn', '/trophies'].includes(path.value))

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
// you read.
const onFloor = computed(() => ['', '/game', '/ladder', '/pigeon'].includes(path.value))
let silence = () => {}

// The four pages about a game open on the one you are playing
function followGame() {
  if (ownGame.value) currentGame.value = ownGame.value === OWN_PATHS.ladder ? 'ladder' : 'pigeon'
  else if (isGame.value && store.isPlaying) currentGame.value = store.settings.gameMode
}
// Back to that game if it is under way, and to the setup screen if not
const playPath = computed(() => {
  if (isOwnGame(currentGame.value)) return OWN_PATHS[currentGame.value]
  return store.isPlaying && store.settings.gameMode === currentGame.value ? '/game' : '/'
})

onMounted(() => {
  window.addEventListener('storage', onStorage)
  silence = initCasinoAudio()
  watch([path, () => store.isPlaying], followGame, { immediate: true })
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
      class="h-10 flex items-center justify-between px-2 sm:px-3 bg-neutral-900 border-t border-neutral-800 shrink-0 z-50"
    >
      <div class="flex h-full items-center sm:gap-2">
        <NuxtLink
          :to="playPath"
          class="page-link"
          :class="{ current: isGame || isSetup || ownGame }"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-gamepad-2"
            class="max-sm:hidden w-3.5 h-3.5"
          />
          <span>Play</span>
        </NuxtLink>
        <NuxtLink
          v-for="page in GAME_PAGES"
          :key="page.path"
          :to="{ path: page.path, query: { game: currentGame } }"
          class="page-link"
          :class="{ current: path === page.path }"
          @click="saveSession"
        >
          <UIcon
            :name="page.icon"
            class="max-sm:hidden w-3.5 h-3.5"
          />
          <span>{{ page.label }}</span>
        </NuxtLink>
        <NuxtLink
          to="/learn"
          class="page-link"
          :class="{ current: path === '/learn' }"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-book-open"
            class="max-sm:hidden w-3.5 h-3.5"
          />
          <span>Learn</span>
        </NuxtLink>
        <!-- Seven words don't fit a phone, so there this one is its cup -->
        <NuxtLink
          to="/trophies"
          class="page-link"
          :class="{ current: path === '/trophies' }"
          @click="saveSession"
        >
          <UIcon
            name="i-lucide-trophy"
            class="w-3.5 h-3.5"
          />
          <span class="max-sm:sr-only">Trophies</span>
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

    <TrophyToast />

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

<style scoped>
.page-link { display: flex; height: 100%; align-items: center; gap: 0.375rem; padding-inline: 0.45rem; color: #b3b3b3; font-size: 0.8125rem; }
@media (max-width: 639px) { .page-link { padding-inline: 0.3rem; } }
.page-link:hover { color: #fff; }
.page-link.current { color: #fbbf24; box-shadow: inset 0 2px #fbbf24; }
.page-link:focus-visible { outline: 2px solid #fbbf24; outline-offset: -2px; }
</style>
