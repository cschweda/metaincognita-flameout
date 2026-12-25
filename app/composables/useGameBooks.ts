import { currentGame, isGame, isOwnGame } from '~/utils/current-game'

/**
 * For the pages about a game: which one, and its saved session. The six crash
 * games share a session, so it only belongs to the one it was played on.
 */
export function useGameBooks() {
  const route = useRoute()
  const crash = useFlameoutStore()
  const engine = useFlameoutEngine()
  const own = { ladder: useLadderStore(), pigeon: usePigeonStore() }

  onMounted(() => {
    if (!crash.isPlaying) crash.loadFromLocalStorage()
    // A round may have crashed while no page was running it: settle it, so
    // these numbers include it. Never starts a new round.
    engine.resolveInterrupted()
    for (const store of Object.values(own)) store.load()
    watch(() => route.query.game, (game) => {
      if (isGame(game)) currentGame.value = game
    }, { immediate: true })
  })

  const ownKey = computed(() => isOwnGame(currentGame.value) ? currentGame.value : null)
  const ownStore = computed(() => ownKey.value && own[ownKey.value].active ? own[ownKey.value] : null)
  const hasCrash = computed(() => crash.isPlaying && crash.settings.gameMode === currentGame.value)
  /** A crash session that belongs to another game */
  const otherCrash = computed(() => crash.isPlaying && !ownKey.value && !hasCrash.value ? crash.settings.gameMode : null)
  const edge = computed(() => ownStore.value?.houseEdgePercent ?? (hasCrash.value ? crash.settings.houseEdgePercent : 3))

  return { game: currentGame, crash, ownKey, ownStore, hasCrash, otherCrash, edge }
}
