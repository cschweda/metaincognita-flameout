import type { Particle } from '~/utils/canvas-draw'
import { SPRITES, pixels } from '~/utils/pixel-art'
import { TEXT_ROWS, textColumns, textPixels } from './pixel-text'
import type { Backdrop, SceneState, VisualTheme } from './types'

type Ctx = CanvasRenderingContext2D

const INK = '#12023a'
const PINK = '#ff2fa0'
const CYAN = '#2df6ff'
const LIME = '#7cff4f'
const YELLOW = '#ffe74a'
const ORANGE = '#ff9a2e'
const RED = '#ff3b6b'
const RAINBOW = [RED, ORANGE, YELLOW, LIME, CYAN, '#9a7bff', PINK] as const

/** Where the floor meets the sky, as a share of the height */
const HORIZON = 0.7

// ── Painted once per size ───────────────────────────────────────────────────

/** An off-screen picture in CSS pixels, sharp at the screen's density. */
function picture(w: number, h: number, dpr: number, paint: (c: Ctx) => void): HTMLCanvasElement {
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

/** Repeatable "random" numbers, so a resize keeps the same stars and city. */
function scatter(seed: number): () => number {
  let n = seed
  return () => {
    n = (n * 16807) % 2147483647
    return n / 2147483647
  }
}

function paintStars(c: Ctx, w: number, h: number) {
  const floor = h * HORIZON
  const random = scatter(7)
  for (let i = 0; i < 90; i++) {
    const size = random() < 0.2 ? 3 : 2
    c.globalAlpha = 0.35 + random() * 0.65
    c.fillStyle = [CYAN, '#ffffff', '#ff9be0'][Math.floor(random() * 3)]!
    c.fillRect(Math.round(random() * w), Math.round(random() * floor * 0.7), size, size)
  }
  c.globalAlpha = 1
  paintPlanet(c, w * 0.17, h * 0.24, Math.min(h * 0.11, w * 0.08))
}

/** Banded, ringed, and in no hurry. */
function paintPlanet(c: Ctx, x: number, y: number, r: number) {
  const ring = (from: number, to: number) => {
    for (const [i, color] of [PINK, YELLOW, CYAN].entries()) {
      c.strokeStyle = color
      c.lineWidth = r * 0.1
      c.beginPath()
      c.ellipse(x, y, r * (1.95 - i * 0.17), r * (0.5 - i * 0.05), -0.3, from, to)
      c.stroke()
    }
  }
  ring(Math.PI, Math.PI * 2)
  c.save()
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.clip()
  for (const [i, color] of ['#7dffea', '#22d3c5', '#ff8ad8', '#8a4dff', '#5b1fc0'].entries()) {
    c.fillStyle = color
    c.fillRect(x - r, y - r + i * r * 0.4, r * 2, r * 0.4 + 1)
  }
  c.restore()
  ring(0, Math.PI)
}

const sunAt = (w: number, h: number) => {
  const r = Math.min(h * 0.4, w * 0.24)
  return { r, x: w / 2, y: h * HORIZON - r * 0.45 }
}

/** The sun: bands cut out of it, wider toward the horizon. */
function paintSun(c: Ctx, w: number, h: number) {
  const { r, x, y } = sunAt(w, h)
  const halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 2)
  halo.addColorStop(0, 'rgba(255,90,170,0.55)')
  halo.addColorStop(1, 'rgba(255,90,170,0)')
  c.fillStyle = halo
  c.fillRect(0, 0, w, h)
  const fire = c.createLinearGradient(0, y - r, 0, y + r)
  fire.addColorStop(0, '#fff27a')
  fire.addColorStop(0.45, '#ff9a3c')
  fire.addColorStop(0.75, '#ff2f8e')
  c.save()
  c.beginPath()
  let top = y - r
  for (let i = 0; top < y + r; i++) {
    const band = r * (i === 0 ? 0.62 : 0.15)
    c.rect(x - r, top, r * 2, band)
    top += band + r * (0.025 + i * 0.014)
  }
  c.clip()
  c.fillStyle = fire
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

/** A strip of city exactly `w` wide, so it can scroll round and round: the
 *  buildings, or only their lights, which can then fail. */
function paintCity(c: Ctx, w: number, h: number, lights: boolean) {
  const random = scatter(41)
  const unit = Math.max(3, Math.round(h / 28))
  for (let x = 0; x < w;) {
    const width = Math.min(w - x, unit * (4 + Math.floor(random() * 6)))
    const height = Math.min(h, unit * (6 + Math.floor(random() * 20)))
    const top = h - height
    const trim = random() < 0.5 ? CYAN : PINK
    if (!lights) {
      c.fillStyle = '#1b0450'
      c.fillRect(x, top, width, height)
      x += width
      // Spend the same numbers the lights do, so both strips match
      for (let wy = top + unit; wy < h - unit; wy += unit * 2) {
        for (let wx = x - width + unit; wx < x - unit; wx += unit * 2) if (random() >= 0.5) random()
      }
      continue
    }
    c.fillStyle = trim
    c.fillRect(x, top, width, 2)
    for (let wy = top + unit; wy < h - unit; wy += unit * 2) {
      for (let wx = x + unit; wx < x + width - unit; wx += unit * 2) {
        if (random() < 0.5) continue
        c.globalAlpha = 0.85
        c.fillStyle = random() < 0.6 ? YELLOW : trim
        c.fillRect(wx, wy, unit - 1, unit - 1)
      }
    }
    c.globalAlpha = 1
    x += width
  }
}

/** Palm trees in silhouette with a neon edge; also `w` wide, to scroll. */
function paintPalms(c: Ctx, w: number, h: number) {
  const count = Math.max(2, Math.round(w / 300))
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const top = h * (i % 2 ? 0.34 : 0.24)
    const reach = Math.min(h * 0.36, w / count * 0.45)
    const edge = i % 2 ? CYAN : PINK
    c.lineCap = 'round'
    // The neon edge first, then the dark tree over it
    for (const [color, extra] of [[edge, 4], [INK, 0]] as const) {
      c.strokeStyle = color
      c.lineWidth = h * 0.035 + extra
      c.beginPath()
      c.moveTo(x - h * 0.05, h)
      c.quadraticCurveTo(x - h * 0.06, h * 0.6, x, top)
      c.stroke()
      c.lineWidth = h * 0.028 + extra
      for (const [dx, dy] of [[-1, 0.42], [-0.85, -0.05], [-0.4, -0.42], [0.4, -0.42], [0.85, -0.05], [1, 0.42]] as const) {
        c.beginPath()
        c.moveTo(x, top)
        c.quadraticCurveTo(x + dx * reach * 0.55, top + (dy - 0.45) * reach * 0.75, x + dx * reach, top + dy * reach)
        c.stroke()
      }
    }
  }
}

/** Screen glass: scanlines and darker corners. */
function paintGlass(c: Ctx, w: number, h: number) {
  c.fillStyle = 'rgba(8,0,30,0.2)'
  for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5)
  const r = Math.hypot(w, h) / 2
  const corners = c.createRadialGradient(w / 2, h / 2, r * 0.6, w / 2, h / 2, r)
  corners.addColorStop(0, 'rgba(8,0,30,0)')
  corners.addColorStop(1, 'rgba(8,0,30,0.6)')
  c.fillStyle = corners
  c.fillRect(0, 0, w, h)
}

// ── The moving scene ────────────────────────────────────────────────────────

// ── Mood: the scene follows the game ────────────────────────────────────────

type Rgb = readonly [number, number, number]
/** Four sky colors, top to horizon */
type Sky = readonly Rgb[]
const sky = (...colors: string[]): Sky =>
  colors.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb)

const SKIES = {
  /** Between rounds: blue hour */
  idle: sky('#050a3a', '#1f2ea8', '#7a2ad8', '#ff6ac8'),
  flight: sky('#0d0130', '#4a0a86', '#c01a93', '#ff5a7a'),
  /** Where a long flight ends up */
  inferno: sky('#3a0014', '#a80a2a', '#ff4a1a', '#ffd23f'),
  /** Money made: sunrise */
  win: sky('#04385a', '#0a8f9e', '#3ae0a0', '#ffe74a'),
  /** Money lost: the power goes out */
  loss: sky('#040008', '#16031a', '#360622', '#6a0c24')
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixSky = (a: Sky, b: Sky, t: number): Sky =>
  a.map((color, i) => color.map((v, k) => mix(v, b[i]![k]!, t)) as unknown as Rgb)

export interface Mood {
  sky: Sky
  /** How hard everything runs: 0 stopped, 1 a normal flight */
  speed: number
  /** City lights, lasers and sunbeams, 0 to 1 */
  power: number
  /** Height of the sun: 0 on the horizon, 1 risen, -1 set */
  sun: number
}

/** 0 at 1×, 1 from 10× up; a log scale, so 2× already shows. */
const heatOf = (multiplier: number) => Math.max(0, Math.min(Math.log10(Math.max(multiplier, 1)), 1))

/** What the scene is heading for, given what the player can see right now. */
export function moodFor(scene: Pick<SceneState, 'phase' | 'won' | 'multiplier'>): Mood {
  if (scene.phase === 'RUNNING') {
    const heat = heatOf(scene.multiplier)
    return { sky: mixSky(SKIES.flight, SKIES.inferno, heat), speed: 1 + heat * 3.5, power: 0.55 + heat * 0.45, sun: heat * 0.6 }
  }
  if (scene.phase === 'BUSTED' || (scene.phase === 'CRASHED' && !scene.won)) {
    return { sky: SKIES.loss, speed: 0, power: 0, sun: -1 }
  }
  if (scene.phase === 'CRASHED') return { sky: SKIES.win, speed: 0.5, power: 1, sun: 1 }
  return { sky: SKIES.idle, speed: 0.25, power: 0.45, sun: 0 }
}

function easeMood(from: Mood, to: Mood, t: number): Mood {
  return {
    sky: mixSky(from.sky, to.sky, t),
    speed: mix(from.speed, to.speed, t),
    power: mix(from.power, to.power, t),
    sun: mix(from.sun, to.sun, t)
  }
}

function drawSky(c: Ctx, w: number, floor: number, colors: Sky) {
  const gradient = c.createLinearGradient(0, 0, 0, floor)
  const stops = [0, 0.45, 0.8, 1]
  colors.forEach((rgb, i) => gradient.addColorStop(stops[i]!, `rgb(${rgb.map(Math.round).join()})`))
  c.fillStyle = gradient
  c.fillRect(0, 0, w, floor + 1)
}

/** Sunbeams turning behind the sun, and four lasers sweeping from the city. */
function drawBeams(c: Ctx, w: number, h: number, turn: number, time: number, sunY: number, power: number, approach: number) {
  const { x } = sunAt(w, h)
  const y = sunY
  const far = Math.hypot(w, h)
  c.save()
  c.beginPath()
  c.rect(0, 0, w, h * HORIZON)
  c.clip()
  const beams = 14
  for (let i = 0; i < beams; i++) {
    const a = turn * 0.08 + i * Math.PI * 2 / beams
    c.globalAlpha = power * 0.3
    c.fillStyle = RAINBOW[i % RAINBOW.length]!
    c.beginPath()
    c.moveTo(x, y)
    c.arc(x, y, far, a, a + Math.PI / beams)
    c.fill()
  }
  // The lasers close in as a target line gets near
  for (let i = 0; i < 4; i++) {
    const foot = w * [0.08, 0.3, 0.7, 0.92][i]!
    const lean = mix(Math.sin(time * 0.0005 + i * 1.7) * 0.5, Math.atan2(w * 0.5 - foot, h * HORIZON), approach)
    c.strokeStyle = [LIME, CYAN, YELLOW, LIME][i]!
    for (const [width, alpha] of [[9, 0.18], [2, 0.8]] as const) {
      c.globalAlpha = alpha * Math.min(1, power * 1.3)
      c.lineWidth = width * (1 + approach * 0.6)
      c.beginPath()
      c.moveTo(foot, h * HORIZON)
      c.lineTo(foot + Math.sin(lean) * far, h * HORIZON - Math.cos(lean) * far)
      c.stroke()
    }
  }
  c.restore()
}

function drawFloor(c: Ctx, w: number, h: number, travel: number, hue: number, power: number) {
  const floor = h * HORIZON
  const depth = h - floor
  const ground = c.createLinearGradient(0, floor, 0, h)
  ground.addColorStop(0, '#5c0a78')
  ground.addColorStop(0.35, '#220350')
  ground.addColorStop(1, '#0d0130')
  c.fillStyle = ground
  c.fillRect(0, floor, w, depth)

  c.strokeStyle = `hsl(${Math.round(hue)}, 100%, 62%)`
  c.lineWidth = 1.5
  c.save()
  c.beginPath()
  c.rect(0, floor, w, depth)
  c.clip()
  c.globalAlpha = 0.25 + power * 0.6
  c.beginPath()
  const gap = Math.max(60, w / 10)
  for (let i = -22; i <= 22; i++) {
    c.moveTo(w / 2 + i * gap * 0.12, floor)
    c.lineTo(w / 2 + i * gap, h)
  }
  const rows = 9
  for (let i = 0; i < rows; i++) {
    const y = floor + depth * ((i + travel % 1) / rows) ** 2
    c.moveTo(0, y)
    c.lineTo(w, y)
  }
  c.stroke()
  c.restore()

  c.fillStyle = '#ffd1f0'
  c.fillRect(0, floor - 1, w, 2)
}

/** Cyan at takeoff, through violet, to orange in a long flight. */
function gridHue(scene: SceneState): number {
  if (scene.phase === 'CRASHED' || scene.phase === 'BUSTED') return scene.won ? 150 : 345
  return 185 + (scene.phase === 'RUNNING' ? heatOf(scene.multiplier) * 205 : 0)
}

/** Time for a change of mood to be about two thirds done, in ms */
const MOOD_MS = 320

function createBackdrop(): Backdrop {
  let art: Record<'stars' | 'sun' | 'city' | 'lights' | 'palms', HTMLCanvasElement> | null = null
  let cityHeight = 0
  let palmHeight = 0
  let mood: Mood | null = null
  let time = 0
  let last = 0
  // One distance flown; every layer moves by its own share of it
  let flown = 0

  return {
    resize: (w, h, dpr) => {
      cityHeight = h * 0.24
      palmHeight = h * 0.46
      art = {
        stars: picture(w, h * HORIZON, dpr, c => paintStars(c, w, h)),
        sun: picture(w, h, dpr, c => paintSun(c, w, h)),
        city: picture(w, cityHeight, dpr, c => paintCity(c, w, cityHeight, false)),
        lights: picture(w, cityHeight, dpr, c => paintCity(c, w, cityHeight, true)),
        palms: picture(w, palmHeight, dpr, c => paintPalms(c, w, palmHeight))
      }
    },
    draw: (ctx, w, h, scene) => {
      // Per millisecond, not per frame; a tab coming back must not jump
      const dt = Math.min(Math.max(scene.globalTime - last, 0), 50)
      last = scene.globalTime
      const goal = moodFor(scene)
      // Reduced motion paints a finished round once, so it goes straight there
      mood = !mood || scene.reducedMotion ? goal : easeMood(mood, goal, 1 - Math.exp(-dt / MOOD_MS))
      if (!scene.reducedMotion) {
        time += dt
        flown += dt * 0.001 * mood.speed
      }
      if (!art) return

      const floor = h * HORIZON
      const strip = (image: HTMLCanvasElement, speed: number, y: number, height: number) => {
        const x = (flown * speed) % w
        ctx.drawImage(image, -x, y, w, height)
        ctx.drawImage(image, w - x, y, w, height)
      }

      drawSky(ctx, w, floor, mood.sky)
      ctx.drawImage(art.stars, 0, 0, w, floor)

      const sun = sunAt(w, h)
      const sunY = sun.y - mood.sun * sun.r * (mood.sun > 0 ? 0.4 : 1.6)
      drawBeams(ctx, w, h, flown, time, sunY, mood.power, scene.approach)
      const size = 1 + Math.max(0, mood.sun) * (0.2 + Math.sin(time * 0.004) * 0.03)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, floor)
      ctx.clip()
      ctx.translate(sun.x, sunY)
      ctx.scale(size, size)
      ctx.drawImage(art.sun, -sun.x, -sun.y, w, h)
      ctx.restore()

      strip(art.city, 35, floor - cityHeight, cityHeight)
      ctx.globalAlpha = mood.power
      strip(art.lights, 35, floor - cityHeight, cityHeight)
      ctx.globalAlpha = 1
      drawFloor(ctx, w, h, flown * 1.3, gridHue(scene), mood.power)
      // Rooted just in front of the horizon, and quicker than the city
      strip(art.palms, 95, floor + h * 0.05 - palmHeight, palmHeight)
    }
  }
}

// ── Pixel jet, particles, lettering ─────────────────────────────────────────

const JET = pixels(SPRITES.jet.map(row => row.replace(/^[royg]+/, run => '.'.repeat(run.length))), { w: '#f4f0ff', c: CYAN })
const JET_W = SPRITES.jet[0].length
const JET_H = SPRITES.jet.length
/** The exhaust, behind the tail: [cells back, row, color] */
const EXHAUST: readonly (readonly [number, number, string])[] = [
  [1, 4, '#ffffff'], [1, 3, YELLOW], [1, 5, YELLOW], [2, 4, YELLOW],
  [2, 3, ORANGE], [2, 5, ORANGE], [3, 4, ORANGE], [3, 3, RED], [3, 5, RED], [4, 4, ORANGE],
  [4, 3, PINK], [4, 5, PINK], [5, 4, RED], [6, 4, PINK], [7, 4, CYAN]
]

function drawFlyer(
  ctx: Ctx, x: number, y: number, angle: number, color: string, scale: number, reducedMotion: boolean, time: number
) {
  const px = Math.max(3, Math.round(scale * 2.6))
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.translate(-JET_W / 2 * px, -JET_H / 2 * px)

  // A half-pixel overlap hides the seams rotation opens between the squares
  const block = (cx: number, cy: number, width: number, fill: string) => {
    ctx.fillStyle = fill
    ctx.fillRect(cx * px, cy * px, width * px + 0.5, px + 0.5)
  }
  // A dark outline keeps it clear of the sun and the city
  for (const run of JET) {
    ctx.fillStyle = INK
    ctx.fillRect(run.x * px - 2, run.y * px - 2, run.width * px + 4, px + 4)
  }
  const stretch = reducedMotion ? 0 : Math.floor(time / 110) % 2
  for (const [back, row, fill] of EXHAUST) block(3 - back - (back > 2 ? stretch : 0), row, 1, fill)
  for (const run of JET) block(run.x, run.y, run.width, run.fill)
  // The stripe carries the multiplier's color
  block(5, 6, 4, color)
  ctx.restore()
}

function drawPixelParticles(ctx: Ctx, particles: Particle[]) {
  for (const p of particles) {
    // Shrinks in steps instead of fading, as sprites did
    const size = Math.max(2, Math.ceil(p.size * (1 - p.life / p.maxLife)))
    ctx.fillStyle = p.color
    ctx.fillRect(Math.round(p.x / 2) * 2 - size / 2, Math.round(p.y / 2) * 2 - size / 2, size, size)
  }
}

/** The words over a finished round. A loss is never dressed up as a win. */
export function verdict(scene: Pick<SceneState, 'phase' | 'won' | 'cashedOut'>): string | null {
  if (scene.phase !== 'CRASHED') return null
  if (!scene.won) return 'GAME OVER'
  // Short It wins on the explosion itself
  return scene.cashedOut ? 'CASHED OUT' : 'CALLED IT!'
}

function drawLettering(ctx: Ctx, w: number, h: number, text: string, face: (row: number) => string) {
  const px = Math.max(2, Math.floor(Math.min(w * 0.62 / textColumns(text), h * 0.2 / TEXT_ROWS)))
  const left = Math.round((w - textColumns(text) * px) / 2)
  const top = Math.round(h * 0.38)
  const cells = textPixels(text)
  const layer = (dx: number, dy: number, grow: number, fill: (row: number) => string) => {
    for (const cell of cells) {
      ctx.fillStyle = fill(cell.y)
      ctx.fillRect(left + cell.x * px + dx - grow, top + cell.y * px + dy - grow, px + grow * 2, px + grow * 2)
    }
  }
  // Outlines scale with the letters, or they fill the gaps on a phone
  const edge = Math.round(px * 0.6)
  layer(px, px, edge, () => INK)
  layer(0, 0, edge, () => PINK)
  layer(0, 0, Math.max(1, Math.round(px * 0.25)), () => INK)
  layer(0, 0, 0, face)
}

/** Marquee bulbs along the top and bottom. Each one changes about 1.3 times a
 *  second, well under the three flashes a second that can trigger seizures. */
function drawBulbs(ctx: Ctx, w: number, h: number, time: number) {
  const step = Math.floor(time / 260)
  const count = Math.floor(w / 22)
  const gap = w / count
  for (const [y, direction] of [[6, 1], [h - 6, -1]] as const) {
    ctx.fillStyle = INK
    ctx.fillRect(0, y - 6, w, 12)
    for (let i = 0; i < count; i++) {
      const lit = (((i * direction - step) % 3) + 3) % 3 === 0
      const x = (i + 0.5) * gap
      const color = RAINBOW[i % RAINBOW.length]!
      ctx.globalAlpha = lit ? 0.35 : 0
      ctx.fillStyle = color
      ctx.fillRect(x - 7, y - 6, 14, 12)
      ctx.globalAlpha = lit ? 1 : 0.55
      ctx.beginPath()
      ctx.arc(x, y, 3.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = lit ? 0.9 : 0.3
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 1.5, y - 2, 2, 2)
    }
  }
  ctx.globalAlpha = 1
}

const COIN = pixels(SPRITES.coin)
/** Coins from the ceiling, for a round that made money. */
function drawCoinRain(ctx: Ctx, w: number, h: number, elapsed: number) {
  const random = scatter(97)
  for (let i = 0; i < 34; i++) {
    const x = random() * w
    const px = random() < 0.4 ? 4 : 3
    const y = elapsed * (0.22 + random() * 0.2) - random() * h * 1.4 - px * 8
    if (y < -px * 8 || y > h) continue
    for (const run of COIN) {
      ctx.fillStyle = run.fill
      ctx.fillRect(Math.round(x) + run.x * px, Math.round(y) + run.y * px, run.width * px, px)
    }
  }
}

const LOSS_FACE = [YELLOW, YELLOW, YELLOW, ORANGE, ORANGE, RED, RED] as const

function createOverlay() {
  let glass: { key: string, image: HTMLCanvasElement } | null = null
  let endedAt: number | null = null
  return (ctx: Ctx, w: number, h: number, scene: SceneState) => {
    const time = scene.reducedMotion ? 0 : scene.globalTime
    if (scene.phase !== 'CRASHED') endedAt = null
    else endedAt ??= time

    const text = verdict(scene)
    if (scene.won && endedAt !== null && !scene.reducedMotion) drawCoinRain(ctx, w, h, time - endedAt)
    if (text) {
      // A win rolls through the rainbow; a loss just sits there
      const roll = Math.floor(time / 250)
      drawLettering(ctx, w, h, text, scene.won ? row => RAINBOW[(row + roll) % RAINBOW.length]! : row => LOSS_FACE[row]!)
    }
    drawBulbs(ctx, w, h, time)
    const dpr = ctx.getTransform().a || 1
    const key = `${w}x${h}@${dpr}`
    if (glass?.key !== key) glass = { key, image: picture(w, h, dpr, c => paintGlass(c, w, h)) }
    ctx.drawImage(glass.image, 0, 0, w, h)
  }
}

export const NEON_ARCADE: VisualTheme = {
  id: 'neon-arcade',
  name: 'Neon Arcade',
  createBackdrop,
  curveColor: (m) => {
    if (m >= 10) return RED
    if (m >= 5) return ORANGE
    if (m >= 3) return YELLOW
    if (m >= 2) return LIME
    return CYAN
  },
  curve: [
    // A rainbow ribbon around a core that still shows the multiplier's color
    { width: 31, alpha: 0.8, blur: 0, color: INK },
    { width: 27, alpha: 1, blur: 0, color: PINK },
    { width: 22, alpha: 1, blur: 0, color: ORANGE },
    { width: 17, alpha: 1, blur: 0, color: YELLOW },
    { width: 12, alpha: 1, blur: 0, color: INK },
    { width: 8, alpha: 1, blur: 12 },
    { width: 3, alpha: 1, blur: 0, color: '#ffffff' }
  ],
  curveAfter: { won: '45,246,255', lost: '255,59,107' },
  drawFlyer,
  drawParticles: drawPixelParticles,
  burst: { colors: [RED, ORANGE, YELLOW, '#ffffff', PINK], count: 120, size: 13 },
  celebration: { colors: [CYAN, LIME, YELLOW, PINK, '#ffffff'], count: 110, size: 9 },
  drawOverlay: createOverlay(),
  guides: {
    line: [0.16, 0.06],
    label: [0.95, 0.05],
    plate: 'rgba(18,2,58,0.8)',
    target: YELLOW,
    targetWidth: 2,
    hint: '#ffffff'
  },
  vars: {
    '--look-page': [
      `radial-gradient(circle, ${PINK}99 3px, transparent 3.5px) 0 0 / 48px 48px`,
      `radial-gradient(circle, ${CYAN}88 2px, transparent 2.5px) 24px 24px / 48px 48px`,
      'repeating-linear-gradient(45deg, #ffffff0d 0 18px, transparent 18px 36px)',
      'linear-gradient(#4a0a86, #1a0448 60%, #5c0a78)'
    ].join(', '),
    '--look-frame': `0 0 0 2px ${PINK}, 0 0 0 4px ${YELLOW}, 0 0 0 5px ${INK}, 0 0 0 7px ${CYAN}, 0 0 50px 12px ${PINK}bb`,
    // Room for the frame, and a plain ground for text, under the Predictor's notice
    '--look-gap': '12px',
    '--look-panel': `${INK}f2`,
    '--look-number': `-1px -1px 0 ${INK}, 1px 1px 0 ${INK}, 3px 3px 0 ${INK}, 5px 5px 0 ${PINK}, 0 0 26px ${INK}`
  }
}
