import { ref } from 'vue'
import { GAME_MODES } from '~/types/flameout'
import type { GameChoice, OwnGame } from '~/types/flameout'

/**
 * The game that Stats, Lab, History and Story are about: the one being played,
 * or the one picked on those pages. Only ever written in the browser, so every
 * page is prerendered for the first game on the list.
 */
export const currentGame = ref<GameChoice>('classic')

/** Where a game with its own page and its own session lives. */
export const OWN_PATHS: Record<OwnGame, string> = { ladder: '/ladder', pigeon: '/pigeon' }

/** The pages that every game has. */
export const GAME_PAGES = [
  { path: '/stats', label: 'Stats', icon: 'i-lucide-chart-no-axes-combined' },
  { path: '/lab', label: 'Lab', icon: 'i-lucide-flask-conical' },
  { path: '/history', label: 'History', icon: 'i-lucide-scroll-text' },
  { path: '/story', label: 'Story', icon: 'i-lucide-feather' }
] as const

export const isOwnGame = (game: GameChoice): game is OwnGame => game in OWN_PATHS
export const isGame = (value: unknown): value is GameChoice => GAME_MODES.some(mode => mode.id === value)
export const gameInfo = (game: GameChoice) => GAME_MODES.find(mode => mode.id === game)!
