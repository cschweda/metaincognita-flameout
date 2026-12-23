<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { clampNumber } from '~/utils/flameout-math'
import { track } from '~/utils/analytics'
import { biggestRound } from '~/utils/flameout-stat-details'
import type { StatKey } from '~/utils/flameout-stat-details'

const store = useFlameoutStore()
const analytics = useFlameoutAnalytics()

const stats = computed(() => analytics.sessionStats.value)

function formatPercent(n: number): string {
  return `${(n * 100).toFixed(1)}%`
}

// Every stat is a button that opens its explanation and the data behind it.
const openStat = ref<StatKey | null>(null)
watch(openStat, (stat) => {
  if (stat) track('Stat Detail Opened', { stat })
})
const biggestWin = computed(() => biggestRound(store.roundHistory, 'win'))
const biggestLoss = computed(() => biggestRound(store.roundHistory, 'loss'))

const interactive = 'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-400'
// The dotted underline on the label is the cue that a row opens something.
const rowClass = `w-full min-h-6 flex items-center justify-between gap-2 text-left text-neutral-400 rounded -mx-1 px-1 py-0.5 hover:bg-neutral-800/70 hover:text-neutral-200 [&>span:first-child]:underline [&>span:first-child]:decoration-dotted [&>span:first-child]:decoration-neutral-600 [&>span:first-child]:underline-offset-4 ${interactive}`
const tileClass = `w-full text-left bg-neutral-900/60 rounded-lg p-2.5 hover:bg-neutral-800/80 ${interactive}`

const activeTab = ref<'session' | 'probability'>('session')
const probInput = ref(2)
// A cleared or nonsense input must not compute P = 100% — clamp before math
const probTarget = computed(() => clampNumber(probInput.value, 1.01, 1000, 2))
const probResult = computed(() => {
  const p = analytics.getProbability(probTarget.value)
  const ev = analytics.getExpectedValue()
  const breakEven = analytics.getBreakEvenRate(probTarget.value)
  return { probability: p, ev, breakEven }
})
</script>

<template>
  <div class="h-full flex flex-col bg-neutral-950 overflow-hidden">
    <!-- Tab bar -->
    <div class="flex border-b border-neutral-800 shrink-0">
      <button
        class="flex-1 py-2 text-xs font-medium text-center transition-colors"
        :class="activeTab === 'session' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
        :aria-pressed="activeTab === 'session'"
        @click="activeTab = 'session'"
      >
        Session
      </button>
      <button
        class="flex-1 py-2 text-xs font-medium text-center transition-colors"
        :class="activeTab === 'probability' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-neutral-400 hover:text-neutral-300'"
        :aria-pressed="activeTab === 'probability'"
        @click="activeTab = 'probability'"
      >
        Probability
      </button>
    </div>

    <!-- Content -->
    <div
      class="flex-1 overflow-y-auto p-3 space-y-4"
      tabindex="0"
      role="region"
      aria-label="Session statistics"
    >
      <!-- Session tab -->
      <template v-if="activeTab === 'session'">
        <!-- Balance -->
        <div class="text-center pb-3 border-b border-neutral-800">
          <div class="text-xs text-neutral-400 uppercase tracking-wider">
            Balance
          </div>
          <div class="text-2xl font-bold text-neutral-100 font-mono mt-1">
            {{ formatCents(store.bankroll.balance) }}
          </div>
          <div
            class="text-xs font-mono mt-0.5"
            :class="store.profitLoss >= 0 ? 'text-emerald-400' : 'text-red-400'"
          >
            {{ store.profitLoss >= 0 ? '+' : '' }}{{ formatCents(store.profitLoss) }}
          </div>
          <div
            v-if="store.showProfitSplit"
            class="text-[11px] font-mono mt-1 text-neutral-400"
          >
            crash
            <span :class="store.crashProfitLoss >= 0 ? 'text-emerald-400' : 'text-red-400'">{{ store.crashProfitLoss >= 0 ? '+' : '' }}{{ formatCents(store.crashProfitLoss) }}</span>
            · side game
            <span :class="store.bankroll.sideGameNet >= 0 ? 'text-emerald-400' : 'text-red-400'">{{ store.bankroll.sideGameNet >= 0 ? '+' : '' }}{{ formatCents(store.bankroll.sideGameNet) }}</span>
          </div>
        </div>

        <!-- Quick stats grid -->
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-haspopup="dialog"
            :class="tileClass"
            @click="openStat = 'rounds'"
          >
            <span class="block text-[10px] text-neutral-400 uppercase">
              Rounds
            </span>
            <span class="block text-sm font-bold text-neutral-200 font-mono">
              {{ stats.roundsPlayed }}
            </span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="tileClass"
            @click="openStat = 'winRate'"
          >
            <span class="block text-[10px] text-neutral-400 uppercase">
              Win Rate
            </span>
            <span class="block text-sm font-bold text-neutral-200 font-mono">
              {{ formatPercent(stats.winRate) }}
            </span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="tileClass"
            @click="openStat = 'wagered'"
          >
            <span class="block text-[10px] text-neutral-400 uppercase">
              Wagered
            </span>
            <span class="block text-sm font-bold text-neutral-200 font-mono">
              {{ formatCents(stats.totalWagered) }}
            </span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="tileClass"
            @click="openStat = 'rtp'"
          >
            <span class="block text-[10px] text-neutral-400 uppercase">
              RTP
            </span>
            <span
              class="block text-sm font-bold font-mono"
              :class="stats.empiricalRTP >= 1 ? 'text-emerald-400' : 'text-amber-400'"
            >
              {{ stats.roundsPlayed > 0 ? formatPercent(stats.empiricalRTP) : '—' }}
            </span>
          </button>
        </div>

        <!-- Streaks -->
        <div class="space-y-0.5 text-xs">
          <div class="text-neutral-400 uppercase tracking-wider text-[10px] font-medium pb-1">
            Streaks
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'currentStreak'"
          >
            <span>Current</span>
            <span
              class="font-mono font-bold"
              :class="stats.currentStreak > 0 ? 'text-emerald-400' : stats.currentStreak < 0 ? 'text-red-400' : 'text-neutral-400'"
            >
              {{ stats.currentStreak > 0 ? `W${stats.currentStreak}` : stats.currentStreak < 0 ? `L${Math.abs(stats.currentStreak)}` : '—' }}
            </span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'bestWin'"
          >
            <span>Longest Win</span>
            <span class="font-mono text-emerald-400">{{ stats.longestWinStreak }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'worstLoss'"
          >
            <span>Longest Loss</span>
            <span class="font-mono text-red-400">{{ stats.longestLossStreak }}</span>
          </button>
        </div>

        <!-- Financial details -->
        <div class="space-y-0.5 text-xs">
          <div class="text-neutral-400 uppercase tracking-wider text-[10px] font-medium pb-1">
            Financial
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'peakBalance'"
          >
            <span>Peak Balance</span>
            <span class="font-mono text-neutral-300">{{ formatCents(stats.peakBalance) }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'maxDrawdown'"
          >
            <span>Max Drawdown</span>
            <span class="font-mono text-red-400">{{ formatCents(stats.maxDrawdown) }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'returned'"
          >
            <span>Returned</span>
            <span class="font-mono text-neutral-300">{{ formatCents(stats.totalReturned) }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'biggestWin'"
          >
            <span>Biggest Win</span>
            <span class="font-mono text-emerald-400">{{ biggestWin ? formatCents(biggestWin.profit) : '—' }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'biggestLoss'"
          >
            <span>Biggest Loss</span>
            <span class="font-mono text-red-400">{{ biggestLoss ? formatCents(-biggestLoss.profit) : '—' }}</span>
          </button>
          <button
            v-if="store.settings.gameMode !== 'classic' || store.bankroll.sideGameNet !== 0"
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'sideGame'"
          >
            <span>Side Game <span class="text-neutral-400">(not in RTP)</span></span>
            <span
              class="font-mono"
              :class="store.bankroll.sideGameNet >= 0 ? 'text-emerald-400' : 'text-red-400'"
            >
              {{ store.bankroll.sideGameNet >= 0 ? '+' : '' }}{{ formatCents(store.bankroll.sideGameNet) }}
            </span>
          </button>
        </div>

        <!-- Crash stats -->
        <div class="space-y-0.5 text-xs">
          <div class="text-neutral-400 uppercase tracking-wider text-[10px] font-medium pb-1">
            Crash Points
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'averageCrash'"
          >
            <span>Average</span>
            <span class="font-mono text-amber-400">{{ store.roundHistory.length ? `${analytics.averageCrashPoint.value.toFixed(2)}×` : '—' }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'medianCrash'"
          >
            <span>Median</span>
            <span class="font-mono text-amber-400">{{ store.roundHistory.length ? `${analytics.medianCrashPoint.value.toFixed(2)}×` : '—' }}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'instant'"
          >
            <span :title="`Share of rounds so far that were forced to crash at 1.00×. Over many rounds this approaches the ${store.settings.houseEdgePercent}% house edge.`">Forced instant crashes</span>
            <span class="font-mono text-red-400">{{ formatPercent(analytics.instantCrashRate.value) }}</span>
          </button>
        </div>

        <!-- Config reminder -->
        <div class="pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'houseEdge'"
          >
            <span>House Edge</span>
            <span>{{ store.settings.houseEdgePercent }}%</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'theoreticalRtp'"
          >
            <span>Theoretical RTP</span>
            <span>{{ ((1 - store.settings.houseEdgePercent / 100) * 100).toFixed(1) }}%</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            :class="rowClass"
            @click="openStat = 'speed'"
          >
            <span>Speed</span>
            <span>{{ store.settings.speedFactor }}×</span>
          </button>
        </div>
      </template>

      <!-- Probability tab -->
      <template v-if="activeTab === 'probability'">
        <div class="space-y-4">
          <div class="space-y-2">
            <label class="text-xs text-neutral-400">Target Multiplier</label>
            <div class="flex items-center gap-2">
              <input
                v-model.number="probInput"
                aria-label="Target multiplier"
                type="number"
                :min="1.01"
                :max="1000"
                step="0.1"
                class="w-full bg-neutral-800 border border-neutral-700 rounded px-3 py-2 text-sm text-neutral-200 font-mono focus:border-amber-500 focus:outline-none"
              >
              <span class="text-neutral-400 text-sm">×</span>
            </div>
            <input
              v-model.number="probInput"
              aria-label="Target multiplier slider"
              type="range"
              :min="1.01"
              :max="100"
              step="0.01"
              class="w-full accent-amber-500"
            >
          </div>

          <div class="space-y-2 text-sm">
            <div class="bg-neutral-900/60 rounded-lg p-3 space-y-2">
              <div class="flex justify-between text-neutral-400">
                <span>P(reaching {{ probTarget.toFixed(2) }}×)</span>
                <span class="font-mono text-amber-400 font-bold">
                  {{ (probResult.probability * 100).toFixed(2) }}%
                </span>
              </div>
              <div class="flex justify-between text-neutral-400">
                <span>Implied odds</span>
                <span class="font-mono text-neutral-300">
                  ~1 in {{ (1 / probResult.probability).toFixed(1) }}
                </span>
              </div>
              <div class="flex justify-between text-neutral-400">
                <span>Break-even rate</span>
                <span class="font-mono text-neutral-300">
                  {{ (probResult.breakEven * 100).toFixed(2) }}%
                </span>
              </div>
              <div class="flex justify-between text-neutral-400">
                <span>EV per $1</span>
                <span class="font-mono text-red-400">
                  {{ probResult.ev >= 0 ? '+' : '' }}${{ probResult.ev.toFixed(4) }}
                </span>
              </div>
            </div>

            <p class="text-[10px] text-neutral-400 leading-relaxed">
              The EV is {{ probResult.ev.toFixed(4) }} per dollar regardless of cashout target.
              This is the house edge: {{ store.settings.houseEdgePercent }}%. No strategy changes this.
            </p>
          </div>

          <!-- Common targets reference -->
          <div class="space-y-1.5">
            <div class="text-[10px] text-neutral-400 uppercase tracking-wider font-medium">
              Common Targets
            </div>
            <div
              v-for="m in [1.5, 2, 3, 5, 10, 20, 50, 100]"
              :key="m"
              class="flex justify-between text-xs text-neutral-400"
            >
              <span>{{ formatMultiplier(m) }}</span>
              <span class="font-mono">{{ (analytics.getProbability(m) * 100).toFixed(1) }}%</span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <FlameoutStatDetail v-model:stat="openStat" />
  </div>
</template>
