import type { Particle } from '~/utils/canvas-draw'
import { DRAGON_PIECES, GOLD, INKWELL, JADE, JEWELS, PALE_JADE, PEARL, RUBY, coin, flame, gem } from './dragon-pieces'
import { TAU, createMoodClock, disc, drawLettering, drawSky, letters, moodFor, outlined, picture, plated, scatter, sky, trace, verdict } from './scene-kit'
import type { Ctx, Skies } from './scene-kit'
import type { Backdrop, SceneState, VisualTheme } from './types'

// The night valley of Dragon's Hoard, in Metaincognita Slots, redrawn to be
// flown over: a small jade dragon robbing a very large red one.

const HOARD_SKIES: Skies = {
  idle: sky('#0c0640', '#3c1684', '#a8307e', '#ff925e'),
  flight: sky('#1a0a5e', '#7a1fae', '#ff4f7b', '#ffb04a'),
  /** The dragon's fire on the clouds */
  rush: sky('#30004a', '#c0106a', '#ff5a1a', '#ffe06a'),
  win: sky('#0a3a7a', '#1aa3b0', '#8ae08a', '#fff0a0'),
  loss: sky('#050208', '#14060e', '#300a0a', '#6a1c08')
}

/** Where the gold starts, as a share of the height */
const GROUND = 0.8
/** How far the gold can pile up, as a share of the height */
const PILE = 0.04

// ── Painted once per size; the moving ones join up with themselves ──────────

function paintHeavens(c: Ctx, w: number, h: number) {
  const random = scatter(8)
  for (let i = 0; i < 80; i++) {
    c.globalAlpha = 0.3 + random() * 0.7
    disc(c, random() * w, random() * h * 0.5, 0.5 + random(), PEARL)
  }
  c.globalAlpha = 1
  const [x, y, r] = [w * 0.27, h * 0.36, h * 0.17]
  const halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 3)
  halo.addColorStop(0, 'rgba(255,220,130,0.6)')
  halo.addColorStop(1, 'rgba(255,200,100,0)')
  c.fillStyle = halo
  c.fillRect(0, 0, w, h)
  disc(c, x, y, r, '#fff0b8')
  for (const [dx, dy, size] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.15, -0.45, 0.12], [-0.2, 0.5, 0.14]] as const) disc(c, x + dx * r, y + dy * r, size * r, '#ffdf8e')
}

function ridge(c: Ctx, w: number, h: number, y: number, rise: number, peaks: number, top: string, base: string) {
  const rock = c.createLinearGradient(0, y - rise, 0, h * 0.9)
  rock.addColorStop(0, top)
  rock.addColorStop(1, base)
  c.fillStyle = rock
  c.beginPath()
  c.moveTo(0, h)
  for (let i = 0; i <= peaks * 2; i++) {
    // The last peak is the first one again, so the strip joins up
    const k = i % (peaks * 2)
    c.lineTo(i * w / (peaks * 2), y - (k % 2 ? rise * (0.6 + 0.4 * Math.abs(Math.sin(k * 1.7))) : rise * 0.12 * (k % 3)))
  }
  c.lineTo(w, h)
  c.fill()
}

function pagoda(c: Ctx, x: number, base: number, s: number, lights: boolean) {
  for (let i = 0; i < 4; i++) {
    const w = (1 - i * 0.18) * s
    const y = base - i * s * 0.42
    if (lights) {
      c.fillStyle = '#ffe07a'
      for (const k of [-1, 0, 1]) c.fillRect(x + k * w * 0.2 - s * 0.045, y - s * 0.23, s * 0.09, s * 0.17)
      continue
    }
    c.fillStyle = '#8a1440'
    c.fillRect(x - w * 0.34, y - s * 0.3, w * 0.68, s * 0.3)
    const tiles = c.createLinearGradient(0, y - s * 0.48, 0, y - s * 0.24)
    tiles.addColorStop(0, '#19c9a0')
    tiles.addColorStop(1, '#054a63')
    c.lineJoin = 'round'
    c.strokeStyle = '#ffe27a'
    c.lineWidth = s * 0.025
    c.fillStyle = tiles
    c.beginPath()
    c.moveTo(x - w * 0.74, y - s * 0.33)
    c.quadraticCurveTo(x - w * 0.4, y - s * 0.28, x - w * 0.24, y - s * 0.48)
    c.lineTo(x + w * 0.24, y - s * 0.48)
    c.quadraticCurveTo(x + w * 0.4, y - s * 0.28, x + w * 0.74, y - s * 0.33)
    c.quadraticCurveTo(x, y - s * 0.17, x - w * 0.74, y - s * 0.33)
    c.fill()
    c.stroke()
  }
  if (lights) return
  c.fillStyle = '#ffe27a'
  c.fillRect(x - s * 0.025, base - s * 2, s * 0.05, s * 0.32)
}

function paintValley(c: Ctx, w: number, h: number, lights: boolean) {
  if (!lights) ridge(c, w, h, h * 0.8, h * 0.2, Math.max(3, Math.round(w / 170)), '#5f1f96', '#c23a92')
  const count = Math.max(2, Math.round(w / 260))
  for (let i = 0; i < count; i++) {
    pagoda(c, (i + 0.5) * w / count, h * (0.82 + (i % 2) * 0.02), h * (i % 2 ? 0.13 : 0.17), lights)
  }
}

/** Gold to the horizon, with better things sticking out of it. */
function paintHoard(c: Ctx, w: number, h: number) {
  const waves = Math.max(2, Math.round(w / 260))
  const surface = (x: number) => h * (GROUND + 0.045) - Math.sin(x / w * TAU * waves) * h * 0.028
  const pile = c.createLinearGradient(0, h * GROUND, 0, h)
  pile.addColorStop(0, '#ffd84a')
  pile.addColorStop(0.5, '#e08a10')
  pile.addColorStop(1, '#8a3a04')
  c.fillStyle = pile
  c.strokeStyle = INKWELL
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(-6, h * 1.2)
  for (let x = -6; x <= w + 6; x += 6) c.lineTo(x, surface(x))
  c.lineTo(w + 6, h * 1.2)
  c.fill()
  c.stroke()

  const random = scatter(37)
  const size = Math.max(4, h * 0.022)
  for (let i = 0; i < w / 4; i++) {
    const x = random() * w
    const depth = random()
    const y = surface(x) + size + depth * h * (0.2 + PILE)
    const r = size * (0.8 + depth * 0.6)
    // Again at the other end, where a coin crosses the join
    for (const at of [x - w, x, x + w]) {
      if (at < -r * 2 || at > w + r * 2) continue
      c.fillStyle = '#9a4a06'
      c.beginPath()
      c.ellipse(at, y + r * 0.22, r, r * 0.55, 0, 0, TAU)
      c.fill()
      c.fillStyle = i % 4 ? '#ffc93c' : '#ffe98a'
      c.beginPath()
      c.ellipse(at, y, r, r * 0.55, 0, 0, TAU)
      c.fill()
    }
  }

  const count = Math.max(3, Math.round(w / 105))
  const s = h * 0.052
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const y = surface(x) + s * 0.3
    if (i % 4 === 0) {
      // A chest, brim-full
      outlined(c, '#7a3414', INKWELL, 3, () => c.roundRect(x - s * 1.3, y - s, s * 2.6, s * 1.7, 3))
      c.fillStyle = GOLD
      c.fillRect(x - s * 1.3, y - s * 0.55, s * 2.6, s * 0.25)
      for (const k of [-1, 0, 1]) coin(c, x + k * s * 0.75, y - s * (1.15 + (k ? 0 : 0.25)), s * 0.42)
      gem(c, x + s * 0.4, y - s * 1.45, s * 0.38, RUBY)
    } else if (i % 4 === 1) {
      gem(c, x, y - s * 0.5, s * 0.85, JEWELS[(i >> 1) % 6]!)
      gem(c, x + s * 1.3, y, s * 0.5, JEWELS[(i + 2) % 6]!)
    } else if (i % 4 === 2) {
      // A crown
      outlined(c, plated(c, y - s * 1.6, y + s * 0.3), INKWELL, 3, () =>
        trace(c, x, y, s, [[-1.1, 0.3], [-1.3, -1.3], [-0.55, -0.6], [0, -1.6], [0.55, -0.6], [1.3, -1.3], [1.1, 0.3]]))
      for (const k of [-1, 0, 1]) disc(c, x + k * s * 0.62, y - s * 0.12, s * 0.2, JEWELS[k + 1]!)
    } else {
      // A cup
      outlined(c, plated(c, y - s * 1.6, y + s * 0.5), INKWELL, 3, () => {
        c.moveTo(x - s * 0.8, y - s * 1.6)
        c.lineTo(x + s * 0.8, y - s * 1.6)
        c.quadraticCurveTo(x + s * 0.7, y - s * 0.5, x + s * 0.15, y - s * 0.4)
        c.lineTo(x + s * 0.15, y + s * 0.1)
        c.lineTo(x + s * 0.55, y + s * 0.4)
        c.lineTo(x - s * 0.55, y + s * 0.4)
        c.lineTo(x - s * 0.15, y + s * 0.1)
        c.lineTo(x - s * 0.15, y - s * 0.4)
        c.quadraticCurveTo(x - s * 0.7, y - s * 0.5, x - s * 0.8, y - s * 1.6)
        c.closePath()
      })
    }
  }
}

// ── The sleeper ─────────────────────────────────────────────────────────────

/**
 * The owner of the gold, lying along the horizon with its chin down. `wake`
 * runs from 0, asleep, to 1. It follows the multiplier on screen and nothing
 * else, so it stirs the same way in every flight.
 */
function drawSleeper(c: Ctx, w: number, h: number, wake: number, time: number) {
  // Low and to the right, clear of the flight
  const s = Math.min(h / 118, w / 230)
  const breath = Math.sin(time * 0.0016) * 0.025
  c.save()
  c.translate(w * 0.62, h * (GROUND + 0.055))
  c.scale(s, s)
  const part = (fill: string | CanvasGradient, path: () => void) => outlined(c, fill, INKWELL, 1.6, path)
  const scales = c.createLinearGradient(0, -48, 0, 0)
  scales.addColorStop(0, '#ff4a4a')
  scales.addColorStop(0.5, '#c0142e')
  scales.addColorStop(1, '#5a0628')

  // Tail, round behind and up
  part(GOLD, () => trace(c, 103, -40, 1, [[0, 6], [-6, 0], [1, -11], [8, 0]]))
  for (const [color, width] of [[INKWELL, 10.5], ['#c0142e', 7.5]] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(78, -6)
    c.bezierCurveTo(102, 2, 112, -18, 103, -34)
    c.stroke()
  }

  c.save()
  c.scale(1, 1 + breath)
  // Spines along the back, then the back itself
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.12 + i * 0.094)
    const [sx, sy] = [44 + Math.cos(a) * 42, Math.sin(a) * 40]
    part('#ffb01f', () => trace(c, sx, sy, 1, [[-4, 4], [Math.cos(a) * 9, Math.sin(a) * 9], [4, 4]]))
  }
  part(scales, () => {
    c.moveTo(0, 2)
    c.bezierCurveTo(0, -56, 88, -56, 90, 2)
    c.closePath()
  })
  c.strokeStyle = 'rgba(255,190,120,0.4)'
  c.lineWidth = 1.2
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7 - row; i++) {
      c.beginPath()
      c.arc(20 + row * 4 + i * 8.5, -12 - row * 8, 4, 0.2, Math.PI - 0.2)
      c.stroke()
    }
  }
  // A folded wing, lifting as it wakes
  const lift = wake * 13
  part('#7a0a34', () => {
    c.moveTo(24, -24)
    c.quadraticCurveTo(42, -58 - lift, 82, -38 - lift)
    c.quadraticCurveTo(74, -30, 76, -18)
    c.quadraticCurveTo(64, -26, 58, -12)
    c.quadraticCurveTo(48, -22, 40, -10)
    c.quadraticCurveTo(34, -20, 24, -24)
    c.closePath()
  })
  c.strokeStyle = '#ffb01f'
  c.lineWidth = 1.5
  c.beginPath()
  for (const [ex, ey] of [[76, -18], [58, -12], [40, -10]] as const) {
    c.moveTo(27, -26)
    c.quadraticCurveTo((27 + ex) / 2 + 6, -44 - lift * 0.8, ex, ey)
  }
  c.stroke()
  c.restore()

  // The head comes up off the gold
  c.translate(8, -3 - wake * 9)
  c.rotate(wake * 0.1)
  part(scales, () => {
    c.moveTo(20, 8 + wake * 8)
    c.quadraticCurveTo(22, -26, -4, -25)
    c.lineTo(-10, 0)
    c.closePath()
  })
  for (const [dx, dy] of [[4, 2], [0, 0]] as const) {
    part(GOLD, () => {
      c.moveTo(-8 + dx, -23 + dy)
      c.quadraticCurveTo(0 + dx, -40 + dy, 18 + dx, -42 + dy)
      c.quadraticCurveTo(8 + dx, -33 + dy, 2 + dx, -20 + dy)
      c.closePath()
    })
  }
  if (wake > 0.55) {
    // Smoke turns to fire behind the teeth
    c.globalAlpha = Math.min(1, (wake - 0.55) * 3)
    c.save()
    c.translate(-50, -1)
    c.rotate(-Math.PI / 2 - 0.12)
    flame(c, 0, 4, 11, 20 + wake * 14 + Math.sin(time * 0.007) * 3, Math.sin(time * 0.005) * 3)
    c.restore()
    c.globalAlpha = 1
  }
  part('#8a0e2c', () => {
    // Lower jaw
    c.moveTo(-6, -3)
    c.lineTo(-44, -3 + wake * 5)
    c.quadraticCurveTo(-46, 3 + wake * 6, -36, 3 + wake * 5)
    c.lineTo(-4, 5)
    c.closePath()
  })
  part(scales, () => {
    c.moveTo(-2, -25)
    c.quadraticCurveTo(-16, -30, -27, -21)
    c.quadraticCurveTo(-38, -17, -46, -17)
    c.quadraticCurveTo(-55, -15, -53, -6)
    c.quadraticCurveTo(-50, -2, -40, -3)
    c.lineTo(-6, -1)
    c.quadraticCurveTo(6, -8, -2, -25)
    c.closePath()
  })
  c.fillStyle = PEARL
  for (const tx of [-47, -38, -29]) {
    c.beginPath()
    trace(c, tx, -3.4, 1, [[-2, 0], [2, 0], [0, 5]])
    c.fill()
  }
  disc(c, -48, -12, 1.8, INKWELL)

  // The eye: a line, a slit, and then the whole thing
  if (wake < 0.08) {
    c.strokeStyle = INKWELL
    c.lineWidth = 1.8
    c.beginPath()
    c.arc(-19, -18, 4.5, 0.15, Math.PI - 0.15)
    c.stroke()
  } else {
    c.fillStyle = `rgba(255,220,60,${(0.4 * wake).toFixed(3)})`
    c.beginPath()
    c.arc(-19, -16, 9, 0, TAU)
    c.fill()
    part('#ffe45c', () => c.ellipse(-19, -16, 5.4, 0.8 + wake * 4.2, 0.12, 0, TAU))
    c.fillStyle = '#1a0500'
    c.beginPath()
    c.ellipse(-20, -16, 1.2, wake * 4, 0, 0, TAU)
    c.fill()
  }
  part(GOLD, () => trace(c, -19, -22 + (1 - wake) * 1.5, 1, [[-8, 1 + wake * 3], [7, -4], [9, 0], [-7, 3 + wake * 3]]))

  // Breath from the nostril: slow when it sleeps
  const puffs = 3
  for (let i = 0; i < puffs; i++) {
    const life = (time * 0.0004 + i / puffs) % 1
    c.globalAlpha = 0.45 * (1 - life)
    disc(c, -52 - life * 9, -14 - life * 26, 2 + life * 6, '#e8d8f0')
  }
  if (wake < 0.08) {
    for (let i = 0; i < 3; i++) {
      const life = (time * 0.0003 + i / 3) % 1
      c.globalAlpha = Math.sin(life * Math.PI)
      letters(c, 'Z', -26 + life * 12, -38 - life * 22, 6 + life * 8, PEARL)
    }
  }
  c.restore()
}

// ── The rest of the moving scene ────────────────────────────────────────────

/** Paper lanterns on a string. They light one by one toward a target line. */
function drawLanterns(c: Ctx, w: number, h: number, time: number, power: number, approach: number) {
  const count = Math.max(5, Math.round(w / 95))
  const gap = w / count
  const r = Math.min(11, h * 0.034)
  c.strokeStyle = '#ffe27a'
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = 0; i < count; i++) {
    c.moveTo(i * gap, 7)
    c.quadraticCurveTo((i + 0.5) * gap, 7 + r * 1.3, (i + 1) * gap, 7)
  }
  c.stroke()
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * gap + Math.sin(time * 0.0012 + i) * 1.5
    const y = 9 + r * 1.7
    const lit = Math.min(1, power * 1.6) * (approach > 0 && i >= approach * count ? 0.25 : 1)
    const glow = c.createRadialGradient(x, y, 1, x, y, r * 3)
    glow.addColorStop(0, `rgba(255,190,70,${(lit * 0.75).toFixed(3)})`)
    glow.addColorStop(1, 'rgba(255,90,40,0)')
    c.fillStyle = glow
    c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6)
    outlined(c, '#6a0a20', INKWELL, 2, () => c.ellipse(x, y, r * 1.1, r * 0.9, 0, 0, TAU))
    c.globalAlpha = lit
    c.fillStyle = '#ff4a2f'
    c.beginPath()
    c.ellipse(x, y, r * 1.1, r * 0.9, 0, 0, TAU)
    c.fill()
    c.fillStyle = '#ffe07a'
    c.beginPath()
    c.ellipse(x, y, r * 0.55, r * 0.7, 0, 0, TAU)
    c.fill()
    c.globalAlpha = 1
    c.fillStyle = GOLD
    c.fillRect(x - r * 0.5, y - r * 1.05, r, r * 0.28)
    c.fillRect(x - r * 0.5, y + r * 0.78, r, r * 0.28)
    c.fillRect(x - 0.75, y + r, 1.5, r * 0.7)
  }
  c.fillStyle = '#8a1440'
  c.fillRect(0, 0, w, 7)
  c.fillStyle = GOLD
  c.fillRect(0, 6, w, 2)
}

/** Embers on the wind, more of them the hotter it gets. */
function drawEmbers(c: Ctx, w: number, h: number, time: number, flown: number, heat: number) {
  const random = scatter(67)
  for (let i = 0; i < 50 * heat; i++) {
    const life = (time * (0.00012 + random() * 0.00016) + random()) % 1
    const x = (((random() * w * 1.2 - flown * 60 * (0.5 + random())) % w) + w) % w
    c.globalAlpha = Math.sin(life * Math.PI) * 0.9
    disc(c, x, h * (0.92 - life * 0.85), 1 + random() * 2, i % 2 ? '#ffe45c' : '#ff7a1c')
  }
  c.globalAlpha = 1
}

function createBackdrop(): Backdrop {
  let art: Record<'heavens' | 'far' | 'valley' | 'lights' | 'hoard', HTMLCanvasElement> | null = null
  const tick = createMoodClock(scene => moodFor(scene, HOARD_SKIES))
  let wake = 0
  let last = 0

  return {
    resize: (w, h, dpr) => {
      const paint = (p: (c: Ctx) => void) => picture(w, h, dpr, p)
      art = {
        heavens: paint(c => paintHeavens(c, w, h)),
        far: paint(c => ridge(c, w, h, h * 0.72, h * 0.27, Math.max(2, Math.round(w / 260)), '#a63aa8', '#ff7a8a')),
        valley: paint(c => paintValley(c, w, h, false)),
        lights: paint(c => paintValley(c, w, h, true)),
        // Deep enough to still reach the bottom when it piles up
        hoard: picture(w, h * (1 + PILE), dpr, c => paintHoard(c, w, h))
      }
    },
    draw: (ctx, w, h, scene) => {
      const { mood, time, flown } = tick(scene)
      // From takeoff to 10× and beyond
      const heat = Math.max(0, (mood.power - 0.55) / 0.45)
      const over = scene.phase === 'CRASHED' || scene.phase === 'BUSTED'
      // A win gets away without waking it; a loss does not
      const goal = scene.phase === 'RUNNING' ? heat : over && !scene.won ? 1 : 0
      wake = scene.reducedMotion ? goal : wake + (goal - wake) * (1 - Math.exp(-Math.max(0, time - last) / 260))
      last = time
      if (!art) return
      const strip = (image: HTMLCanvasElement, speed: number, y = 0, height = h) => {
        const x = (flown * speed) % w
        ctx.drawImage(image, -x, y, w, height)
        ctx.drawImage(image, w - x, y, w, height)
      }

      drawSky(ctx, w, h * 0.9, mood.sky)
      ctx.globalAlpha = 0.25 + Math.min(1, mood.power * 1.6) * 0.75
      ctx.drawImage(art.heavens, 0, 0, w, h)
      ctx.globalAlpha = 1
      strip(art.far, 14)
      strip(art.valley, 38)
      ctx.globalAlpha = Math.min(1, mood.power * 1.9)
      strip(art.lights, 38)
      ctx.globalAlpha = 1
      // After a loss the lights go out on everything but the dragon
      const dark = Math.max(0, 1 - mood.power / 0.4)
      const shade = (alpha: number) => {
        if (dark <= 0) return
        ctx.fillStyle = `rgba(12,2,16,${(dark * alpha).toFixed(3)})`
        ctx.fillRect(0, 0, w, h)
      }
      shade(0.6)
      // The gold piles higher the longer the flight
      const pile = -heat * h * PILE
      ctx.save()
      ctx.translate(0, pile)
      drawSleeper(ctx, w, h, wake, time)
      ctx.restore()
      strip(art.hoard, 105, pile, h * (1 + PILE))
      shade(0.35)
      drawEmbers(ctx, w, h, time, flown, over && !scene.won ? 0.8 : heat)
      // Behind the flight, so they can never hide a crate or a slot trigger
      drawLanterns(ctx, w, h, time, mood.power, scene.approach)
    }
  }
}

// ── The thief, sparks, lettering ────────────────────────────────────────────

/** A young jade dragon. Its wings carry the multiplier's color. */
function drawFlyer(
  ctx: Ctx, x: number, y: number, angle: number, color: string, scale: number, reducedMotion: boolean, time: number
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)
  const part = (fill: string | CanvasGradient, path: () => void) => outlined(ctx, fill, INKWELL, 2.2, path)
  // About two beats a second
  const beat = reducedMotion ? 0.7 : Math.sin(time * 0.0125)
  const wing = (dx: number, reach: number) => part(color, () => {
    const tip = -reach * beat
    ctx.moveTo(5 + dx, -3)
    ctx.quadraticCurveTo(-1 + dx, tip * 0.7 - 5, -9 + dx, tip - 3)
    ctx.quadraticCurveTo(-9 + dx, tip * 0.55, -14 + dx, tip * 0.45)
    ctx.quadraticCurveTo(-9 + dx, tip * 0.25, -10 + dx, -1)
    ctx.closePath()
  })
  wing(4, 17)
  const hide = ctx.createLinearGradient(0, -8, 0, 8)
  hide.addColorStop(0, PALE_JADE)
  hide.addColorStop(0.4, '#2fd873')
  hide.addColorStop(1, '#067a4a')
  part(hide, () => {
    ctx.moveTo(-24, 3)
    ctx.quadraticCurveTo(-10, -9, 6, -6)
    ctx.quadraticCurveTo(12, -11, 18, -8)
    ctx.quadraticCurveTo(28, -6, 28, -1)
    ctx.quadraticCurveTo(26, 3, 17, 2)
    ctx.quadraticCurveTo(8, 9, -6, 7)
    ctx.quadraticCurveTo(-16, 6, -24, 3)
    ctx.closePath()
  })
  ctx.fillStyle = '#ffe08a'
  ctx.beginPath()
  ctx.moveTo(14, 2.5)
  ctx.quadraticCurveTo(5, 8, -10, 5.6)
  ctx.quadraticCurveTo(3, 4, 14, 2.5)
  ctx.fill()
  for (const [hx, hy] of [[13, -9], [10, -7.5]] as const) {
    part(GOLD, () => trace(ctx, hx, hy, 1, [[-1.5, 1], [-9, -6], [2.5, -0.5]]))
  }
  disc(ctx, 19, -4.4, 2.5, PEARL)
  disc(ctx, 19.8, -4.4, 1.3, INKWELL)
  disc(ctx, 26, -3, 0.8, INKWELL)
  wing(0, 21)
  // The loot
  coin(ctx, 6, 10, 4)
  ctx.restore()
}

/** Everything that flies off is gold or a jewel. */
function drawTreasure(ctx: Ctx, particles: Particle[]) {
  particles.forEach((p, i) => {
    const size = Math.max(1.5, p.size * (1 - p.life / p.maxLife))
    if (size < 3) disc(ctx, p.x, p.y, size, p.color)
    else if (i % 3 === 0) gem(ctx, p.x, p.y, size, p.color)
    else coin(ctx, p.x, p.y, size)
  })
}

/** Coins and jewels from above, for a round that made money. */
function drawGoldRain(ctx: Ctx, w: number, h: number, elapsed: number) {
  const random = scatter(43)
  for (let i = 0; i < 40; i++) {
    const x = random() * w
    const y = elapsed * (0.2 + random() * 0.2) - random() * h * 1.4 - 20
    const spin = elapsed * 0.004 * (0.5 + random()) + random() * TAU
    if (y < -20 || y > h + 20) continue
    ctx.save()
    ctx.translate(x, y)
    if (i % 4 === 0) {
      gem(ctx, 0, 0, 9, JEWELS[i % 6]!)
    } else {
      ctx.scale(0.3 + 0.7 * Math.abs(Math.cos(spin)), 1)
      coin(ctx, 0, 0, 9)
    }
    ctx.restore()
  }
}

const WIN_FACE = [PEARL, '#fff3a0', '#ffe45c', GOLD, GOLD, '#ffa81c', '#ff8a1c'] as const
const LOSS_FACE = ['#ffe07a', '#ffc23f', '#ff9a2e', '#ff6a1a', '#e03a14', '#b01c10', '#8a1010'] as const

type Letters = ReturnType<typeof drawLettering>

/** Fire along the top of the letters, rising as `heat` goes from 0 to 1. */
function drawBurning(ctx: Ctx, { left, top, px, cells }: Letters, heat: number, time: number) {
  const heads = new Map<number, number>()
  for (const cell of cells) heads.set(cell.x, Math.min(heads.get(cell.x) ?? 9, cell.y))
  for (const [column, row] of heads) {
    if (column % 2) continue
    const height = px * heat * (2.2 + (column * 5) % 7 * 0.35 + Math.sin(time * 0.006 + column) * 0.5)
    flame(ctx, left + (column + 0.5) * px, top + (row + 0.6) * px, px * 1.7, height, Math.sin(time * 0.004 + column * 0.7) * px * 0.5)
  }
}

/** How long the letters take to catch, in ms */
const CATCH_MS = 900

function createOverlay() {
  let endedAt: number | null = null
  return (ctx: Ctx, w: number, h: number, scene: SceneState) => {
    if (scene.phase !== 'CRASHED') endedAt = null
    else endedAt ??= scene.globalTime
    const elapsed = endedAt === null ? 0 : scene.globalTime - endedAt
    const text = verdict(scene)
    if (!text) return
    if (scene.won && !scene.reducedMotion) drawGoldRain(ctx, w, h, elapsed)
    const style = {
      ink: INKWELL,
      edge: scene.won ? JADE : '#5a0a10',
      face: (row: number) => (scene.won ? WIN_FACE : LOSS_FACE)[row]!
    }
    const placed = drawLettering(ctx, w, h, text, style)
    if (scene.won) return
    // Reduced motion shows them already alight, and still
    drawBurning(ctx, placed, scene.reducedMotion ? 1 : Math.min(elapsed / CATCH_MS, 1), scene.reducedMotion ? 0 : scene.globalTime)
  }
}

export const DRAGONS_HOARD: VisualTheme = {
  id: 'dragons-hoard',
  name: 'Dragon\'s Hoard',
  createBackdrop,
  curveColor: (m) => {
    if (m >= 10) return '#ff4a5c'
    if (m >= 5) return '#ff9a2e'
    if (m >= 3) return '#ffe45c'
    if (m >= 2) return '#c6ff4f'
    return '#5affd0'
  },
  curve: [
    // The thief's own tail: jade scales over a gold belly
    { width: 31, alpha: 1, blur: 0, color: INKWELL },
    { width: 27, alpha: 1, blur: 0, color: '#067a4a' },
    { width: 27, alpha: 1, blur: 0, color: '#3fe07a', dash: [7, 4] },
    { width: 18, alpha: 1, blur: 0, color: GOLD },
    { width: 14, alpha: 1, blur: 0, color: INKWELL },
    { width: 8.5, alpha: 1, blur: 0 },
    { width: 2.5, alpha: 1, blur: 0, color: '#ffffff' }
  ],
  curveAfter: { won: '255,226,122', lost: '255,106,40' },
  drawFlyer,
  pieces: DRAGON_PIECES,
  drawParticles: drawTreasure,
  burst: { colors: ['#ff5a1a', '#ffe45c', RUBY, '#ff9a1c', '#38b6ff'], count: 110, size: 10 },
  celebration: { colors: JEWELS, count: 100, size: 8 },
  drawOverlay: createOverlay(),
  guides: {
    line: [0.2, 0.05],
    label: [1, 0],
    plate: 'rgba(22,4,46,0.85)',
    target: '#ffffff',
    targetWidth: 2,
    hint: '#ffffff',
    textEdge: INKWELL,
    hudTop: 42
  },
  vars: {
    // Overlapping scales
    '--look-page': [
      'radial-gradient(circle at 50% 0, transparent 21px, #ffd23f1c 21.5px 23px, transparent 23.5px) 0 0 / 48px 32px',
      'radial-gradient(circle at 50% 0, transparent 21px, #2fe08a22 21.5px 23px, transparent 23.5px) 24px 16px / 48px 32px',
      'linear-gradient(#0a4a48, #1a0a40 60%, #3a0a4a)'
    ].join(', '),
    '--look-frame': `0 0 0 2px ${GOLD}, 0 0 0 4px #8a3400, 0 0 0 5px ${GOLD}, 0 0 0 7px ${JADE}, 0 0 46px 10px #ff7a1a99`,
    '--look-gap': '12px',
    '--look-panel': '#1a0634f2',
    '--look-number': `-1px -1px 0 ${INKWELL}, 1px 1px 0 ${INKWELL}, 3px 3px 0 ${INKWELL}, 5px 5px 0 #a02a7e, 0 0 26px ${INKWELL}`
  }
}
