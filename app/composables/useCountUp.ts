import { onScopeDispose, ref, watch } from 'vue'
import type { Ref } from 'vue'

const MS = 700

/** A number that rolls up to its new value, like a credit meter. It drops at once: money you bet is gone. */
export function useCountUp(value: () => number): Ref<number> {
  const shown = ref(value())
  let frame = 0
  watch(value, (to) => {
    cancelAnimationFrame(frame)
    const from = shown.value
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (to <= from || still) {
      shown.value = to
      return
    }
    const start = performance.now()
    const step = () => {
      const share = Math.min(1, (performance.now() - start) / MS)
      shown.value = Math.round(from + (to - from) * share)
      if (share < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  })
  onScopeDispose(() => cancelAnimationFrame(frame))
  return shown
}
