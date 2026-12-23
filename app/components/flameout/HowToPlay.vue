<script setup lang="ts">
import { GAME_MODES } from '~/types/flameout'
import { track } from '~/utils/analytics'

const store = useFlameoutStore()

const SEEN_KEY = 'flameout-how-to-play-seen'

const show = ref(false)

const mode = computed(() => store.settings.gameMode)

// The three modes that change the bet itself explain themselves once each
const seenKey = computed(() =>
  ['double', 'short', 'predictor'].includes(mode.value) ? `${SEEN_KEY}-${mode.value}` : SEEN_KEY)

interface Step { title: string, text: string, tone: string }

const steps = computed<Step[]>(() => {
  const bet = { title: 'Place your bet', text: 'Set your bet amount, then click the green Place Bet button or press Space.', tone: 'bg-emerald-600/20 text-emerald-400' }
  const rise = { title: 'Watch the multiplier rise', text: 'It starts at 1.00× and climbs. Your potential payout is your bet times the multiplier. It can crash at any moment.', tone: 'bg-amber-600/20 text-amber-400' }
  const cash = { title: 'Cash out before the crash', text: 'Hit the big Cash Out button or press Space to lock in your winnings. If the game crashes first, you lose your bet.', tone: 'bg-orange-600/20 text-orange-400' }
  const edge = store.settings.houseEdgePercent
  const instant = `About ${edge}% of rounds crash instantly at 1.00× and everyone loses. That is the house edge. Over time, no strategy beats it, and the stats panel will show you.`
  const catchStep = (text: string) => ({ title: 'The catch', text, tone: 'bg-red-600/20 text-red-400' })

  switch (mode.value) {
    case 'double': return [
      { ...bet, title: 'Place two bets', text: 'Set an amount and an auto-cashout for each. They start at $10 on 1.5× and $10 on 5×. Clear the second amount to play just one.' },
      { ...rise, text: 'Both bets ride the same flight, so one crash takes whatever is still riding.' },
      { ...cash, title: 'Cash them out separately', text: 'Each bet has its own button. Space cashes bet 1, then bet 2.' },
      catchStep(`Each bet pays the house its ${edge}%, so two bets cost twice as much as one. Watch how often the safe bet wins and the round still loses money.`)
    ]
    case 'short': return [
      { ...bet, title: 'Bet on the crash', text: 'Pick a target. You win if the round crashes before the multiplier gets there.' },
      { ...rise, title: 'Then hope it blows up', text: 'There is no cash-out button. The moment the multiplier reaches your target, the bet is lost.' },
      { ...cash, title: 'Low targets pay more', text: 'A crash below 1.20× is rare and pays well. A crash below 5× is likely and pays little.' },
      catchStep(`Instant crashes are your wins now, so the edge moves into the payout: a short below 2× pays a little less than the odds deserve. You still give up ${edge}% on average.`)
    ]
    case 'predictor': return [
      bet,
      { ...rise, title: 'Read the signal', text: 'A made-up signal service says how far each flight will safely go. Follow it, ignore it, or pay play money for VIP.' },
      cash,
      catchStep('The calls are random numbers. The scoreboard compares what the service claims with what came true, and with plain chance. Sites and apps that sell crash predictions cannot do any better.')
    ]
    default: return [bet, rise, cash, catchStep(instant)]
  }
})

function hasSeen(key: string): boolean {
  // localStorage can throw in strict privacy modes — treat that as unseen
  // (the dismissal just won't persist), never as a crash on mount.
  try {
    return localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

onMounted(async () => {
  // Skip modal in demo mode
  const params = new URLSearchParams(window.location.search)
  if (params.has('demo')) return

  // On a reload the game page restores the session, and with it the mode, in
  // its own onMounted, which runs after this one
  await nextTick()
  if (hasSeen(seenKey.value)) return
  show.value = true
  // Sent on the first showing of any kind, so it still counts new players
  if (!hasSeen(SEEN_KEY)) track('How To Play Shown')
})

function dismiss() {
  show.value = false
  try {
    localStorage.setItem(SEEN_KEY, '1')
    localStorage.setItem(seenKey.value, '1')
  } catch {
    // localStorage may be full or unavailable
  }
}
</script>

<template>
  <UModal
    v-model:open="show"
    title="How to Play"
    :description="GAME_MODES.find(m => m.id === mode)?.tagline"
  >
    <template #body>
      <div class="space-y-4">
        <div
          v-for="(step, index) in steps"
          :key="step.title"
          class="flex gap-3"
        >
          <div
            class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-sm"
            :class="step.tone"
          >
            {{ index === steps.length - 1 ? '!' : index + 1 }}
          </div>
          <div>
            <p class="text-neutral-200 font-medium text-sm">
              {{ step.title }}
            </p>
            <p class="text-neutral-400 text-xs mt-0.5">
              {{ step.text }}
            </p>
          </div>
        </div>
      </div>

      <!-- Tips -->
      <div class="rounded-lg bg-neutral-900/80 border border-neutral-800 p-3 space-y-1.5 mt-4">
        <p class="text-[10px] text-neutral-400 uppercase tracking-wider font-medium">
          Tips
        </p>
        <p
          v-if="mode !== 'short'"
          class="text-xs text-neutral-400"
        >
          <strong class="text-neutral-400">Auto-cashout:</strong> Set a target multiplier and it cashes out automatically when reached.
        </p>
        <p class="text-xs text-neutral-400">
          <strong class="text-neutral-400">Auto-bet:</strong> Automatically places the same bet each round — a quick way to observe the math hands-free.
        </p>
        <p class="text-xs text-neutral-400">
          <strong class="text-neutral-400">Stats sidebar:</strong> Shows your session stats, and a probability calculator for any multiplier target.
        </p>
      </div>

      <button
        class="w-full py-3 mt-4 rounded-xl bg-gradient-to-r from-amber-700 to-orange-700 hover:from-amber-800 hover:to-orange-800 text-white font-bold text-base transition-all active:scale-[0.98]"
        @click="dismiss"
      >
        Got it — let's play
      </button>
    </template>
  </UModal>
</template>
