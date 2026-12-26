<!-- Pops each new trophy up, once nothing is in the air. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTrophyWatch } from '~/composables/useTrophyWatch'
import { useFlameoutStore } from '~/stores/flameout'
import { useLadderStore } from '~/stores/ladder'
import { usePigeonStore } from '~/stores/pigeon'
import { TROPHY_KEY, useTrophyStore } from '~/stores/trophies'
import { play } from '~/utils/casinoAudio'
import { TROPHIES } from '~/utils/trophies'

const SHOW_MS = 4500
const crash = useFlameoutStore()
const ladder = useLadderStore()
const pigeon = usePigeonStore()
const trophies = useTrophyStore()
const route = useRoute()

/** Only the game on screen counts: another one may have been left in mid-air. */
const busy = computed(() => {
  const at = route.path.replace(/\/+$/, '')
  if (at === '/game') return crash.phase === 'RUNNING'
  if (at === '/ladder') return ladder.phase === 'climbing'
  return at === '/pigeon' && pigeon.phase === 'flying'
})

const showing = ref<string[]>([])
let timer: ReturnType<typeof setTimeout> | null = null
function next() {
  if (timer !== null || busy.value || trophies.waiting.length === 0) return
  showing.value = trophies.waiting.splice(0)
  play('win')
  timer = setTimeout(() => {
    timer = null
    showing.value = []
    next()
  }, SHOW_MS)
}
// Another tab earned one: take it, or the next save here would drop it
function onStorage(e: StorageEvent) {
  if (e.key === TROPHY_KEY) trophies.load()
}
onMounted(() => {
  trophies.ready()
  window.addEventListener('storage', onStorage)
})
useTrophyWatch()
// Not immediate: this also runs while the page is prerendered
watch([() => trophies.waiting.length, busy], next)
onMounted(next)
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorage)
  if (timer !== null) clearTimeout(timer)
})

const RANK = ['platinum', 'gold', 'silver', 'bronze'] as const
const won = computed(() => TROPHIES.filter(t => showing.value.includes(t.id)))
const best = computed(() => RANK.find(r => won.value.some(t => t.tier === r)) ?? 'bronze')
</script>

<template>
  <div
    class="holder"
    role="status"
  >
    <Transition name="pop">
      <div
        v-if="won.length > 0"
        class="toast"
        data-test="trophy-toast"
      >
        <TrophyCup
          :tier="best"
          class="cup"
        />
        <div>
          <span>{{ won.length === 1 ? 'Trophy unlocked' : `${won.length} trophies unlocked` }}</span>
          <b>{{ won.map(t => t.name).join(', ') }}</b>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* never in the way: a tap goes straight through to the game */
.holder { position: fixed; z-index: 100; top: 42px; left: 0; right: 0; display: flex; justify-content: center; padding: 0 12px; pointer-events: none; }
.toast { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 14px; align-items: center; max-width: 460px; padding: 8px 26px 8px 18px; border: 3px solid #ffd24a; border-radius: 40px; background: #12062e; color: #fff; box-shadow: 0 0 40px #ffd23f99; }
.cup { width: 40px; }
.toast span { display: block; font-size: 13px; color: #ffe27a; }
.toast b { display: block; font-size: 17px; line-height: 1.2; }
.pop-enter-active { transition: transform .45s cubic-bezier(.2, 1.5, .4, 1), opacity .2s; }
.pop-leave-active { transition: transform .3s ease-in, opacity .3s; }
.pop-enter-from, .pop-leave-to { transform: translateY(-120%); opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .pop-enter-active, .pop-leave-active { transition: opacity .2s; }
  .pop-enter-from, .pop-leave-to { transform: none; }
}
</style>
