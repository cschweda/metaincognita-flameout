import { DEEP_SPACE } from './deep-space'
import { NEON_ARCADE } from './neon-arcade'
import type { VisualTheme } from './types'

export type { Backdrop, SceneState, VisualTheme, VisualThemeId } from './types'

/** In the order the picker shows them; the first is the default. */
export const VISUAL_THEMES: readonly VisualTheme[] = [DEEP_SPACE, NEON_ARCADE]
export const DEFAULT_THEME: VisualTheme = DEEP_SPACE

/** Whatever was saved, including a look since removed, ends up on a real look. */
export function themeById(id: unknown): VisualTheme {
  return VISUAL_THEMES.find(theme => theme.id === id) ?? DEFAULT_THEME
}
