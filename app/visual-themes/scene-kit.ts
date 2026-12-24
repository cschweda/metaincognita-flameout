import { TEXT_ROWS, textColumns, textPixels } from './pixel-text'
import type { SceneState } from './types'

/** What the livelier looks share: painting helpers, lettering, and the mood
 *  that makes a scene follow the game. */
export type Ctx = CanvasRenderingContext2D
export const TAU = Math.PI * 2

export function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

/** A filled shape with a line around it. The path closes itself: closing again
 *  after a roundRect leaves a dot at its corner. */
export function outlined(c: Ctx, fill: string | CanvasGradient, line: string, width: number, path: () => void) {
  c.beginPath()
  path()
  c.lineJoin = 'round'
  c.lineWidth = width
  c.strokeStyle = line
  c.stroke()
  c.fillStyle = fill
  c.fill()
}

export function starPath(ctx: Ctx, x: number, y: number, r: number, inner = 0.55) {
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 - Math.PI / 2
    const reach = i % 2 ? r * inner : r
    ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach)
  }
  ctx.closePath()
}

/** An off-screen picture in CSS pixels, sharp at the screen's density. */
export function picture(w: number, h: number, dpr: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * dpr))
  canvas.height = Math.max(1, Math.round(h * dpr))
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.scale(dpr, dpr)
    paint(ctx)
  }
  return canvas
}

/** Repeatable "random" numbers, so a resize keeps the same scenery. */
export function scatter(seed: number): () => number {
  let n = seed
  return () => {
    n = (n * 16807) % 2147483647
    return n / 2147483647
  }
}

export function letters(ctx: Ctx, text: string, x: number, y: number, size: number, fill: string) {
  ctx.font = `900 ${Math.round(size)}px system-ui`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

/** Polished metal: light, dark, light again */
export function plated(ctx: Ctx, top: number, bottom: number): CanvasGradient {
  const metal = ctx.createLinearGradient(0, top, 0, bottom)
  metal.addColorStop(0, '#fff3b0')
  metal.addColorStop(0.45, '#ffd23f')
  metal.addColorStop(0.6, '#b8720a')
  metal.addColorStop(1, '#ffe07a')
  return metal
}

/** A closed outline through points given in units of `r`. */
export function trace(ctx: Ctx, x: number, y: number, r: number, points: readonly (readonly [number, number])[]) {
  for (const [dx, dy] of points) ctx.lineTo(x + dx * r, y + dy * r)
  ctx.closePath()
}

// ── Mood: the scene follows the game ────────────────────────────────────────

type Rgb = readonly [number, number, number]
/** Four sky colors, top to horizon */
export type Sky = readonly Rgb[]
export const sky = (...colors: string[]): Sky =>
  colors.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb)

/** Between rounds, at takeoff, in a long flight, after a win, after a loss */
export type Skies = Record<'idle' | 'flight' | 'rush' | 'win' | 'loss', Sky>

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixSky = (a: Sky, b: Sky, t: number): Sky =>
  a.map((color, i) => color.map((v, k) => mix(v, b[i]![k]!, t)) as unknown as Rgb)

export interface Mood {
  sky: Sky
  /** How hard everything runs: 0 stopped, 1 a normal flight */
  speed: number
  /** Lights, beams and color, 0 to 1 */
  power: number
  /** Height of the sun: 0 on the horizon, 1 risen, -1 set */
  sun: number
}

/** 0 at 1×, 1 from 10× up; a log scale, so 2× already shows. */
export const heatOf = (multiplier: number) => Math.max(0, Math.min(Math.log10(Math.max(multiplier, 1)), 1))

/** What the scene is heading for, given what the player can see right now. */
export function moodFor(scene: Pick<SceneState, 'phase' | 'won' | 'multiplier'>, skies: Skies): Mood {
  if (scene.phase === 'RUNNING') {
    const heat = heatOf(scene.multiplier)
    return { sky: mixSky(skies.flight, skies.rush, heat), speed: 1 + heat * 3.5, power: 0.55 + heat * 0.45, sun: heat * 0.6 }
  }
  if (scene.phase === 'BUSTED' || (scene.phase === 'CRASHED' && !scene.won)) {
    return { sky: skies.loss, speed: 0, power: 0, sun: -1 }
  }
  if (scene.phase === 'CRASHED') return { sky: skies.win, speed: 0.5, power: 1, sun: 1 }
  return { sky: skies.idle, speed: 0.25, power: 0.45, sun: 0 }
}

/** Time for a change of mood to be about two thirds done, in ms */
const MOOD_MS = 320

/** Eases from mood to mood and keeps the scene's own clock, frame by frame. */
export function createMoodClock(goalFor: (scene: SceneState) => Mood) {
  let mood: Mood | null = null
  let time = 0
  let flown = 0
  let last = 0
  return (scene: SceneState) => {
    // Per millisecond, not per frame; a tab coming back must not jump
    const dt = Math.min(Math.max(scene.globalTime - last, 0), 50)
    last = scene.globalTime
    const goal = goalFor(scene)
    const t = 1 - Math.exp(-dt / MOOD_MS)
    // Reduced motion paints a finished round once, so it goes straight there
    mood = !mood || scene.reducedMotion
      ? goal
      : {
          sky: mixSky(mood.sky, goal.sky, t),
          speed: mix(mood.speed, goal.speed, t),
          power: mix(mood.power, goal.power, t),
          sun: mix(mood.sun, goal.sun, t)
        }
    if (!scene.reducedMotion) {
      time += dt
      flown += dt * 0.001 * mood.speed
    }
    // `flown` is one distance; every layer moves by its own share of it
    return { mood, time, flown }
  }
}

export function drawSky(c: Ctx, w: number, floor: number, colors: Sky) {
  const gradient = c.createLinearGradient(0, 0, 0, floor)
  const stops = [0, 0.45, 0.8, 1]
  colors.forEach((rgb, i) => gradient.addColorStop(stops[i]!, `rgb(${rgb.map(Math.round).join()})`))
  c.fillStyle = gradient
  c.fillRect(0, 0, w, floor + 1)
}

// ── Lettering ───────────────────────────────────────────────────────────────

/** The words over a finished round. A loss is never dressed up as a win. */
export function verdict(scene: Pick<SceneState, 'phase' | 'won' | 'cashedOut'>): string | null {
  if (scene.phase !== 'CRASHED') return null
  if (!scene.won) return 'GAME OVER'
  // Short It wins on the explosion itself
  return scene.cashedOut ? 'CASHED OUT' : 'CALLED IT!'
}

export interface LetterStyle {
  ink: string
  edge: string
  face: (row: number) => string
  /** Letters made of balls instead of squares */
  round?: boolean
}

/** Returns where the letters went, for looks that do more to them. */
export function drawLettering(ctx: Ctx, w: number, h: number, text: string, style: LetterStyle) {
  const px = Math.max(2, Math.floor(Math.min(w * 0.62 / textColumns(text), h * 0.2 / TEXT_ROWS)))
  const left = Math.round((w - textColumns(text) * px) / 2)
  const top = Math.round(h * 0.38)
  const cells = textPixels(text)
  const layer = (dx: number, dy: number, grow: number, fill: (row: number) => string) => {
    for (const cell of cells) {
      const x = left + cell.x * px + dx
      const y = top + cell.y * px + dy
      ctx.fillStyle = fill(cell.y)
      if (style.round) {
        ctx.beginPath()
        ctx.arc(x + px / 2, y + px / 2, px * 0.6 + grow, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillRect(x - grow, y - grow, px + grow * 2, px + grow * 2)
      }
    }
  }
  // Outlines scale with the letters, or they fill the gaps on a phone
  const edge = Math.round(px * 0.6)
  layer(px, px, edge, () => style.ink)
  layer(0, 0, edge, () => style.edge)
  layer(0, 0, Math.max(1, Math.round(px * 0.25)), () => style.ink)
  layer(0, 0, 0, style.face)
  return { left, top, px, cells }
}
