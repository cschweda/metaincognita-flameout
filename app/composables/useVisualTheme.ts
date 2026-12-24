import { computed, onMounted, readonly, ref } from 'vue'
import { DEFAULT_THEME, themeById } from '~/visual-themes'
import type { VisualThemeId } from '~/visual-themes'

export const LOOK_STORAGE_KEY = 'flameout-look'

// Shared by every caller, and kept apart from the game session: New Game must
// not reset it, and a round must not be able to depend on it.
const themeId = ref<VisualThemeId>(DEFAULT_THEME.id)

/** The chosen look. Reads the saved choice on mount, so prerendered HTML matches. */
export function useVisualTheme() {
  onMounted(() => {
    try {
      themeId.value = themeById(localStorage.getItem(LOOK_STORAGE_KEY)).id
    } catch {
      // Storage can be blocked — keep whatever this visit is using
    }
  })

  function setTheme(id: VisualThemeId) {
    themeId.value = id
    try {
      localStorage.setItem(LOOK_STORAGE_KEY, id)
    } catch {
      // localStorage may be full or unavailable — the choice lasts this visit
    }
  }

  return { themeId: readonly(themeId), theme: computed(() => themeById(themeId.value)), setTheme }
}
