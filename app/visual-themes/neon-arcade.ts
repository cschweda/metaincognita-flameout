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

function paintSky(c: Ctx, w: number, h: number) {
  const floor = h * HORIZON
  const sky = c.createLinearGradient(0, 0, 0, floor)
  sky.addColorStop(0, '#0d0130')
  sky.addColorStop(0.45, '#4a0a86')
  sky.addColorStop(0.8, '#c01a93')
  sky.addColorStop(1, '#ff5a7a')
  c.fillStyle = sky
  c.fillRect(0, 0, w, floor + 1)

  const random = scatter(7)
  for (let i = 0; i < 90; i++) {
    const size = random() < 0.2 ? 3 : 2
    c.globalAlpha = 0.35 + random() * 0.65
    c.fillStyle = [CYAN, '#ffffff', '#ff9be0'][Math.floor(random() * 3)]!
    c.fillRect(Math.round(random() * w), Math.round(random() * floor * 0.7), size, size)
  }
  c.globalAlpha = 1

  // The sun: bands cut out of it, wider toward the horizon
  const r = Math.min(h * 0.4, w * 0.24)
  const x = w / 2
  const y = floor - r * 0.45
  const halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 2)
  halo.addColorStop(0, 'rgba(255,90,170,0.55)')
  halo.addColorStop(1, 'rgba(255,90,170,0)')
  c.fillStyle = halo
  c.fillRect(0, 0, w, floor)
  const fire = c.createLinearGradient(0, y - r, 0, floor)
  fire.addColorStop(0, '#fff27a')
  fire.addColorStop(0.45, '#ff9a3c')
  fire.addColorStop(1, '#ff2f8e')
  c.save()
  c.beginPath()
  let top = y - r
  for (let i = 0; top < floor; i++) {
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

/** A strip of city exactly `w` wide, so it can scroll round and round. */
function paintCity(c: Ctx, w: number, h: number) {
  const random = scatter(41)
  const unit = Math.max(3, Math.round(h / 28))
  for (let x = 0; x < w;) {
    const width = Math.min(w - x, unit * (4 + Math.floor(random() * 6)))
    const height = Math.min(h, unit * (6 + Math.floor(random() * 20)))
    const top = h - height
    const trim = random() < 0.5 ? CYAN : PINK
    c.fillStyle = '#1b0450'
    c.fillRect(x, top, width, height)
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

function drawFloor(c: Ctx, w: number, h: number, travel: number, heat: number) {
  const floor = h * HORIZON
  const depth = h - floor
  const ground = c.createLinearGradient(0, floor, 0, h)
  ground.addColorStop(0, '#5c0a78')
  ground.addColorStop(0.35, '#220350')
  ground.addColorStop(1, '#0d0130')
  c.fillStyle = ground
  c.fillRect(0, floor, w, depth)

  // Cool cyan at the start of a flight, hot orange by about 9×
  c.strokeStyle = `hsl(${Math.round(185 + heat * 205)}, 100%, 62%)`
  c.lineWidth = 1.5
  c.save()
  c.beginPath()
  c.rect(0, floor, w, depth)
  c.clip()
  c.globalAlpha = 0.7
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

function createBackdrop(): Backdrop {
  let sky: HTMLCanvasElement | null = null
  let city: HTMLCanvasElement | null = null
  let cityHeight = 0
  let travel = 0
  let scroll = 0
  let last = 0

  return {
    resize: (w, h, dpr) => {
      cityHeight = h * 0.24
      sky = picture(w, h * HORIZON, dpr, c => paintSky(c, w, h))
      city = picture(w, cityHeight, dpr, c => paintCity(c, w, cityHeight))
    },
    draw: (ctx, w, h, scene) => {
      const heat = Math.max(0, Math.min((scene.multiplier - 1) / 8, 1))
      // Per millisecond, not per frame; a tab coming back must not jump
      const dt = Math.min(Math.max(scene.globalTime - last, 0), 50)
      last = scene.globalTime
      if (scene.drift && !scene.reducedMotion) {
        travel += dt * (0.0012 + heat * 0.004)
        scroll = (scroll + dt * (0.03 + heat * 0.12)) % w
      }

      const floor = h * HORIZON
      if (sky) ctx.drawImage(sky, 0, 0, w, floor)
      if (city) {
        ctx.drawImage(city, -scroll, floor - cityHeight, w, cityHeight)
        ctx.drawImage(city, w - scroll, floor - cityHeight, w, cityHeight)
      }
      drawFloor(ctx, w, h, travel, heat)

      if (scene.phase === 'CRASHED') {
        ctx.fillStyle = scene.won ? 'rgba(0,50,50,0.45)' : 'rgba(40,0,24,0.6)'
        ctx.fillRect(0, 0, w, h)
      } else if (heat > 0) {
        ctx.fillStyle = `rgba(255,60,20,${(heat * 0.18).toFixed(3)})`
        ctx.fillRect(0, 0, w, floor)
      }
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
  [2, 3, ORANGE], [2, 5, ORANGE], [3, 4, ORANGE], [3, 3, RED], [3, 5, RED], [4, 4, RED]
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

function drawLettering(ctx: Ctx, w: number, h: number, text: string, face: readonly string[]) {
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
  layer(px, px, 3, () => INK)
  layer(0, 0, 3, () => INK)
  layer(0, 0, 0, row => face[Math.min(face.length - 1, Math.floor(row / TEXT_ROWS * face.length))]!)
}

function createOverlay() {
  let glass: { key: string, image: HTMLCanvasElement } | null = null
  return (ctx: Ctx, w: number, h: number, scene: SceneState) => {
    const text = verdict(scene)
    if (text) drawLettering(ctx, w, h, text, scene.won ? ['#ffffff', CYAN, LIME] : [YELLOW, ORANGE, RED])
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
    { width: 15, alpha: 0.75, blur: 0, color: INK },
    { width: 9, alpha: 1, blur: 14 },
    { width: 3, alpha: 1, blur: 0, color: '#ffffff' }
  ],
  curveAfter: { won: '45,246,255', lost: '255,59,107' },
  drawFlyer,
  drawParticles: drawPixelParticles,
  burst: { colors: [RED, ORANGE, YELLOW, '#ffffff', PINK], count: 60, size: 9 },
  celebration: { colors: [CYAN, LIME, YELLOW, PINK, '#ffffff'], count: 45, size: 6 },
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
    '--look-page': 'radial-gradient(circle, #4a1a8a 1.5px, transparent 2px) 0 0 / 22px 22px, linear-gradient(#1a0448, #0d0130)',
    '--look-frame': `0 0 0 3px ${PINK}, 0 0 0 5px ${INK}, 0 0 0 7px ${CYAN}, 0 0 34px 6px ${PINK}88`,
    '--look-number': `3px 3px 0 ${INK}, 0 0 22px ${PINK}`
  }
}
