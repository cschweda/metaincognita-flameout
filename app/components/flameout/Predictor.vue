<script setup lang="ts">
import { formatCents, formatMultiplier } from '~/types/flameout'
import { VIP_PRICE_CENTS, stampFor } from '~/utils/flameout-predictor'

/**
 * The fake signal service, and the scoreboard that gives it away. It is shown
 * as a demonstration from the first round: nobody should leave believing it.
 * It is dressed like the apps it mocks, so the notice at the bottom stays
 * plain, high-contrast and always on screen.
 */
const store = useFlameoutStore()
const predictor = computed(() => store.predictor)

const stamp = computed(() => stampFor(predictor.value.signal, store.phase, store.currentRound))

const percent = (part: number, whole: number) => whole > 0 ? `${Math.round(part / whole * 100)}%` : '—'

// There from the first round, so the picture below does not jump when it fills
const rows = computed(() => [
  { name: 'Free calls', tally: predictor.value.free },
  ...(predictor.value.vip ? [{ name: 'VIP calls', tally: predictor.value.paid }] : [])
])

const canBuy = computed(() =>
  store.phase === 'WAITING' && store.bankroll.balance >= VIP_PRICE_CENTS + store.settings.minBet)

function useSignal() {
  store.updateSettings({ autoCashoutTarget: predictor.value.signal })
}
</script>

<template>
  <section
    aria-label="Predictor"
    class="predictor mx-4 shrink-0 text-xs"
    :class="{ vip: predictor.vip }"
  >
    <div class="body">
      <div class="readout">
        <p class="lamp">
          Signal
        </p>
        <p class="call">
          <span class="safe"><span
            v-if="predictor.vip"
            class="badge"
          >VIP</span> Safe to</span>
          <strong>{{ formatMultiplier(predictor.signal) }}</strong>
        </p>
        <div class="claim">
          <p>“{{ predictor.confidence }}% sure”</p>
          <div
            class="meter"
            aria-hidden="true"
          >
            <i :style="{ width: `${predictor.confidence}%` }" />
          </div>
          <span
            v-if="stamp"
            aria-hidden="true"
            class="stamp"
            :class="{ wrong: stamp === 'wrong' }"
          >{{ stamp }}</span>
        </div>
        <span
          role="status"
          class="sr-only"
        >{{ stamp ? `The signal ${stamp === 'wrong' ? 'was wrong' : 'came true'}` : '' }}</span>
      </div>

      <div class="actions">
        <button
          class="use"
          :disabled="store.phase !== 'WAITING'"
          @click="useSignal"
        >
          Use as auto-cashout
        </button>
        <button
          v-if="!predictor.vip"
          class="buy"
          :disabled="!canBuy"
          @click="store.buyVip()"
        >
          Go VIP for {{ formatCents(VIP_PRICE_CENTS) }}
        </button>
      </div>

      <table>
        <caption class="sr-only">
          How often the calls came true
        </caption>
        <thead>
          <tr>
            <td />
            <th
              v-for="heading in ['Claimed', 'Came true', 'Pure chance']"
              :key="heading"
              scope="col"
            >
              {{ heading }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.name"
          >
            <th scope="row">
              {{ row.name }} ({{ row.tally.calls }})
            </th>
            <td>{{ percent(row.tally.claimed, row.tally.calls) }}</td>
            <td class="real">
              {{ percent(row.tally.hits, row.tally.calls) }}
            </td>
            <td>{{ percent(row.tally.chance, row.tally.calls) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="notice">
      <strong>This service is a fake we built.</strong> Its calls are random numbers, picked before the crash point exists.
      No app can predict the next crash in a fair game.
    </p>
  </section>
</template>

<style scoped>
.predictor {
  --trim: #ff3fa4;
  overflow: hidden;
  border: 3px solid var(--trim);
  border-radius: 10px;
  /* A sunburst, as on every ad that ever promised easy money */
  background: repeating-conic-gradient(from 0deg at 18% 60%, #6d0f8f 0 9deg, #4a0a6b 9deg 18deg);
  box-shadow: 0 0 0 2px #2a0540, 0 0 18px #ff3fa466;
  color: #fff;
}
.vip {
  --trim: #ffd23f;
  background: repeating-conic-gradient(from 0deg at 18% 60%, #8f4a00 0 9deg, #6b3400 9deg 18deg);
  box-shadow: 0 0 0 2px #2a1500, 0 0 18px #ffd23f66;
}
.body { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.4rem 1rem; padding: 0.4rem 0.6rem; }

.readout { display: flex; align-items: center; gap: 0.9rem; border: 2px solid #000; border-radius: 6px; background: #041208; padding: 0.3rem 0.7rem; color: #6dff9c; box-shadow: inset 0 0 12px #000; }
.lamp { display: flex; flex-direction: column; align-items: center; gap: 0.2rem; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; color: #ff8a8a; }
.lamp::before { content: ''; width: 12px; height: 12px; border-radius: 50%; background: #ff2f3f; box-shadow: 0 0 10px #ff2f3f; animation: blink 1.4s steps(1) infinite; }
.badge { border-radius: 3px; background: linear-gradient(#fff3b0, #ffc21f); padding: 0 0.35rem; color: #4a2300; }
.call { display: flex; flex-direction: column; line-height: 1.05; }
.safe { font-weight: 700; text-transform: uppercase; }
.call strong { min-width: 5ch; font-family: ui-monospace, monospace; font-size: 1.9rem; font-weight: 900; text-shadow: 0 0 12px #2dff7a; }
.claim { position: relative; width: 7.5rem; font-weight: 700; text-align: center; }
.meter { height: 8px; margin-top: 0.3rem; border: 1px solid #2a7a45; border-radius: 4px; }
.meter i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #ffd23f, #2dff7a); }
/* Lands on the claim, never on the number it judges */
.stamp { position: absolute; inset: 50% auto auto 50%; translate: -50% -50%; rotate: -7deg; border: 3px solid; border-radius: 4px; background: #041208; padding: 0.15rem 0.45rem; color: #4dff8f; font-size: 0.95rem; font-weight: 900; line-height: 1.2; text-transform: uppercase; white-space: nowrap; animation: land 0.22s ease-in; }
.stamp.wrong { background: #1f0206; color: #ff6b78; font-size: 1.25rem; }

.actions { display: flex; flex-direction: column; gap: 0.3rem; }
button { border-radius: 6px; padding: 0.25rem 0.6rem; font-weight: 800; cursor: pointer; }
button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
button:disabled { opacity: 0.55; cursor: default; }
.use { border: 2px solid #fff; background: #2a0540; }
.use:hover:enabled { background: #41106a; }
.buy { border: 2px solid #7a3d00; background: linear-gradient(#fff3b0, #ffd23f 45%, #ff9a1c); color: #3a1a00; }
.buy:hover:enabled { filter: brightness(1.1); }

table { border-radius: 6px; background: #14021fd9; text-align: right; }
th, td { padding: 0.15rem 0.5rem; }
thead th { color: #e4d0f5; font-weight: 400; }
tbody th { font-weight: 400; text-align: left; }
tbody td { font-family: ui-monospace, monospace; }
.real { color: #ffe45c; font-weight: 900; }

.notice { background: #fff; padding: 0.3rem 0.6rem; color: #1a0526; }

@keyframes blink { 50% { background: #4a0a12; box-shadow: none; } }
@keyframes land { from { scale: 2; opacity: 0; } }
@media (max-width: 639px) {
  .body { gap: 0.35rem; }
  .readout { width: 100%; justify-content: space-between; }
  .actions { flex-direction: row; width: 100%; }
  .actions button { flex: 1; padding-inline: 0.3rem; }
  table { width: 100%; }
  th, td { padding-block: 0.05rem; }
}
@media (prefers-reduced-motion: reduce) {
  .lamp::before, .stamp { animation: none; }
}
</style>
