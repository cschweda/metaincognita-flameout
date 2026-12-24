import type { Particle } from '~/utils/canvas-draw'
import { createMoodClock, drawLettering, drawSky, moodFor, picture, scatter, sky, verdict } from './scene-kit'
import type { Ctx, Skies } from './scene-kit'
import type { Backdrop, SceneState, VisualTheme } from './types'

// The candy land of Sugar Town, in Metaincognita Slots, redrawn to be flown over.

const TAU = Math.PI * 2
const PLUM = '#4a0638'
const PINK = '#ff3f8f'
const WHITE = '#ffffff'
const CHOCOLATE = '#4a200c'
const CANDY = ['#ff3f8f', '#ffb01f', '#35c8ff', '#4dff9c', '#b04cff', '#ffe45c'] as const
const RAINBOW = ['#ff5a7a', '#ff9a3a', '#ffe45c', '#5ade7a', '#4ab8ff', '#8a7aff', '#e07aff'] as const

const SUGAR_SKIES: Skies = {
  idle: sky('#6ac4ff', '#b8e4ff', '#ffe0f4', '#ffb4dc'),
  flight: sky('#1f9cff', '#7fd6ff', '#ffc4ea', '#ff8ac8'),
  /** A sugar high */
  rush: sky('#6a10d8', '#ff2f9a', '#ff8a3a', '#ffe45c'),
  win: sky('#22b8ff', '#8affd8', '#fff6a0', '#ffc0e8'),
  /** Everything melts to chocolate */
  loss: sky('#1c0a04', '#3a180a', '#5a2a10', '#7a3e1c')
}

/** Where the hills start, as a share of the height */
const HORIZON = 0.66

function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

// ── Candy ───────────────────────────────────────────────────────────────────

function swirl(c: Ctx, x: number, y: number, r: number, turn: number) {
  disc(c, x, y, r * 1.08, '#c0187a')
  disc(c, x, y, r, WHITE)
  for (let i = 0; i < 6; i++) {
    const a = turn + i * TAU / 6
    c.fillStyle = CANDY[i % 3]!
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.7, y + Math.sin(a + 0.5) * r * 0.7, x + Math.cos(a) * r, y + Math.sin(a) * r)
    c.arc(x, y, r, a, a + TAU / 12)
    c.quadraticCurveTo(x + Math.cos(a + 1) * r * 0.6, y + Math.sin(a + 1) * r * 0.6, x, y)
    c.fill()
  }
}

function lollipop(c: Ctx, x: number, bottom: number, r: number, height: number, turn: number) {
  c.fillStyle = '#e8b8d4'
  c.fillRect(x - r * 0.12, bottom - height, r * 0.24, height)
  c.fillStyle = WHITE
  c.fillRect(x - r * 0.12, bottom - height, r * 0.14, height)
  swirl(c, x, bottom - height, r, turn)
  c.strokeStyle = '#ffffffcc'
  c.lineWidth = r * 0.12
  c.lineCap = 'round'
  c.beginPath()
  c.arc(x, bottom - height, r * 0.78, Math.PI * 1.1, Math.PI * 1.4)
  c.stroke()
}

function candyCane(c: Ctx, x: number, bottom: number, size: number, side: 1 | -1) {
  c.lineCap = 'butt'
  for (const [color, width, dash] of [['#a8103a', 27, []], [WHITE, 22, []], ['#ff1f4a', 22, [13, 14]]] as const) {
    c.strokeStyle = color
    c.lineWidth = width * size
    c.setLineDash(dash.map(d => d * size))
    c.beginPath()
    c.moveTo(x, bottom)
    c.lineTo(x, bottom - 120 * size)
    c.arc(x + side * 30 * size, bottom - 120 * size, 30 * size, side > 0 ? Math.PI : 0, side > 0 ? TAU : Math.PI, side < 0)
    c.stroke()
  }
  c.setLineDash([])
}

function gumdrop(c: Ctx, x: number, bottom: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x - r, bottom)
  c.quadraticCurveTo(x - r * 0.9, bottom - r * 1.7, x, bottom - r * 1.7)
  c.quadraticCurveTo(x + r * 0.9, bottom - r * 1.7, x + r, bottom)
  c.fill()
  for (let i = 0; i < 9; i++) disc(c, x + Math.sin(i * 2.4) * r * 0.62, bottom - r * (0.25 + i * 0.13), r * 0.06, '#ffffffcc')
}

/** A gingerbread house, or only its lit windows. */
function house(c: Ctx, x: number, bottom: number, s: number, roof: string, lights: boolean) {
  if (lights) {
    c.fillStyle = '#fff59a'
    c.shadowColor = '#ffe45c'
    c.shadowBlur = 12
    for (const dx of [-0.3, 0.12]) c.fillRect(x + dx * s, bottom - s * 0.62, s * 0.18, s * 0.18)
    c.shadowBlur = 0
    return
  }
  c.fillStyle = '#c87430'
  c.fillRect(x - s * 0.42, bottom - s * 0.8, s * 0.84, s * 0.8)
  c.strokeStyle = WHITE
  c.lineWidth = s * 0.05
  c.strokeRect(x - s * 0.3, bottom - s * 0.62, s * 0.18, s * 0.18)
  c.strokeRect(x + s * 0.12, bottom - s * 0.62, s * 0.18, s * 0.18)
  c.fillStyle = '#6a300c'
  c.beginPath()
  c.arc(x, bottom - s * 0.26, s * 0.1, Math.PI, 0)
  c.lineTo(x + s * 0.1, bottom)
  c.lineTo(x - s * 0.1, bottom)
  c.fill()
  c.fillStyle = roof
  c.beginPath()
  c.moveTo(x - s * 0.6, bottom - s * 0.74)
  c.lineTo(x, bottom - s * 1.4)
  c.lineTo(x + s * 0.6, bottom - s * 0.74)
  c.fill()
  for (let i = 0; i < 7; i++) disc(c, x - s * 0.54 + i * s * 0.18, bottom - s * 0.74, s * 0.1, WHITE)
  disc(c, x, bottom - s * 1.42, s * 0.12, '#ff2a4a')
}

/** A round pillar with a pointed hat, twice, around a keep. */
function castle(c: Ctx, x: number, bottom: number, s: number, lights: boolean) {
  if (lights) {
    c.fillStyle = '#fff59a'
    for (const [dx, dy] of [[-0.72, 0.9], [0.6, 0.9], [-0.2, 1.05], [0.08, 1.05]] as const) c.fillRect(x + dx * s, bottom - dy * s, s * 0.12, s * 0.2)
    return
  }
  const tower = (tx: number, width: number, height: number, wall: string, hat: string) => {
    c.fillStyle = wall
    c.fillRect(tx - width / 2, bottom - height, width, height)
    c.fillStyle = WHITE
    c.fillRect(tx - width * 0.6, bottom - height, width * 1.2, s * 0.09)
    c.fillStyle = hat
    c.beginPath()
    c.moveTo(tx - width * 0.7, bottom - height)
    c.lineTo(tx, bottom - height - width * 1.7)
    c.lineTo(tx + width * 0.7, bottom - height)
    c.fill()
    disc(c, tx, bottom - height - width * 1.7, s * 0.07, '#ffe45c')
  }
  tower(x - s * 0.66, s * 0.42, s * 1.2, '#ff8ad0', '#8a4dff')
  tower(x + s * 0.66, s * 0.42, s * 1.2, '#ff8ad0', '#8a4dff')
  tower(x, s * 0.9, s * 1.3, '#ffb0dc', '#ffb01f')
  c.fillStyle = CHOCOLATE
  c.beginPath()
  c.arc(x, bottom - s * 0.35, s * 0.18, Math.PI, 0)
  c.lineTo(x + s * 0.18, bottom)
  c.lineTo(x - s * 0.18, bottom)
  c.fill()
}

// ── Painted once per size; each is `w` wide and joins up with itself ────────

/** Rolling ground. Whole waves only, so the two ends meet. */
function hills(c: Ctx, w: number, h: number, y: number, rise: number, waves: number, fill: string | CanvasGradient) {
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(0, h)
  for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, y - Math.sin(x / w * TAU * waves) * rise)
  c.lineTo(w + 6, h)
  c.fill()
}

function paintRainbow(c: Ctx, w: number, h: number) {
  const width = h * 0.032
  c.lineWidth = width + 1
  RAINBOW.forEach((color, i) => {
    c.strokeStyle = color
    c.beginPath()
    c.ellipse(w / 2, h * 0.86, w * 0.5 - i * width, h * 0.8 - i * width, 0, Math.PI, TAU)
    c.stroke()
  })
}

function paintClouds(c: Ctx, w: number, h: number) {
  const s = h / 420
  const count = Math.max(3, Math.round(w / 220))
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const y = h * (0.15 + (i * 0.37) % 0.24)
    for (const [dx, dy, r] of [[-46, 10, 28], [0, -6, 40], [46, 8, 31], [16, 16, 30], [-20, 16, 28]] as const) {
      disc(c, x + dx * s, y + dy * s, r * s, i % 2 ? '#ffd0ec' : WHITE)
    }
  }
}

function paintTown(c: Ctx, w: number, h: number, lights: boolean) {
  const count = Math.max(3, Math.round(w / 150))
  if (!lights) {
    const far = c.createLinearGradient(0, h * 0.55, 0, h * 0.85)
    far.addColorStop(0, '#ffb8e4')
    far.addColorStop(1, '#ff5ab0')
    hills(c, w, h, h * HORIZON, h * 0.035, Math.max(2, Math.round(w / 300)), far)
  }
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const s = Math.min(h * 0.17, w / count * 0.62)
    if (i % 3 === 1) castle(c, x, h * 0.74, s * 0.95, lights)
    else house(c, x, h * 0.74, s, CANDY[(i * 2) % CANDY.length]!, lights)
  }
}

function paintGarden(c: Ctx, w: number, h: number) {
  const waves = Math.max(1, Math.round(w / 450))
  hills(c, w, h, h * 0.75, h * 0.02, waves, WHITE)
  const grass = c.createLinearGradient(0, h * 0.77, 0, h)
  grass.addColorStop(0, '#a8ffd8')
  grass.addColorStop(1, '#22c48c')
  hills(c, w, h, h * 0.79, h * 0.02, waves, grass)
  const random = scatter(23)
  for (let i = 0; i < w / 9; i++) {
    c.save()
    c.translate(12 + random() * (w - 24), h * (0.84 + random() * 0.15))
    c.rotate(random() * Math.PI)
    c.fillStyle = CANDY[i % CANDY.length]!
    c.beginPath()
    c.roundRect(-5, -2, 10, 4, 2)
    c.fill()
    c.restore()
  }
  const count = Math.max(3, Math.round(w / 170))
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const y = h * (0.84 + (i % 2) * 0.03)
    if (i % 3 === 0) lollipop(c, x, y, h * 0.085, h * 0.3, i)
    else if (i % 3 === 1) candyCane(c, x, y, h / 760, i % 2 ? 1 : -1)
    else gumdrop(c, x, y, h * 0.07, CANDY[(i + 2) % CANDY.length]!)
    gumdrop(c, x + w / count * 0.4, y + h * 0.03, h * 0.035, CANDY[(i + 4) % CANDY.length]!)
  }
}

// ── The moving scene ────────────────────────────────────────────────────────

/** The sun is a lollipop, and it takes the game personally. */
function drawSun(c: Ctx, x: number, y: number, r: number, turn: number, scene: SceneState) {
  c.fillStyle = WHITE
  c.fillRect(x - r * 0.1, y, r * 0.2, r * 4)
  swirl(c, x, y, r, turn)
  disc(c, x, y, r * 0.56, '#fff0fa')
  for (const side of [-1, 1]) {
    disc(c, x + side * r * 0.2, y - r * 0.1, r * 0.09, PLUM)
    disc(c, x + side * r * 0.17, y - r * 0.13, r * 0.03, WHITE)
    disc(c, x + side * r * 0.36, y + r * 0.08, r * 0.08, '#ff9ac8')
  }
  c.lineWidth = r * 0.05
  c.lineCap = 'round'
  c.strokeStyle = PLUM
  c.fillStyle = PLUM
  c.beginPath()
  if (scene.phase === 'CRASHED' || scene.phase === 'BUSTED') {
    if (scene.won) {
      c.arc(x, y + r * 0.1, r * 0.2, 0, Math.PI)
      c.fill()
    } else {
      c.arc(x, y + r * 0.32, r * 0.15, Math.PI * 1.15, Math.PI * 1.85)
      c.stroke()
    }
  } else if (scene.approach > 0.75) {
    // Holding its breath as a target line gets near
    c.arc(x, y + r * 0.2, r * 0.09, 0, TAU)
    c.fill()
  } else {
    c.arc(x, y + r * 0.08, r * 0.16, Math.PI * 0.15, Math.PI * 0.85)
    c.stroke()
  }
}

function sparkle(c: Ctx, x: number, y: number, size: number) {
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    const r = i % 2 ? size * 0.28 : size
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  c.fill()
}

function createBackdrop(): Backdrop {
  let art: Record<'rainbow' | 'clouds' | 'town' | 'lights' | 'garden', HTMLCanvasElement> | null = null
  const tick = createMoodClock(scene => moodFor(scene, SUGAR_SKIES))

  return {
    resize: (w, h, dpr) => {
      const paint = (p: (c: Ctx) => void) => picture(w, h, dpr, p)
      art = {
        rainbow: paint(c => paintRainbow(c, w, h)),
        clouds: paint(c => paintClouds(c, w, h)),
        town: paint(c => paintTown(c, w, h, false)),
        lights: paint(c => paintTown(c, w, h, true)),
        garden: paint(c => paintGarden(c, w, h))
      }
    },
    draw: (ctx, w, h, scene) => {
      const { mood, time, flown } = tick(scene)
      if (!art) return
      const strip = (image: HTMLCanvasElement, speed: number, y = 0) => {
        const x = (flown * speed) % w
        ctx.drawImage(image, -x, y, w, h)
        ctx.drawImage(image, w - x, y, w, h)
      }

      drawSky(ctx, w, h * 0.8, mood.sky)

      const r = Math.min(h * 0.25, w * 0.2)
      const x = w / 2
      const y = h * 0.47 - mood.sun * r * (mood.sun > 0 ? 0.35 : 0.55)
      ctx.fillStyle = '#fff6b0'
      ctx.globalAlpha = mood.power * 0.5
      const rays = 16
      for (let i = 0; i < rays; i++) {
        const a = flown * 0.12 + i * TAU / rays
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.arc(x, y, Math.hypot(w, h), a, a + Math.PI / rays)
        ctx.fill()
      }
      ctx.globalAlpha = mood.power
      ctx.drawImage(art.rainbow, 0, 0, w, h)

      // Popping candy, more of it the nearer the next target line
      ctx.fillStyle = WHITE
      const random = scatter(61)
      for (let i = 0; i < 12 + scene.approach * 40; i++) {
        const sx = random() * w
        const sy = random() * h * 0.6
        ctx.globalAlpha = mood.power * (0.5 + 0.5 * Math.sin(time * 0.003 + random() * TAU))
        sparkle(ctx, sx, sy, 5 + random() * 7)
      }
      ctx.globalAlpha = 0.35 + mood.power * 0.6
      strip(art.clouds, 18)
      ctx.globalAlpha = 1

      const bounce = 1 + Math.max(0, mood.sun) * (0.12 + Math.sin(time * 0.006) * 0.03)
      drawSun(ctx, x, y, r * bounce, flown * 0.5, scene)
      strip(art.town, 40)
      ctx.globalAlpha = mood.power
      strip(art.lights, 40)
      ctx.globalAlpha = 1
      strip(art.garden, 110)

      // A loss drains the color out, into chocolate
      const melt = Math.max(0, 1 - mood.power / 0.4)
      if (melt > 0) {
        ctx.fillStyle = `rgba(58,24,10,${(melt * 0.62).toFixed(3)})`
        ctx.fillRect(0, 0, w, h)
      }
      // Behind the flight, so it can never hide a crate or a slot trigger
      drawIcing(ctx, w, h, 0)
    }
  }
}

// ── Rocket, sprinkles, icing ────────────────────────────────────────────────

/** A gumdrop-nosed peppermint rocket. Its fins carry the multiplier's color. */
function drawFlyer(
  ctx: Ctx, x: number, y: number, angle: number, color: string, scale: number, reducedMotion: boolean, time: number
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale * 0.95, scale * 0.95)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2.4
  ctx.strokeStyle = PLUM

  // Whipped cream for exhaust
  const puff = reducedMotion ? 0 : Math.sin(time * 0.02) * 1.2
  for (const [px, py, r, fill] of [[-31, 0, 3.5, '#ffd0ec'], [-26, -2, 5, WHITE], [-22, 2.5, 6, '#ffe0f4'], [-18, 0, 7, WHITE]] as const) {
    disc(ctx, px - puff, py, r + 1.2, PLUM)
    disc(ctx, px - puff, py, r, fill)
  }
  const shape = (fill: string, path: () => void) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    path()
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
  }
  for (const side of [-1, 1]) {
    shape(color, () => {
      ctx.moveTo(-4, side * 6)
      ctx.lineTo(-17, side * 15)
      ctx.lineTo(-14, side * 5)
    })
  }
  const body = () => ctx.roundRect(-15, -7.5, 25, 15, 5)
  shape(WHITE, body)
  ctx.save()
  ctx.beginPath()
  body()
  ctx.clip()
  ctx.fillStyle = '#ff1f4a'
  for (let i = -20; i < 14; i += 8) {
    ctx.beginPath()
    ctx.moveTo(i, 8)
    ctx.lineTo(i + 4, 8)
    ctx.lineTo(i + 9, -8)
    ctx.lineTo(i + 5, -8)
    ctx.fill()
  }
  ctx.restore()
  shape(PINK, () => {
    ctx.moveTo(8, -8)
    ctx.quadraticCurveTo(21, -7, 22, 0)
    ctx.quadraticCurveTo(21, 7, 8, 8)
  })
  disc(ctx, 14, -3, 1.6, '#ffffffdd')
  disc(ctx, 0, 0, 4.6, PLUM)
  disc(ctx, 0, 0, 3.4, '#35c8ff')
  disc(ctx, -1, -1, 1.2, WHITE)
  ctx.restore()
}

function drawSprinkles(ctx: Ctx, particles: Particle[]) {
  for (const p of particles) {
    const size = Math.max(2, p.size * (1 - p.life / p.maxLife))
    ctx.save()
    ctx.translate(p.x, p.y)
    // They tumble as they go
    ctx.rotate(Math.atan2(p.vy, p.vx) + p.life * 0.006)
    ctx.fillStyle = PLUM
    ctx.beginPath()
    ctx.roundRect(-size - 1, -size * 0.35 - 1, size * 2 + 2, size * 0.7 + 2, size * 0.45)
    ctx.fill()
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.roundRect(-size, -size * 0.35, size * 2, size * 0.7, size * 0.35)
    ctx.fill()
    ctx.restore()
  }
}

/** Icing along the top. On a loss it turns to chocolate and runs. */
function drawIcing(ctx: Ctx, w: number, h: number, melt: number) {
  const count = Math.max(8, Math.round(w / 34))
  const gap = w / count
  const run = (i: number) => 5 + (i * 7) % 4 * 4 + melt * h * (0.08 + (i * 5) % 7 * 0.045)
  for (const [fill, extra] of [[melt > 0 ? '#1c0a04' : '#d4408f', 3], [melt > 0 ? '#6a3010' : '#fff0fa', 0]] as const) {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, w, 9 + extra)
    for (let i = 0; i < count; i++) {
      const width = gap * (i % 2 ? 0.62 : 0.9)
      ctx.beginPath()
      ctx.roundRect((i + 0.5) * gap - width / 2, -20, width, 28 + run(i) + extra, width / 2)
      ctx.fill()
    }
  }
  if (melt > 0) return
  for (let i = 0; i < count * 2; i++) {
    ctx.fillStyle = CANDY[i % CANDY.length]!
    ctx.fillRect((i + 0.3) * gap / 2, 2 + (i * 5) % 6, 7, 3)
  }
}

/** Sweets from the sky, for a round that made money. */
function drawCandyRain(ctx: Ctx, w: number, h: number, elapsed: number) {
  const random = scatter(83)
  for (let i = 0; i < 40; i++) {
    const x = random() * w
    const y = elapsed * (0.2 + random() * 0.2) - random() * h * 1.4 - 20
    const spin = elapsed * 0.003 * (random() - 0.5) + random() * TAU
    const color = CANDY[i % CANDY.length]!
    if (y < -20 || y > h + 20) continue
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(spin)
    if (i % 3 === 0) {
      swirl(ctx, 0, 0, 11, 0)
    } else {
      // A wrapped sweet: twisted ends, then the ball
      ctx.fillStyle = color
      ctx.strokeStyle = PLUM
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-17, -7)
      ctx.lineTo(17, 7)
      ctx.lineTo(17, -7)
      ctx.lineTo(-17, 7)
      ctx.closePath()
      ctx.stroke()
      ctx.fill()
      disc(ctx, 0, 0, 10, PLUM)
      disc(ctx, 0, 0, 8.5, color)
      disc(ctx, -3, -3, 2.5, '#ffffffcc')
    }
    ctx.restore()
  }
}

const WIN_FACE = [WHITE, '#fff6a0', '#ffe45c', '#ffc23f', '#ff9a2e', '#ff6ab0', PINK] as const
const LOSS_FACE = ['#ffe0f4', '#ffe0f4', '#ffe0f4', '#ff8ac0', '#ff8ac0', '#ff8ac0', '#ff8ac0'] as const

/** How long the icing takes to run, in ms */
const MELT_MS = 1400

function createOverlay() {
  let endedAt: number | null = null
  return (ctx: Ctx, w: number, h: number, scene: SceneState) => {
    const time = scene.globalTime
    const over = scene.phase === 'CRASHED' || scene.phase === 'BUSTED'
    if (!over) endedAt = null
    else endedAt ??= time
    const elapsed = endedAt === null ? 0 : time - endedAt

    // Reduced motion shows the end of the melt, and no rain
    const melt = !over || scene.won ? 0 : scene.reducedMotion ? 1 : Math.max(0.01, 1 - (1 - Math.min(elapsed / MELT_MS, 1)) ** 2)
    if (melt > 0) drawIcing(ctx, w, h, melt)
    if (scene.won && !scene.reducedMotion) drawCandyRain(ctx, w, h, elapsed)
    const text = verdict(scene)
    if (!text) return
    drawLettering(ctx, w, h, text, {
      ink: scene.won ? PLUM : '#1c0a04',
      edge: scene.won ? WHITE : '#c87430',
      face: row => (scene.won ? WIN_FACE : LOSS_FACE)[row]!,
      round: true
    })
  }
}

export const SUGAR_RUSH: VisualTheme = {
  id: 'sugar-rush',
  name: 'Sugar Rush',
  createBackdrop,
  curveColor: (m) => {
    if (m >= 10) return '#ff3b5c'
    if (m >= 5) return '#ff9a2e'
    if (m >= 3) return '#ffe45c'
    if (m >= 2) return '#b6ff3f'
    return '#3fffb0'
  },
  curve: [
    // A candy cane, with the multiplier's color for a filling
    { width: 30, alpha: 1, blur: 0, color: PLUM },
    { width: 25, alpha: 1, blur: 0, color: WHITE },
    { width: 25, alpha: 1, blur: 0, color: '#ff1f4a', dash: [13, 13] },
    { width: 13, alpha: 1, blur: 0, color: PLUM },
    { width: 8, alpha: 1, blur: 0 },
    { width: 2, alpha: 1, blur: 0, color: WHITE }
  ],
  curveAfter: { won: '74,6,56', lost: '255,138,192' },
  drawFlyer,
  drawParticles: drawSprinkles,
  burst: { colors: [...CANDY, WHITE], count: 120, size: 8 },
  celebration: { colors: CANDY, count: 110, size: 6 },
  drawOverlay: createOverlay(),
  guides: {
    line: [0.5, 0],
    label: [1, 0],
    plate: 'rgba(74,6,56,0.85)',
    target: '#7a0058',
    targetWidth: 3,
    hint: WHITE,
    textEdge: PLUM,
    hudTop: 34
  },
  vars: {
    '--look-page': [
      'radial-gradient(circle, #ff3f8f99 4px, transparent 4.5px) 0 0 / 56px 56px',
      'radial-gradient(circle, #35c8ff88 3px, transparent 3.5px) 28px 14px / 56px 56px',
      'radial-gradient(circle, #ffe45c77 3px, transparent 3.5px) 14px 40px / 56px 56px',
      'repeating-linear-gradient(45deg, #ff8ad01c 0 22px, transparent 22px 44px)',
      'linear-gradient(#5c0a48, #2e0424 60%, #4a0638)'
    ].join(', '),
    '--look-frame': `0 0 0 2px ${WHITE}, 0 0 0 4px #ff1f4a, 0 0 0 6px ${WHITE}, 0 0 0 7px ${PINK}, 0 0 44px 10px #ff8ad0bb`,
    '--look-gap': '12px',
    '--look-panel': `${PLUM}f2`,
    '--look-number': `-1px -1px 0 ${PLUM}, 1px 1px 0 ${PLUM}, 3px 3px 0 ${PLUM}, 5px 5px 0 ${PINK}, 0 0 26px ${PLUM}`
  }
}
