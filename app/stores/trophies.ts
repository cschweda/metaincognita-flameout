import { defineStore } from 'pinia'
import { GAME_MODES } from '~/types/flameout'
import type { GameChoice } from '~/types/flameout'
import { CLIMBS, TROPHIES, followsFrom } from '~/utils/trophies'

export const TROPHY_KEY = 'flameout-trophies'

const known = (raw: unknown, allowed: readonly string[]): string[] =>
  Array.isArray(raw) ? allowed.filter(id => raw.includes(id)) : []

/**
 * The trophy shelf, saved apart from the sessions, so a new game doesn't take
 * them away. Empty until load(): the pages are prerendered, where there is no
 * storage to read. Every change loads first, or a page that hands out a trophy
 * as it opens would save over the shelf.
 */
export const useTrophyStore = defineStore('trophies', {
  state: () => ({
    loaded: false,
    games: [] as string[],
    /** Ladder runs in a row with every choice right */
    climbs: 0,
    earned: [] as string[],
    /** earned, but not shown to the player yet */
    waiting: [] as string[]
  }),

  actions: {
    ready() {
      if (!this.loaded) this.load()
    },

    load() {
      this.loaded = true
      try {
        const raw = JSON.parse(localStorage.getItem(TROPHY_KEY) ?? 'null')
        this.games = known(raw?.games, GAME_MODES.map(g => g.id))
        this.earned = known(raw?.earned, TROPHIES.map(t => t.id))
        this.climbs = Number.isInteger(raw?.climbs) ? Math.min(CLIMBS, Math.max(0, raw.climbs)) : 0
      } catch {
        // damaged or unavailable: start with an empty shelf
      }
    },

    earn(...ids: string[]) {
      this.ready()
      const real = ids.filter(id => TROPHIES.some(t => t.id === id))
      const fresh = [...new Set([...real, ...followsFrom(this.games, this.climbs, [...this.earned, ...real])])]
        .filter(id => !this.earned.includes(id))
      if (fresh.length === 0) return
      this.earned.push(...fresh)
      this.waiting.push(...fresh)
      this.save()
    },

    /** A round of this game is over, and the player has seen how it ended. */
    played(game: GameChoice, ...ids: string[]) {
      this.ready()
      if (!this.games.includes(game)) {
        this.games.push(game)
        this.save()
      }
      this.earn('first-flight', ...ids)
    },

    climbed(allRight: boolean, onBestRung: boolean) {
      this.ready()
      this.climbs = allRight ? Math.min(CLIMBS, this.climbs + 1) : 0
      this.save()
      this.played('ladder', ...(onBestRung ? ['rung'] : []))
    },

    clearAll() {
      this.$reset()
      this.loaded = true
      this.save()
    },

    save() {
      try {
        localStorage.setItem(TROPHY_KEY, JSON.stringify({ games: this.games, climbs: this.climbs, earned: this.earned }))
      } catch {
        // storage full or unavailable: they last until the page closes
      }
    }
  }
})
