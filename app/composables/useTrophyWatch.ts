import { watch } from 'vue'
import { useFlameoutStore } from '~/stores/flameout'
import { useLadderStore } from '~/stores/ladder'
import { useTrophyStore } from '~/stores/trophies'
import { bestRung } from '~/utils/flameout-ladder'
import { fromRound } from '~/utils/trophies'

/**
 * Hands out the trophies for crash rounds and Ladder runs. It only reads the
 * games. Fountain Pigeon reports itself: its store knows how a hop went before
 * the pigeon gets there, and a trophy must not say so first.
 */
export function useTrophyWatch() {
  const crash = useFlameoutStore()
  const ladder = useLadderStore()
  const trophies = useTrophyStore()

  // One more than before is a round played. Any other step is a session loaded or reset.
  watch(() => crash.nextRoundId, (now, before) => {
    const round = crash.roundHistory.at(-1)
    if (now === before + 1 && round) trophies.played(crash.settings.gameMode, ...fromRound(round, crash.settings))
  })
  watch(() => ladder.runs, (now, before) => {
    if (now !== before + 1) return
    // the page calls a run right by the same half cent
    trophies.climbed(ladder.runChoiceCost < 0.5, ladder.phase === 'cashed' && ladder.rung === bestRung(ladder.houseEdgePercent))
  })
}
