import type { BackgroundOptions, Particle, SidePieces } from '~/utils/canvas-draw'

export type VisualThemeId = 'deep-space' | 'neon-arcade' | 'sugar-rush' | 'vegas-meltdown' | 'dragons-hoard'

/**
 * What a look may react to. It is only ever told what is already on screen:
 * the crash point must never be added here, or the scenery could give it away.
 */
export interface SceneState extends BackgroundOptions {
  /** The settled result; false until there is one */
  won: boolean
  /** How far the flight has come toward the next dashed line, 0 to 1 */
  approach: number
}

/** One stroke along the flight curve; no `color` means the multiplier's own. */
export interface CurvePass {
  width: number
  alpha: number
  blur: number
  color?: string
  /** Stripes across the line, as in setLineDash */
  dash?: readonly number[]
}

/** The moving picture behind the game. One per canvas: it holds positions. */
export interface Backdrop {
  resize: (w: number, h: number, dpr: number) => void
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, scene: SceneState) => void
}

/**
 * A look for the crash game: pictures and colors only. Nothing here can reach
 * the store, so a look cannot change odds, payouts or timing.
 */
export interface VisualTheme {
  id: VisualThemeId
  name: string
  createBackdrop: () => Backdrop
  curveColor: (multiplier: number) => string
  /** Strokes of the live curve, bottom one first */
  curve: readonly CurvePass[]
  /** Curve left behind once the round is over */
  curveAfter: { won: string, lost: string }
  drawFlyer: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string,
    scale: number,
    reducedMotion: boolean,
    time: number
  ) => void
  /** Crates, slot triggers and reels */
  pieces: SidePieces
  drawParticles: (ctx: CanvasRenderingContext2D, particles: Particle[]) => void
  burst: { colors: readonly string[], count: number, size: number }
  /** Confetti for a round that made money; null for none. Never for a loss. */
  celebration: { colors: readonly string[], count: number, size: number } | null
  /** Drawn last, over the whole picture */
  drawOverlay?: (ctx: CanvasRenderingContext2D, w: number, h: number, scene: SceneState) => void
  /** Multiplier lines, target lines and hints, set to be readable on the scene */
  guides: {
    /** Opacity of the lines and their labels, and how much a high multiplier adds */
    line: readonly [base: number, gain: number]
    label: readonly [base: number, gain: number]
    /** A plate behind the labels, for a busy scene */
    plate: string | null
    target: string
    targetWidth: number
    hint: string
    /** Outline for text drawn on the scene, where it needs one */
    textEdge: string | null
    /** Top of the side-game total, clear of any trim along the edge */
    hudTop: number
  }
  /** CSS variables for the page around the canvas (see .look in main.css) */
  vars: Record<`--look-${string}`, string>
}
