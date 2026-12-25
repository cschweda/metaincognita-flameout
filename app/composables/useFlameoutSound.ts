import { onMounted, onUnmounted, watch } from 'vue'
import { useFlameoutStore } from '~/stores/flameout'
import { useLadderStore } from '~/stores/ladder'
import { onSoundChange, play, startLoop } from '~/utils/casinoAudio'
import type { LoopHandle } from '~/utils/casinoAudio'

/**
 * Everything the games play. The stores and the round engine know nothing
 * about sound: this listens to what they show, and is silent once the page
 * it belongs to is gone.
 */

/** A crash or a red ball gets this long to itself before the result sounds. */
const RESULT_DELAY_MS = 450
/** The engine tops out at this multiplier. */
const ENGINE_TOP = 20
const BIG_WIN = 10

/** The result in the player's pocket: what came back against what was staked. */
function playResult(paid: number, staked: number) {
  if (paid > staked) play(paid >= staked * BIG_WIN ? 'bigWin' : 'win')
  else play(paid === staked ? 'push' : 'lose')
}

/** Coins for a payout: more for a better multiple, never past the next round. */
function playCoins(paid: number, staked: number) {
  play('coins', Math.min(25, Math.max(3, Math.round(paid / staked * 4))))
}

function useDelayedCue() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => clearTimeout(timer)
  onUnmounted(cancel)
  return {
    cancel,
    later: (cue: () => void, ms = RESULT_DELAY_MS) => {
      cancel()
      timer = setTimeout(cue, ms)
    }
  }
}

/** The crash game. Call it after the page's own onMounted, so that loading a
 *  saved session is not mistaken for the player doing something. */
export function useFlameoutSound() {
  const store = useFlameoutStore()
  const { later, cancel } = useDelayedCue()

  let loop: LoopHandle | null = null
  function stopLoop() {
    loop?.stop()
    loop = null
  }

  function followMultiplier() {
    const multiplier = store.currentRound?.currentMultiplier ?? 1
    loop?.set(Math.min(1, Math.log(multiplier) / Math.log(ENGINE_TOP)))
  }

  /** What is moving on screen: the climbing jet, or reels while it waits. */
  function moving(): 'engine' | 'reel' | null {
    if (store.phase !== 'RUNNING' || store.heldByOtherTab) return null
    return store.jackpotSpinActive ? 'reel' : 'engine'
  }

  function runLoop() {
    stopLoop()
    const kind = moving()
    if (!kind) return
    loop = startLoop(kind)
    if (kind === 'engine') followMultiplier()
  }

  function roundOver() {
    const result = store.roundResult
    if (!result) return
    const { paid, staked } = result
    // Auto-bet plays round after round: one sound each, the one that matters
    if (store.settings.autoBet) {
      if (store.exploded && paid <= staked) play('crash')
      else playResult(paid, staked)
      return
    }
    if (store.exploded) {
      play('crash')
      later(() => {
        if (paid > staked) playCoins(paid, staked)
        playResult(paid, staked)
      })
      return
    }
    if (paid > 0) playCoins(paid, staked)
    playResult(paid, staked)
  }

  let stopListening = () => {}
  onMounted(() => {
    watch(() => store.phase, (phase, before) => {
      if (phase === 'RUNNING') {
        cancel()
        if (!store.settings.autoBet) play('chip')
        play('launch')
      } else if (before === 'RUNNING' && phase === 'CRASHED') {
        roundOver()
      } else if (before === 'BUSTED' && phase !== 'SETUP') {
        play('chips', 8) // a re-buy
      } else if (phase === 'SETUP') {
        cancel()
      }
    })
    watch(moving, runLoop, { immediate: true })
    watch(() => store.currentRound?.currentMultiplier, () => {
      if (moving() === 'engine') followMultiplier()
    })
    // Two Bets: one is out and paid while the other flies on
    watch(() => [store.currentRound?.cashedOut, store.currentRound?.second?.cashedOut], ([first, second], [firstBefore, secondBefore]) => {
      const cashed = (first && firstBefore === false) || (second && secondBefore === false)
      if (cashed && store.phase === 'RUNNING') play('coins', 5)
    })
    watch(() => [store.pendingBet, store.settings.secondBet], () => {
      if (store.phase === 'WAITING') play('chip')
    })
    watch(() => [store.settings.autoBet, store.settings.autoCashoutTarget], () => play('button'))
    watch(() => store.predictor.vip, vip => vip && play('chips', 5))
    // Switched on in mid-flight: pick the engine up again
    stopListening = onSoundChange(runLoop)
  })
  onUnmounted(() => {
    stopListening()
    stopLoop()
  })

  // The side games live on the canvas, which says when something shows there
  return {
    crate: (cents: number) => {
      if (cents > 0) play('coins', 6)
      else play(cents < 0 ? 'lose' : 'click')
    },
    /** One reel stopped; the turning sound ends with the last of the three. */
    reelStop: (reel: number) => {
      if (reel === 3) stopLoop()
      play('click')
    },
    spinResult: (paid: number, staked: number) => {
      if (paid > staked) playCoins(paid, staked)
      playResult(paid, staked)
    }
  }
}

/** The Ladder. It follows the player's own moves, so a session loaded from
 *  storage or taken over from another tab makes no sound. */
export function useLadderSound() {
  const store = useLadderStore()
  const { later, cancel } = useDelayedCue()

  store.$onAction(({ name, after }) => {
    if (name === 'begin' || name === 'climb') {
      after((moved) => {
        if (!moved) return
        if (name === 'begin') play('chip')
        play('drop') // the ball comes out of the bag
        if (store.phase === 'fell') later(() => play('lose'))
      })
      cancel()
    } else if (name === 'cash') {
      after((paid) => {
        if (!paid) return
        playCoins(store.lastPayout, store.bet)
        playResult(store.lastPayout, store.bet)
      })
    } else if (name === 'rebuy') {
      after(() => play('chips', 8))
    }
  })
}

/** Fountain Pigeon. The page calls these as things happen on screen: the store
 *  knows how a hop went before the pigeon does. */
export function usePigeonSound() {
  const { later, cancel } = useDelayedCue()
  return {
    hop: (starting: boolean) => {
      cancel()
      if (starting) play('chip')
      play('flap')
    },
    cleared: () => play('click'),
    soaked: () => {
      play('soak')
      later(() => play('lose'), 1700) // once it is back up
    },
    landed: (paid: number, staked: number) => {
      playCoins(paid, staked)
      playResult(paid, staked)
    },
    rebuy: () => play('chips', 8)
  }
}
