import { DEEP_SPACE } from './deep-space'
import { DRAGONS_HOARD } from './dragons-hoard'
import { NEON_ARCADE } from './neon-arcade'
import { SUGAR_RUSH } from './sugar-rush'
import { VEGAS_MELTDOWN } from './vegas-meltdown'
import type { VisualTheme } from './types'

export type { Backdrop, SceneState, VisualTheme, VisualThemeId } from './types'

/** In the order the picker shows them; the first is the default. */
export const VISUAL_THEMES: readonly VisualTheme[] = [DEEP_SPACE, NEON_ARCADE, SUGAR_RUSH, VEGAS_MELTDOWN, DRAGONS_HOARD]
export const DEFAULT_THEME: VisualTheme = DEEP_SPACE

/** Progress from 1× to the next target line ahead; 0 when there is none. */
export function targetApproach(multiplier: number, targets: readonly number[]): number {
  const ahead = targets.filter(target => target > multiplier)
  return ahead.length ? Math.max(0, (multiplier - 1) / (Math.min(...ahead) - 1)) : 0
}

/** Whatever was saved, including a look since removed, ends up on a real look. */
export function themeById(id: unknown): VisualTheme {
  return VISUAL_THEMES.find(theme => theme.id === id) ?? DEFAULT_THEME
}
