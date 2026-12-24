import type { Particle } from '~/utils/canvas-draw'
import { TAU, createMoodClock, disc, drawLettering, drawSky, moodFor, outlined, picture, scatter, sky, starPath, verdict } from './scene-kit'
import type { Ctx, Skies } from './scene-kit'
import { DARK_GOLD, GOLD, IVORY, NIGHT, PALE_GOLD, RUBY, TUBES, VEGAS_PIECES, chip, letters, plated } from './vegas-pieces'
import type { Backdrop, SceneState, VisualTheme } from './types'

const VEGAS_SKIES: Skies = {
  idle: sky('#03061c', '#0c1650', '#3a2a86', '#b0607a'),
  flight: sky('#050a2c', '#16227a', '#6a2a8a', '#ffa04a'),
  /** The meltdown */
  rush: sky('#2a0404', '#90140a', '#ff5a10', '#ffe07a'),
  win: sky('#0a2a5a', '#0a7a8a', '#e0b030', '#fff0a0'),
  /** Blackout */
  loss: sky('#010103', '#08050a', '#160608', '#3a0c08')
}

/** Where the street meets the water, as a share of the height */
const SHORE = 0.8

// ── Painted once per size ───────────────────────────────────────────────────

/** The whole strip, `w` wide so it can scroll round and round: the buildings,
 *  or only what lights up on them, which can then fail. */
function paintStrip(c: Ctx, w: number, h: number, lights: boolean) {
  const base = h * SHORE
  const count = Math.max(3, Math.round(w / 145))
  const slot = w / count
  const s = Math.min(h * 0.4, slot * 1.5)
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * slot
    const [tube, other] = [TUBES[i % 6]!, TUBES[(i + 2) % 6]!]
    c.lineJoin = 'round'
    c.lineWidth = 2.5
    if (i % 5 === 0) hotel(c, x, base, s, ['LUCKY 7', 'SLOTS'][i % 2]!, tube, other, lights)
    else if (i % 5 === 1) pyramid(c, x, base, s, lights)
    else if (i % 5 === 2) wheel(c, x, base, s, lights)
    else if (i % 5 === 3) hotel(c, x, base, s * 0.85, ['BUFFET', 'CHAPEL'][i % 2]!, tube, other, lights)
    else needle(c, x, base, s, lights)
  }
}

/** Neon tubing: a soft wide stroke under a bright thin one. */
function tubing(c: Ctx, color: string, path: () => void) {
  c.strokeStyle = color
  for (const [width, alpha] of [[8, 0.25], [2.5, 1]] as const) {
    c.lineWidth = width
    c.globalAlpha = alpha
    c.beginPath()
    path()
    c.stroke()
  }
  c.globalAlpha = 1
}

function hotel(c: Ctx, x: number, base: number, s: number, name: string, tube: string, other: string, lights: boolean) {
  const [w, h] = [s * 0.52, s * 0.86]
  const board = { y: base - h - s * 0.02, h: s * 0.2, w: s * 0.66 }
  if (!lights) {
    c.fillStyle = '#1c0f3a'
    c.fillRect(x - w / 2, base - h, w, h)
    c.fillStyle = '#2a1650'
    c.fillRect(x - w / 2, base - h, w * 0.3, h)
    c.fillStyle = NIGHT
    c.fillRect(x - board.w / 2, board.y - board.h / 2, board.w, board.h)
    return
  }
  const random = scatter(name.length * 131)
  const cell = s * 0.075
  for (let wy = base - h + s * 0.17; wy < base - cell; wy += cell) {
    for (let wx = x - w / 2 + cell * 0.5; wx < x + w / 2 - cell * 0.5; wx += cell) {
      if (random() < 0.4) continue
      c.fillStyle = random() < 0.75 ? '#ffd98a' : other
      c.fillRect(wx, wy, cell * 0.6, cell * 0.55)
    }
  }
  tubing(c, tube, () => c.rect(x - board.w / 2, board.y - board.h / 2, board.w, board.h))
  tubing(c, other, () => {
    c.moveTo(x - w / 2, base)
    c.lineTo(x - w / 2, base - h + s * 0.1)
    c.moveTo(x + w / 2, base)
    c.lineTo(x + w / 2, base - h + s * 0.1)
  })
  letters(c, name, x, board.y + 1, s * 0.125, IVORY)
}

function pyramid(c: Ctx, x: number, base: number, s: number, lights: boolean) {
  const [half, h] = [s * 0.5, s * 0.72]
  if (!lights) {
    for (const [side, fill] of [[-1, '#2a2050'], [1, '#150c30']] as const) {
      c.fillStyle = fill
      c.beginPath()
      c.moveTo(x, base - h)
      c.lineTo(x + side * half, base)
      c.lineTo(x, base)
      c.fill()
    }
    return
  }
  // The beam off the top
  const beam = c.createLinearGradient(0, base - h, 0, base - h - s * 1.4)
  beam.addColorStop(0, 'rgba(255,255,235,0.85)')
  beam.addColorStop(1, 'rgba(255,255,235,0)')
  c.fillStyle = beam
  c.beginPath()
  c.moveTo(x - 2, base - h)
  c.lineTo(x - s * 0.09, base - h - s * 1.4)
  c.lineTo(x + s * 0.09, base - h - s * 1.4)
  c.lineTo(x + 2, base - h)
  c.fill()
  tubing(c, GOLD, () => {
    c.moveTo(x - half, base)
    c.lineTo(x, base - h)
    c.lineTo(x + half, base)
    for (const at of [0.35, 0.65]) {
      c.moveTo(x - half * at, base - h * (1 - at))
      c.lineTo(x + half * at, base - h * (1 - at))
    }
  })
}

function wheel(c: Ctx, x: number, base: number, s: number, lights: boolean) {
  const r = s * 0.36
  const y = base - r * 1.25
  if (!lights) {
    c.strokeStyle = '#2a1650'
    c.lineWidth = s * 0.05
    c.beginPath()
    c.moveTo(x - r * 0.6, base)
    c.lineTo(x, y)
    c.lineTo(x + r * 0.6, base)
    c.stroke()
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.stroke()
    return
  }
  tubing(c, '#ff3ea5', () => c.arc(x, y, r, 0, TAU))
  tubing(c, '#2de2ff', () => {
    for (let i = 0; i < 12; i++) {
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(i * TAU / 12) * r, y + Math.sin(i * TAU / 12) * r)
    }
  })
  for (let i = 0; i < 12; i++) disc(c, x + Math.cos(i * TAU / 12) * r, y + Math.sin(i * TAU / 12) * r, s * 0.035, TUBES[i % 6]!)
  disc(c, x, y, s * 0.06, GOLD)
}

function needle(c: Ctx, x: number, base: number, s: number, lights: boolean) {
  const top = base - s * 1.12
  if (!lights) {
    c.fillStyle = '#2a1650'
    c.beginPath()
    c.moveTo(x - s * 0.13, base)
    c.quadraticCurveTo(x - s * 0.03, base - s * 0.5, x - s * 0.03, top)
    c.lineTo(x + s * 0.03, top)
    c.quadraticCurveTo(x + s * 0.03, base - s * 0.5, x + s * 0.13, base)
    c.fill()
    c.fillStyle = '#1c0f3a'
    c.beginPath()
    c.ellipse(x, top, s * 0.17, s * 0.06, 0, 0, TAU)
    c.fill()
    return
  }
  tubing(c, '#6dff6a', () => c.ellipse(x, top, s * 0.17, s * 0.06, 0, 0, TAU))
  tubing(c, '#ff5a36', () => {
    c.moveTo(x, top - s * 0.06)
    c.lineTo(x, top - s * 0.24)
  })
  for (let i = 0; i < 9; i++) disc(c, x, top + s * 0.14 + i * s * 0.11, 2, PALE_GOLD)
}

const crater = (w: number, h: number) => ({ x: w / 2, y: h * 0.36, r: Math.min(w * 0.075, h * 0.13) })

/** The volcano, or only the lava on it. */
function paintVolcano(c: Ctx, w: number, h: number, lava: boolean) {
  const { x, y, r } = crater(w, h)
  const base = h * SHORE
  const foot = r * 4.2
  const slope = () => {
    c.moveTo(x - foot, base)
    c.quadraticCurveTo(x - r * 1.7, base - (base - y) * 0.45, x - r, y)
    c.lineTo(x + r, y)
    c.quadraticCurveTo(x + r * 1.7, base - (base - y) * 0.45, x + foot, base)
  }
  if (!lava) {
    const rock = c.createLinearGradient(x - foot, 0, x + foot, 0)
    rock.addColorStop(0, '#4a2440')
    rock.addColorStop(0.45, '#3a1a30')
    rock.addColorStop(1, '#180812')
    c.fillStyle = rock
    c.beginPath()
    slope()
    c.fill()
    c.fillStyle = NIGHT
    c.beginPath()
    c.ellipse(x, y, r, r * 0.22, 0, 0, TAU)
    c.fill()
    return
  }
  const glow = c.createRadialGradient(x, y, 0, x, y, r * 5)
  glow.addColorStop(0, 'rgba(255,140,30,0.8)')
  glow.addColorStop(1, 'rgba(255,60,10,0)')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  c.save()
  c.beginPath()
  slope()
  c.clip()
  c.lineCap = 'round'
  for (const [color, width] of [['#c01808', 0.42], ['#ff6a10', 0.28], ['#ffe07a', 0.11]] as const) {
    c.strokeStyle = color
    c.lineWidth = r * width
    for (const [dx, end, length] of [[-0.7, -2.6, 0.95], [-0.2, -0.7, 0.7], [0.25, 1, 1], [0.75, 2.4, 0.8]] as const) {
      const [ex, ey] = [x + end * r, y + (base - y) * length]
      c.beginPath()
      c.moveTo(x + dx * r, y)
      c.bezierCurveTo(x + dx * r * 1.3, y + (ey - y) * 0.4, ex - end * r * 0.5, y + (ey - y) * 0.6, ex, ey)
      c.stroke()
    }
  }
  c.restore()
  c.fillStyle = '#ffe07a'
  c.beginPath()
  c.ellipse(x, y, r, r * 0.22, 0, 0, TAU)
  c.fill()
}

function paintStars(c: Ctx, w: number, h: number) {
  const random = scatter(19)
  for (let i = 0; i < 70; i++) {
    c.globalAlpha = 0.3 + random() * 0.7
    disc(c, random() * w, random() * h * 0.45, 0.6 + random(), random() < 0.3 ? PALE_GOLD : IVORY)
  }
  c.globalAlpha = 1
}

/** Velvet swags with a gold fringe */
function paintDrapes(c: Ctx, w: number, h: number) {
  const count = Math.max(4, Math.round(w / 120))
  const gap = w / count
  const drop = Math.min(26, h * 0.085)
  for (let i = 0; i < count; i++) {
    const x = i * gap
    const swag = (depth: number) => {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, 5)
      c.quadraticCurveTo(x + gap / 2, depth * 2 - 5, x + gap, 5)
      c.lineTo(x + gap, 0)
      c.fill()
    }
    c.fillStyle = NIGHT
    swag(drop + 5)
    c.fillStyle = GOLD
    swag(drop + 3)
    const velvet = c.createLinearGradient(0, 0, 0, drop)
    velvet.addColorStop(0, '#6a0418')
    velvet.addColorStop(1, '#e0183a')
    c.fillStyle = velvet
    swag(drop)
  }
  for (let i = 0; i <= count; i++) {
    outlined(c, plated(c, 0, drop), NIGHT, 2, () => c.roundRect(i * gap - 4, -4, 8, drop * 0.8, 3))
    disc(c, i * gap, drop * 0.8, 5, GOLD)
  }
}

// ── The moving scene ────────────────────────────────────────────────────────

/** Lava bombs: each one flies its arc, then goes again. */
function drawEruption(c: Ctx, w: number, h: number, time: number, heat: number) {
  const { x, y, r } = crater(w, h)
  const random = scatter(53)
  for (let i = 0; i < 46 * heat; i++) {
    const life = (time / (1500 + random() * 900) + random()) % 1
    const spread = (random() - 0.5) * r * (4 + heat * 7)
    const rise = h * (0.14 + random() * 0.26) * (0.5 + heat * 0.7)
    const size = (2 + random() * 4) * (1 - life * 0.5)
    c.globalAlpha = Math.min(1, (1 - life) * 2)
    disc(c, x + spread * life, y - rise * 4 * life * (1 - life) + life * life * h * 0.12, size + 1.5, '#c01808')
    disc(c, x + spread * life, y - rise * 4 * life * (1 - life) + life * life * h * 0.12, size, life < 0.4 ? '#ffe07a' : '#ff8a1a')
  }
  c.globalAlpha = 1
}

/** Fireworks, for a round that made money. One opens about every half second. */
function drawFireworks(c: Ctx, w: number, h: number, time: number, alpha: number) {
  for (let k = 0; k < 4; k++) {
    const turn = time / 2200 + k / 4
    const life = turn % 1
    const random = scatter(1 + Math.floor(turn) * 97 + k * 31)
    random()
    const [x, y] = [w * (0.1 + random() * 0.8), h * (0.15 + random() * 0.25)]
    const reach = h * 0.24 * (1 - (1 - life) ** 3)
    c.globalAlpha = alpha * (1 - life)
    for (let i = 0; i < 18; i++) {
      const a = i * TAU / 18
      for (const at of [1, 0.72, 0.45]) {
        disc(c, x + Math.cos(a) * reach * at, y + Math.sin(a) * reach * at + life * life * h * 0.05, 1 + at * 1.8, TUBES[(k + Math.floor(turn) + (at < 0.6 ? 1 : 0)) % 6]!)
      }
    }
  }
  c.globalAlpha = 1
}

/** The big sign. Its bulbs are a gauge: they fill as a target line gets near. */
function drawSign(c: Ctx, w: number, h: number, time: number, power: number, approach: number) {
  const s = Math.min(h * 0.15, w * 0.11)
  const [x, y] = [w * 0.17, h * 0.33]
  c.fillStyle = '#3a2430'
  for (const side of [-1, 1]) c.fillRect(x + side * s * 0.7 - 2, y, 4, h * SHORE - y)

  const plate = (grow: number) => {
    c.moveTo(x - s * 1.25 - grow, y)
    c.quadraticCurveTo(x - s * 1.15, y - s * 0.72 - grow, x, y - s * 0.72 - grow)
    c.quadraticCurveTo(x + s * 1.15, y - s * 0.72 - grow, x + s * 1.25 + grow, y)
    c.quadraticCurveTo(x + s * 1.15, y + s * 0.72 + grow, x, y + s * 0.72 + grow)
    c.quadraticCurveTo(x - s * 1.15, y + s * 0.72 + grow, x - s * 1.25 - grow, y)
    c.closePath()
  }
  outlined(c, '#8a1020', NIGHT, 5, () => plate(s * 0.2))
  outlined(c, power > 0.2 ? IVORY : '#6a5a58', GOLD, 2, () => plate(-s * 0.02))
  letters(c, 'FABULOUS', x, y - s * 0.3, s * 0.28, '#1a4fd0')
  letters(c, 'FLAMEOUT', x, y + s * 0.1, s * 0.4, RUBY)
  letters(c, 'NO REAL MONEY', x, y + s * 0.42, s * 0.17, '#1a4fd0')
  outlined(c, power > 0.2 ? GOLD : '#5a4420', NIGHT, 3, () => starPath(c, x, y - s * 1.12, s * 0.4, 0.42))

  const bulbs = 26
  const step = Math.floor(time / 260)
  for (let i = 0; i < bulbs; i++) {
    const a = i / bulbs * TAU - Math.PI / 2
    const lit = approach > 0 ? i < approach * bulbs : (i + 3000 - step % 3000) % 3 === 0
    const bx = x + Math.cos(a) * s * (1.27 - 0.08 * Math.abs(Math.sin(a * 2)))
    const by = y + Math.sin(a) * s * (0.8 + 0.06 * Math.abs(Math.sin(a * 2)))
    disc(c, bx, by, s * 0.06, NIGHT)
    c.globalAlpha = (lit ? 1 : 0.3) * Math.min(1, power * 1.6)
    if (lit) {
      c.globalAlpha *= 0.4
      disc(c, bx, by, s * 0.12, GOLD)
      c.globalAlpha /= 0.4
    }
    disc(c, bx, by, s * 0.055, lit ? '#ffffff' : '#ff9a2e')
    c.globalAlpha = 1
  }
}

/** The lake in front, and fountains that dance harder as the flight heats up. */
function drawFountains(c: Ctx, w: number, h: number, time: number, power: number, horizon: string) {
  const shore = h * SHORE
  const water = c.createLinearGradient(0, shore, 0, h)
  water.addColorStop(0, horizon)
  water.addColorStop(0.35, '#1a1450')
  water.addColorStop(1, '#060418')
  c.fillStyle = water
  c.fillRect(0, shore, w, h - shore)
  c.fillStyle = GOLD
  c.globalAlpha = 0.25 + power * 0.75
  c.fillRect(0, shore - 1.5, w, 3)

  // Neon on the ripples
  const random = scatter(71)
  for (let i = 0; i < 46; i++) {
    const depth = random()
    const drift = Math.sin(time * 0.0012 + i) * 8
    c.globalAlpha = power * (0.2 + depth * 0.4)
    c.fillStyle = TUBES[i % 6]!
    c.fillRect(random() * w + drift, shore + 5 + depth * (h - shore - 8), 14 + depth * 34, 2)
  }

  const count = Math.max(7, Math.round(w / 80))
  c.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * w / count
    const y = shore + (h - shore) * 0.45
    const dance = 0.55 + 0.45 * Math.sin(time * 0.0022 + Math.abs(i - (count - 1) / 2) * 0.9)
    const height = h * 0.24 * power * dance
    if (height < 2) continue
    const lean = height * 0.3
    for (const [color, width, alpha] of [[TUBES[i % 6]!, 6, 0.4], ['#ffffff', 2, 0.85]] as const) {
      c.strokeStyle = color
      c.lineWidth = width
      c.globalAlpha = alpha
      c.beginPath()
      for (const side of [-1, 1]) {
        c.moveTo(x, y)
        c.quadraticCurveTo(x + side * lean * 0.45, y - height * 1.7, x + side * lean, y - height * 0.15)
      }
      c.moveTo(x, y)
      c.lineTo(x, y - height)
      c.stroke()
    }
  }
  c.globalAlpha = 1
}

/** Bulbs along the bottom, about 1.3 changes a second each. */
function drawFootlights(c: Ctx, w: number, h: number, time: number, power: number) {
  c.fillStyle = '#6a0418'
  c.fillRect(0, h - 13, w, 13)
  c.fillStyle = GOLD
  c.fillRect(0, h - 14, w, 1.5)
  const step = Math.floor(time / 260)
  const count = Math.floor(w / 20)
  for (let i = 0; i < count; i++) {
    const lit = (i + 3000 - step % 3000) % 3 === 0
    const x = (i + 0.5) * w / count
    c.globalAlpha = 0.15 + 0.85 * Math.min(1, power * 1.6)
    disc(c, x, h - 6, 4, lit ? '#fffbe0' : DARK_GOLD)
  }
  c.globalAlpha = 1
}

function createBackdrop(): Backdrop {
  let art: Record<'stars' | 'strip' | 'lights' | 'rock' | 'lava' | 'drapes', HTMLCanvasElement> | null = null
  const tick = createMoodClock(scene => moodFor(scene, VEGAS_SKIES))

  return {
    resize: (w, h, dpr) => {
      const paint = (p: (c: Ctx) => void) => picture(w, h, dpr, p)
      art = {
        stars: paint(c => paintStars(c, w, h)),
        strip: paint(c => paintStrip(c, w, h, false)),
        lights: paint(c => paintStrip(c, w, h, true)),
        rock: paint(c => paintVolcano(c, w, h, false)),
        lava: paint(c => paintVolcano(c, w, h, true)),
        drapes: paint(c => paintDrapes(c, w, h))
      }
    },
    draw: (ctx, w, h, scene) => {
      const { mood, time, flown } = tick(scene)
      if (!art) return
      const strip = (image: HTMLCanvasElement, speed: number) => {
        const x = (flown * speed) % w
        ctx.drawImage(image, -x, 0, w, h)
        ctx.drawImage(image, w - x, 0, w, h)
      }
      const over = scene.phase === 'CRASHED' || scene.phase === 'BUSTED'
      // A flight runs from 0.55 to 1; the volcano sleeps between rounds
      const heat = Math.max(0, (mood.power - 0.45) / 0.55)

      drawSky(ctx, w, h * SHORE, mood.sky)
      ctx.drawImage(art.stars, 0, 0, w, h)
      if (scene.won) drawFireworks(ctx, w, h, time, scene.reducedMotion ? 0.8 : mood.power)
      ctx.drawImage(art.rock, 0, 0, w, h)
      ctx.globalAlpha = heat
      ctx.drawImage(art.lava, 0, 0, w, h)
      ctx.globalAlpha = 1
      if (!over) drawEruption(ctx, w, h, time, heat)

      strip(art.strip, 45)
      // Neon is either on or failing, so it reaches full well before a flight does
      ctx.globalAlpha = Math.min(1, mood.power * 1.9)
      strip(art.lights, 45)
      ctx.globalAlpha = 1
      drawSign(ctx, w, h, time, mood.power, scene.approach)
      drawFountains(ctx, w, h, time, mood.power, `rgb(${mood.sky[3]!.map(Math.round).join()})`)
      // Behind the flight, so they can never hide a crate or a slot trigger
      ctx.drawImage(art.drapes, 0, 0, w, h)
      drawFootlights(ctx, w, h, time, mood.power)
    }
  }
}

// ── Jet, chips, lettering ───────────────────────────────────────────────────

/** A private jet, gold-plated. The cheat line carries the multiplier's color. */
function drawFlyer(
  ctx: Ctx, x: number, y: number, angle: number, color: string, scale: number, reducedMotion: boolean, time: number
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale * 0.95, scale * 0.95)

  const flick = reducedMotion ? 0 : Math.sin(time * 0.02) * 3
  for (const [length, half, fill] of [[20, 5, '#ff3b1a'], [14, 3.6, '#ff9a2e'], [8, 2.2, IVORY]] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(-17, -half)
    ctx.quadraticCurveTo(-17 - length * 0.6, -half, -17 - length - flick, 0)
    ctx.quadraticCurveTo(-17 - length * 0.6, half, -17, half)
    ctx.fill()
  }
  const part = (fill: string | CanvasGradient, path: () => void) => outlined(ctx, fill, NIGHT, 2.4, path)
  const gold = plated(ctx, -7, 7)
  part(RUBY, () => {
    ctx.moveTo(-18, -4)
    ctx.lineTo(-22, -17)
    ctx.lineTo(-14, -17)
    ctx.lineTo(-5, -5)
    ctx.closePath()
  })
  part(gold, () => {
    ctx.moveTo(-19, -4)
    ctx.quadraticCurveTo(-4, -8, 9, -7)
    ctx.quadraticCurveTo(21, -5, 25, 1)
    ctx.quadraticCurveTo(18, 6, 4, 6.5)
    ctx.lineTo(-17, 4.5)
    ctx.closePath()
  })
  ctx.fillStyle = color
  ctx.fillRect(-16, -0.5, 30, 3)
  part('#2a1a5a', () => {
    ctx.moveTo(10, -6)
    ctx.quadraticCurveTo(17, -5, 20, -1.5)
    ctx.lineTo(11, -1.5)
    ctx.closePath()
  })
  for (const wx of [-9, -4, 1, 6]) disc(ctx, wx, -3.6, 1.4, NIGHT)
  part(gold, () => {
    ctx.moveTo(4, 3)
    ctx.lineTo(-12, 14)
    ctx.lineTo(-17, 14)
    ctx.lineTo(-7, 3)
    ctx.closePath()
  })
  ctx.restore()
}

/** Everything that flies off is a poker chip, tumbling. */
function drawChips(ctx: Ctx, particles: Particle[]) {
  for (const p of particles) {
    const size = Math.max(1.5, p.size * (1 - p.life / p.maxLife))
    if (size < 3) {
      disc(ctx, p.x, p.y, size, p.color)
      continue
    }
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.vx)
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.life * 0.005 + p.vy)))
    chip(ctx, 0, 0, size, p.color)
    ctx.restore()
  }
}

/** Chips from the ceiling, for a round that made money. */
function drawChipRain(ctx: Ctx, w: number, h: number, elapsed: number) {
  const random = scatter(89)
  for (let i = 0; i < 38; i++) {
    const x = random() * w
    const y = elapsed * (0.2 + random() * 0.2) - random() * h * 1.4 - 20
    const spin = elapsed * 0.004 * (0.5 + random()) + random() * TAU
    if (y < -20 || y > h + 20) continue
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(spin * 0.3)
    ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(spin)))
    chip(ctx, 0, 0, 10, i % 3 ? TUBES[i % 6]! : GOLD)
    ctx.restore()
  }
}

/** How long the letters take to melt, in ms */
const MELT_MS = 1600
const WIN_FACE = ['#ffffff', PALE_GOLD, PALE_GOLD, GOLD, GOLD, '#ffb01f', '#ff9a2e'] as const
const LOSS_FACE = ['#ffe07a', '#ffc23f', '#ffa02e', '#ff7a1a', '#ff5a10', '#f03a10', '#d82010'] as const

type Letters = ReturnType<typeof drawLettering>

/** Molten runs from the foot of every stroke of every letter. */
function drawRuns(ctx: Ctx, { left, top, px, cells }: Letters, melt: number) {
  const feet = new Map<number, number>()
  for (const cell of cells) feet.set(cell.x, Math.max(feet.get(cell.x) ?? 0, cell.y))
  const width = Math.max(2, px * 0.7)
  for (const [grow, fill] of [[Math.max(1, px * 0.25), NIGHT], [0, '#ff5a10']] as const) {
    ctx.fillStyle = fill
    for (const [column, row] of feet) {
      if ((column * 7) % 3 === 0) continue
      const length = px * melt * (1 + (column * 5) % 7 * 0.75)
      ctx.beginPath()
      ctx.roundRect(
        left + column * px + (px - width) / 2 - grow, top + (row + 0.5) * px,
        width + grow * 2, px * 0.5 + length + grow, width / 2 + grow
      )
      ctx.fill()
    }
  }
}

function createOverlay() {
  let endedAt: number | null = null
  return (ctx: Ctx, w: number, h: number, scene: SceneState) => {
    if (scene.phase !== 'CRASHED') endedAt = null
    else endedAt ??= scene.globalTime
    const elapsed = endedAt === null ? 0 : scene.globalTime - endedAt
    const text = verdict(scene)
    if (!text) return
    if (scene.won && !scene.reducedMotion) drawChipRain(ctx, w, h, elapsed)
    const placed = drawLettering(ctx, w, h, text, {
      ink: NIGHT,
      edge: scene.won ? RUBY : '#6a1408',
      face: row => (scene.won ? WIN_FACE : LOSS_FACE)[row]!,
      round: scene.won
    })
    // Reduced motion shows the end of the melt
    if (!scene.won) drawRuns(ctx, placed, scene.reducedMotion ? 1 : 1 - (1 - Math.min(elapsed / MELT_MS, 1)) ** 2)
  }
}

export const VEGAS_MELTDOWN: VisualTheme = {
  id: 'vegas-meltdown',
  name: 'Vegas Meltdown',
  createBackdrop,
  curveColor: (m) => {
    if (m >= 10) return '#ff4a5c'
    if (m >= 5) return '#ff9a2e'
    if (m >= 3) return '#ffe45c'
    if (m >= 2) return '#b6ff3f'
    return '#3fffc0'
  },
  curve: [
    // Red enamel with a row of bulbs down each side, like a marquee
    { width: 31, alpha: 1, blur: 0, color: NIGHT },
    { width: 27, alpha: 1, blur: 0, color: RUBY },
    { width: 27, alpha: 1, blur: 0, color: GOLD, dash: [5, 8] },
    { width: 16, alpha: 1, blur: 0, color: NIGHT },
    { width: 9, alpha: 1, blur: 0 },
    { width: 2.5, alpha: 1, blur: 0, color: '#ffffff' }
  ],
  curveAfter: { won: '255,210,63', lost: '255,90,54' },
  drawFlyer,
  pieces: VEGAS_PIECES,
  drawParticles: drawChips,
  burst: { colors: [RUBY, GOLD, '#1a4fd0', '#0f8a4a', '#2a1a2a', '#ff7a1a'], count: 110, size: 11 },
  celebration: { colors: TUBES, count: 100, size: 8 },
  drawOverlay: createOverlay(),
  guides: {
    line: [0.2, 0.05],
    label: [1, 0],
    plate: 'rgba(18,3,8,0.85)',
    target: '#ffffff',
    targetWidth: 2,
    hint: '#ffffff',
    textEdge: NIGHT,
    hudTop: 34
  },
  vars: {
    // Casino carpet: loud on purpose
    '--look-page': [
      'radial-gradient(circle, #ffd23f99 3px, transparent 3.5px) 0 0 / 60px 60px',
      'radial-gradient(circle, transparent 13px, #ffd23f2a 13.5px 15px, transparent 15.5px) 0 0 / 60px 60px',
      'radial-gradient(circle, #2de2ff66 2.5px, transparent 3px) 30px 30px / 60px 60px',
      'radial-gradient(circle, transparent 20px, #ff3ea51c 20.5px 23px, transparent 23.5px) 30px 30px / 60px 60px',
      'linear-gradient(#5a0618, #2a020c 60%, #4a0414)'
    ].join(', '),
    '--look-frame': `0 0 0 2px ${GOLD}, 0 0 0 4px ${RUBY}, 0 0 0 7px ${GOLD}, 0 0 46px 10px #ff9a2eaa`,
    '--look-gap': '12px',
    '--look-panel': '#24040cf2',
    '--look-number': `-1px -1px 0 ${NIGHT}, 1px 1px 0 ${NIGHT}, 3px 3px 0 ${NIGHT}, 5px 5px 0 #9a1228, 0 0 26px ${NIGHT}`
  }
}
