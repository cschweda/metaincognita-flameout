import { TAU, disc, letters, outlined, picture, plated, scatter, starPath } from '~/visual-themes/scene-kit'
import type { Ctx } from '~/visual-themes/scene-kit'
import { FOUNTAINS } from '~/utils/flameout-pigeon'
import type { Weather } from '~/utils/flameout-pigeon'
import { GEAR, drawPigeon, drawPlacard } from './bird'
import { flightPose } from './flight'
import type { Pose } from './flight'

export interface PigeonScene {
  /** ms, on the same clock as `hop.at` */
  now: number
  reducedMotion: boolean
  /** Fountains behind the pigeon, as shown: a hop still in the air does not count yet */
  cleared: number
  hop: { at: number, from: number, soaked: boolean } | null
  /** On its perch with the money, or with the bread */
  landed: boolean
  /** The landing made a profit */
  won: boolean
  flights: number
  weather: Weather
  gurgling: boolean
  /** What landing on each perch pays, perch 1 first */
  pays: string[]
}

const INK = '#2a1050'
const RAINBOW = ['#ff3f8f', '#ff9a1c', '#ffe83f', '#3fe88a', '#35c8ff', '#b06bff'] as const
const NEON = ['#ff3fc8', '#35f0ff', '#ffe83f', '#5aff8a', '#ff8a3f', '#c08aff'] as const
const SIGNS = ['OOPS', 'I\'M OK!', 'AGAIN!', 'MEANT THAT', 'WHO DID THAT?', 'NICE WATER', 'SO CLOSE', 'COO.'] as const
const WATER = 0.78
const PERCH = 0.5

// ── Painted once per size ───────────────────────────────────────────────────

function palm(c: Ctx, x: number, base: number, s: number) {
  c.strokeStyle = '#7a2a6a'
  c.lineWidth = s * 0.09
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x, base)
  c.quadraticCurveTo(x + s * 0.12, base - s * 0.5, x, base - s)
  c.stroke()
  for (const [i, color] of ['#0fae7a', '#19e08a'].entries()) {
    c.strokeStyle = color
    c.lineWidth = s * (0.1 - i * 0.05)
    c.beginPath()
    for (const [dx, dy] of [[-0.55, 0.12], [-0.45, -0.22], [0, -0.38], [0.45, -0.22], [0.55, 0.12]] as const) {
      c.moveTo(x, base - s)
      c.quadraticCurveTo(x + dx * s * 0.6, base - s * 1.2 + dy * s * 0.4, x + dx * s, base - s + dy * s)
    }
    c.stroke()
  }
}

/** The Strip, or a strip: hotels with more bulbs than sense. Joins up with itself. */
function paintStrip(c: Ctx, w: number, h: number) {
  const names = ['CRUMBS', 'COO', 'SLOTS', 'BUFFET', 'BREAD', 'PIGEON PALACE'] as const
  const count = Math.max(4, Math.round(w / (h * 0.36)))
  const gap = w / count
  const random = scatter(23)
  for (let i = 0; i < count; i++) {
    const neon = NEON[i % 6]!
    const [bw, bh] = [gap * (0.62 + random() * 0.16), h * (0.26 + random() * 0.2)]
    const x = i * gap + (gap - bw) / 2
    const top = h * WATER - bh
    const wall = c.createLinearGradient(0, top, 0, h * WATER)
    wall.addColorStop(0, ['#7a1fd0', '#d01f8f', '#1f6ad0', '#d0561f'][i % 4]!)
    wall.addColorStop(1, '#3a0f7a')
    outlined(c, wall, INK, 4, () => {
      if (i % 3 === 0) {
        c.moveTo(x, h * WATER)
        c.lineTo(x, top)
        c.quadraticCurveTo(x + bw / 2, top - bh * 0.4, x + bw, top)
        c.lineTo(x + bw, h * WATER)
      } else {
        c.rect(x, top, bw, bh)
      }
      c.closePath()
    })
    c.strokeStyle = neon
    c.lineWidth = 2.5
    c.strokeRect(x + 5, top + 5, bw - 10, bh)
    const cell = Math.max(9, h * 0.034)
    for (let wx = x + 12; wx < x + bw - 12; wx += cell) {
      for (let wy = top + h * 0.09; wy < h * WATER - 6; wy += cell) {
        c.fillStyle = random() < 0.72 ? ['#fff3a0', '#ffd23f', '#8af4ff'][Math.floor(random() * 3)]! : '#2a0a5a'
        c.fillRect(wx, wy, cell * 0.5, cell * 0.55)
      }
    }
    const name = names[i % names.length]!
    const size = Math.min(h * 0.055, bw * 1.25 / name.length)
    outlined(c, '#1c0440', neon, 4, () => c.roundRect(x + bw / 2 - size * name.length * 0.4, top + h * 0.015, size * name.length * 0.8, size * 1.4, 4))
    letters(c, name, x + bw / 2, top + h * 0.015 + size * 0.75, size, neon)
    const tall = h * (0.17 + random() * 0.06)
    palm(c, i * gap, h * WATER, tall)
    // The first one again at the far end, where the strip joins up
    if (i === 0) palm(c, w, h * WATER, tall)
  }
}

// ── Water ───────────────────────────────────────────────────────────────────

/** One jet: a column, a crown of spray, and curtains of water falling back round it. */
function jet(c: Ctx, x: number, base: number, height: number, width: number, color: string, time: number, seed: number) {
  if (height < 2) return
  const top = base - height
  const glow = c.createRadialGradient(x, top + height * 0.3, 2, x, top + height * 0.3, height * 0.75)
  glow.addColorStop(0, `${color}88`)
  glow.addColorStop(1, `${color}00`)
  c.fillStyle = glow
  c.fillRect(x - height * 0.75, top - height * 0.45, height * 1.5, height * 1.45)

  // Curtains, outside in: they fade out on the way down
  const fall = c.createLinearGradient(0, top, 0, top + height * 0.85)
  fall.addColorStop(0, '#ffffff')
  fall.addColorStop(0.35, color)
  fall.addColorStop(1, `${color}00`)
  c.strokeStyle = fall
  c.lineCap = 'round'
  for (const reach of [1, 0.68, 0.36]) {
    const out = (height * 0.2 + width * 0.9) * reach * (1 + 0.06 * Math.sin(time / 140 + seed + reach * 5))
    c.lineWidth = width * (0.2 + 0.16 * reach)
    c.beginPath()
    for (const side of [-1, 1]) {
      c.moveTo(x, top + height * 0.05)
      c.bezierCurveTo(x + side * out * 0.35, top - height * 0.12 * reach, x + side * out * 0.95, top - height * 0.02, x + side * out, top + height * (0.5 + 0.35 * (1 - reach)))
    }
    c.stroke()
  }
  for (const [share, fill] of [[1, color], [0.7, '#c8f8ff'], [0.4, '#ffffff']] as const) {
    const half = width * share / 2
    c.fillStyle = fill
    c.beginPath()
    c.moveTo(x - half * 1.25, base)
    c.quadraticCurveTo(x - half * 0.8, base - height * 0.4, x - half * 0.62, top)
    c.quadraticCurveTo(x, top - width * share * 0.8, x + half * 0.62, top)
    c.quadraticCurveTo(x + half * 0.8, base - height * 0.4, x + half * 1.25, base)
    c.fill()
  }

  const random = scatter(seed * 131 + 17)
  // The crown boils
  for (let i = 0; i < 7; i++) {
    const a = random() * TAU + time / 260
    disc(c, x + Math.cos(a) * width * 0.55, top + Math.sin(a * 1.3) * width * 0.35, width * (0.2 + random() * 0.18), '#ffffff')
  }
  const drops = Math.min(60, Math.round(height / 4))
  for (let i = 0; i < drops; i++) {
    const life = (time / (650 + random() * 550) + random()) % 1
    const spread = (random() - 0.5) * (height * 0.75 + width * 3)
    c.globalAlpha = 1 - life * 0.75
    disc(c, x + spread * life, top + height * (1.02 * life * life - 0.75 * life * (1 - life)), width * (0.07 + random() * 0.12), i % 3 ? '#ffffff' : color)
  }
  c.globalAlpha = 1
}

/** Arcs thrown out to both sides, one color after another. */
function fan(c: Ctx, x: number, base: number, height: number, spread: number, width: number, time: number, from: number) {
  c.lineCap = 'round'
  for (let i = 3; i > 0; i--) {
    const share = i / 3 * (1 + 0.05 * Math.sin(time / 200 + i))
    const color = RAINBOW[(from + i) % 6]!
    for (const [line, stroke] of [[width, color], [width * 0.35, '#ffffff']] as const) {
      c.strokeStyle = stroke
      c.lineWidth = line
      c.beginPath()
      for (const side of [-1, 1]) {
        c.moveTo(x, base)
        c.bezierCurveTo(x + side * spread * share * 0.25, base - height * share * 1.35, x + side * spread * share * 0.8, base - height * share * 1.3, x + side * spread * share, base)
      }
      c.stroke()
    }
    for (const side of [-1, 1]) disc(c, x + side * spread * share, base, width * (0.8 + 0.3 * Math.sin(time / 90 + i)), '#ffffff')
  }
}

/** The nozzle, with its number and a ring of bulbs. */
function nozzle(c: Ctx, x: number, y: number, s: number, number: number, next: boolean, time: number) {
  outlined(c, plated(c, y - s * 0.3, y + s * 0.5), INK, 3, () => c.ellipse(x, y + s * 0.1, s, s * 0.34, 0, 0, TAU))
  outlined(c, '#1c7ad0', INK, 2, () => c.ellipse(x, y, s * 0.62, s * 0.17, 0, 0, TAU))
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.1 + i * 0.8 / 6)
    const on = !next || (i + Math.floor(time / 300)) % 2 === 0
    disc(c, x + Math.cos(a) * s * 0.9, y + s * 0.12 + Math.sin(a) * s * 0.28, s * 0.075, on ? '#fff6b0' : '#c2185b')
  }
  outlined(c, next ? '#ff2f7a' : '#6a2ad0', INK, 3, () => c.arc(x, y + s * 0.62, s * 0.34, 0, TAU))
  letters(c, String(number), x, y + s * 0.65, s * 0.42, '#ffffff')
}

function splash(c: Ctx, x: number, y: number, s: number, t: number) {
  const random = scatter(71)
  for (let i = 0; i < 34; i++) {
    const [dx, up] = [(random() - 0.5) * s * 3.4, s * (0.8 + random() * 2.4)]
    c.globalAlpha = 1 - t
    disc(c, x + dx * t, y - up * 4 * t * (1 - t) * 0.8, s * (0.07 + random() * 0.11), i % 3 ? '#e8fdff' : RAINBOW[i % 6]!)
  }
  c.strokeStyle = '#ffffff'
  c.lineWidth = 3
  for (const ring of [1, 0.6]) {
    c.beginPath()
    c.ellipse(x, y, s * 2.2 * t * ring + 2, s * 0.45 * t * ring + 1, 0, 0, TAU)
    c.stroke()
  }
  c.globalAlpha = 1
}

// ── Scenery that moves ──────────────────────────────────────────────────────

/** Vegas could hang a mirror ball in the sky, so it has. */
function mirrorBall(c: Ctx, x: number, y: number, r: number, time: number) {
  const random = scatter(5)
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9 + time / 9000
    c.fillStyle = `${NEON[i % 6]!}2e`
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(a) * r * 40, y + Math.sin(a) * r * 40)
    c.lineTo(x + Math.cos(a + 0.2) * r * 40, y + Math.sin(a + 0.2) * r * 40)
    c.fill()
  }
  disc(c, x, y, r + 3, INK)
  c.save()
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.clip()
  const n = 8
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const shine = 0.5 + 0.5 * Math.sin(time / 700 + random() * TAU)
      c.fillStyle = shine > 0.85 ? '#ffffff' : ['#ffb8ea', '#b8d8ff', '#fff0a8', '#c8b0ff'][(i * 3 + j) % 4]!
      c.fillRect(x - r + i * 2 * r / n, y - r + j * 2 * r / n, 2 * r / n - 1.5, 2 * r / n - 1.5)
    }
  }
  c.restore()
}

function perch(c: Ctx, x: number, y: number, water: number, s: number, pays: string | null, state: 'behind' | 'here' | 'ahead') {
  outlined(c, plated(c, y, water), INK, 3, () => c.rect(x - s * 0.16, y, s * 0.32, water - y + s * 0.3))
  outlined(c, '#ff3f9f', INK, 3, () => c.roundRect(x - s * 0.95, y - s * 0.02, s * 1.9, s * 0.3, s * 0.15))
  for (const k of [-0.65, -0.22, 0.22, 0.65]) disc(c, x + k * s, y + s * 0.13, s * 0.07, '#fff6b0')
  if (!pays) return
  const size = s * 0.62
  const w = size * (pays.length * 0.62 + 0.7)
  outlined(c, state === 'here' ? '#ffe83f' : state === 'behind' ? '#7a5ac8' : '#2a0a6a', INK, 3, () => c.roundRect(x - w / 2, y + s * 0.62, w, size * 1.5, 5))
  letters(c, pays, x, y + s * 0.62 + size * 0.8, size, state === 'here' ? INK : '#ffffff')
}

/** What it is all for. */
function buffet(c: Ctx, x: number, y: number, s: number, time: number) {
  outlined(c, '#ff5a1a', INK, 4, () => c.roundRect(x + s * 1.1, y - s * 4.4, s * 5.4, s * 9, 8))
  outlined(c, '#1c0440', '#ffe83f', 5, () => c.roundRect(x + s * 1.5, y - s * 4, s * 4.6, s * 1.9, 8))
  letters(c, 'BREAD', x + s * 3.8, y - s * 3, s * 1.3, '#ffe83f')
  for (let i = 0; i < 12; i++) disc(c, x + s * (1.6 + i * 0.4), y - s * 1.8, s * 0.11, (i + Math.floor(time / 300)) % 2 ? '#ff3fc8' : '#fff6b0')
  // Open late, and all of it bread
  outlined(c, '#5a1206', INK, 3, () => c.rect(x + s * 1.5, y - s * 0.55, s * 4.6, s * 2.15))
  for (let i = 0; i < 6; i++) {
    outlined(c, i % 2 ? '#ffffff' : '#ff2f7a', INK, 2, () => {
      const left = x + s * (1.35 + i * 0.82)
      c.moveTo(left, y - s * 1.35)
      c.lineTo(left + s * 0.82, y - s * 1.35)
      c.lineTo(left + s * 0.82, y - s * 0.6)
      c.arc(left + s * 0.41, y - s * 0.6, s * 0.41, 0, Math.PI)
      c.closePath()
    })
  }
  outlined(c, plated(c, y + s * 1.55, y + s * 2.1), INK, 3, () => c.roundRect(x + s * 1.2, y + s * 1.55, s * 5.2, s * 0.5, 4))
  for (let i = 0; i < 3; i++) outlined(c, NEON[i + 1]!, INK, 3, () => starPath(c, x + s * (2.2 + i * 1.6), y + s * 3, s * 0.55))
  for (const [dx, dy] of [[1.75, 1.2], [3.1, 1.2], [4.45, 1.2], [2.4, 0.58], [3.8, 0.58]] as const) {
    outlined(c, '#e8962e', INK, 3, () => c.ellipse(x + s * (dx + 0.4), y + s * dy, s * 0.72, s * 0.38, 0, 0, TAU))
    c.strokeStyle = '#ffd98a'
    c.lineWidth = s * 0.09
    c.beginPath()
    for (const k of [-0.25, 0, 0.25]) {
      c.moveTo(x + s * (dx + 0.32 + k), y + s * (dy + 0.12))
      c.lineTo(x + s * (dx + 0.46 + k), y + s * (dy - 0.16))
    }
    c.stroke()
  }
}

function confetti(c: Ctx, w: number, h: number, time: number) {
  const random = scatter(29)
  for (let i = 0; i < 60; i++) {
    const y = ((time * (0.05 + random() * 0.07) + random() * h * 1.2) % (h * 1.2)) - 12
    const x = random() * w + Math.sin(time / 500 + i) * 12
    if (i % 3) {
      c.fillStyle = RAINBOW[i % 6]!
      c.fillRect(x, y, 7, 4 + 4 * Math.abs(Math.sin(time / 260 + i)))
    } else {
      outlined(c, '#ffe83f', INK, 1.5, () => starPath(c, x, y, 7))
    }
  }
}

function rain(c: Ctx, w: number, h: number, time: number, weather: Weather) {
  const count = weather === 'stormy' ? 110 : weather === 'breezy' ? 14 : 0
  const random = scatter(47)
  c.strokeStyle = weather === 'stormy' ? 'rgba(200,240,255,0.55)' : 'rgba(255,255,255,0.4)'
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = 0; i < count; i++) {
    if (weather === 'stormy') {
      const y = (time * 0.7 + random() * h * 3) % (h * 1.1)
      const x = (random() * w * 1.3 - y * 0.25)
      c.moveTo(x, y)
      c.lineTo(x - 4, y + 15)
    } else {
      const x = (time * 0.18 * (0.6 + random()) + random() * w * 2) % (w * 1.2) - w * 0.1
      const y = random() * h * 0.6
      c.moveTo(x, y)
      c.bezierCurveTo(x + 14, y - 5, x + 26, y + 5, x + 42, y)
    }
  }
  c.stroke()
}

// ── The whole picture ───────────────────────────────────────────────────────

export function createPigeonScene() {
  let strip: HTMLCanvasElement | null = null
  let stripWidth = 1
  let camera = 0
  let last = 0

  return {
    resize: (w: number, h: number, dpr: number) => {
      stripWidth = Math.max(w, h * 1.8)
      strip = picture(stripWidth, h, dpr, c => paintStrip(c, stripWidth, h))
    },

    draw: (c: Ctx, w: number, h: number, scene: PigeonScene) => {
      const time = scene.reducedMotion ? 0 : scene.now
      const gap = h * 0.74
      const r = h * 0.092
      const water = h * WATER
      const perchY = h * PERCH + r

      let pose: Pose
      if (!scene.hop) pose = { x: scene.cleared, y: 0, turn: 0, mood: 'serious', part: 'perched', t: 1 }
      else pose = flightPose(scene.reducedMotion ? Infinity : scene.now - scene.hop.at, scene.hop.from, scene.hop.soaked)
      if (scene.landed && pose.part === 'perched') pose.mood = 'happy'

      // The view follows the pigeon, a little behind it
      const lead = w < h * 1.6 ? 0.3 : 0.27
      const goal = Math.max(-0.35 * gap, pose.x * gap - w * lead)
      camera = scene.reducedMotion ? goal : camera + (goal - camera) * (1 - Math.exp(-Math.max(0, scene.now - last) / 170))
      last = scene.now
      const at = (perches: number) => perches * gap - camera

      const sky = c.createLinearGradient(0, 0, 0, water)
      const colors = scene.weather === 'stormy' ? ['#2a1a8a', '#6a2ac0', '#c03fc0', '#ff7aa8'] : ['#3a1fc8', '#a82af0', '#ff4fb0', '#ffc04a']
      colors.forEach((color, i) => sky.addColorStop(i / 3, color))
      c.fillStyle = sky
      c.fillRect(0, 0, w, water)
      const random = scatter(3)
      for (let i = 0; i < 60; i++) {
        c.globalAlpha = 0.5 + 0.5 * Math.sin(time / 600 + i)
        disc(c, random() * w, random() * h * 0.4, 0.7 + random() * 1.3, '#ffffff')
      }
      c.globalAlpha = 1
      mirrorBall(c, w * 0.8, h * 0.17, h * 0.1, time)

      if (strip) {
        const x = ((camera * 0.22) % stripWidth + stripWidth) % stripWidth
        for (let left = -x; left < w; left += stripWidth) c.drawImage(strip, left, 0, stripWidth, h)
      }

      // The lake, holding every color there is
      const lake = c.createLinearGradient(0, water, 0, h)
      lake.addColorStop(0, '#1fe0e8')
      lake.addColorStop(0.5, '#1a8af0')
      lake.addColorStop(1, '#5a1fd0')
      c.fillStyle = lake
      c.fillRect(0, water, w, h - water)
      for (let i = 0; i < 38; i++) {
        const y = water + random() * (h - water)
        const x = (((random() * w * 1.4 + Math.sin(time / 900 + i) * 14 - camera * 0.8) % (w * 1.2)) + w * 1.2) % (w * 1.2) - w * 0.1
        c.globalAlpha = 0.55
        c.fillStyle = i % 2 ? '#ffffff' : RAINBOW[i % 6]!
        c.fillRect(x, y, 16 + random() * 34, 2.5)
      }
      c.globalAlpha = 1

      // The chorus line at the back: always dancing, never in the way
      const chorus = h * 0.2
      const first = Math.floor(camera * 0.6 / chorus) - 1
      for (let i = first; i * chorus - camera * 0.6 < w + chorus; i++) {
        const beat = 0.5 + 0.5 * Math.sin(time / 650 + i * 0.8)
        c.globalAlpha = 0.85
        jet(c, i * chorus - camera * 0.6, water + 3, h * (0.07 + 0.13 * beat), h * 0.02, RAINBOW[((i % 6) + 6) % 6]!, time, Math.abs(i) + 40)
      }
      c.globalAlpha = 1

      // Perch 0 is where it starts; perch 10 has the bread
      if (at(FOUNTAINS) < w + gap) buffet(c, at(FOUNTAINS), perchY, r, time)
      for (let i = 0; i <= FOUNTAINS; i++) {
        const x = at(i)
        if (x < -gap || x > w + gap) continue
        const here = i === scene.cleared
        perch(c, x, perchY, water, r, i ? scene.pays[i - 1]! : null, here ? 'here' : i < scene.cleared ? 'behind' : 'ahead')
      }

      const soaking = scene.hop?.soaked && pose.part !== 'hopping' ? scene.hop.from : null
      const base = water + r * 0.55
      for (let i = 0; i < FOUNTAINS; i++) {
        const x = at(i + 0.5)
        if (x < -gap || x > w + gap) continue
        const color = RAINBOW[i % 6]!
        const next = i === scene.cleared && !scene.hop && !scene.landed
        if (i === soaking) {
          // Up under the tail while it hangs there, then all the way
          const reach = base - (perchY - r - h * 0.15)
          const height = pose.part === 'hanging' ? reach * (0.12 + 0.72 * pose.t ** 3) : pose.part === 'tumbling' ? reach * 1.25 : reach * (scene.reducedMotion ? 0.5 : 0.62 + 0.1 * Math.sin(time / 400))
          fan(c, x, base, height * 0.62, r * 3.1, r * 0.22, time, i)
          jet(c, x, base, height, r * 1.1, color, time, i + 1)
        } else if (i < scene.cleared) {
          // Behind the pigeon they put on a show
          const beat = 0.5 + 0.5 * Math.sin(time / 520 + i * 1.7)
          fan(c, x, base, h * (0.13 + 0.1 * (1 - beat)), r * 2.7, r * 0.17, time, i)
          jet(c, x, base, h * (0.26 + 0.2 * beat), r * 0.62, color, time, i + 1)
        } else if (next && scene.gurgling) {
          jet(c, x + (time ? Math.sin(time / 35) * 1.5 : 0), base, h * (0.06 + 0.035 * Math.sin(time / 110)), r * 0.75, color, time, i + 1)
        } else {
          for (let k = 0; k < 3; k++) {
            const rise = (time / 1100 + k / 3) % 1
            c.globalAlpha = 1 - rise
            disc(c, x + (k - 1) * r * 0.25, base - rise * r * 0.6, r * 0.09, '#ffffff')
          }
          c.globalAlpha = 1
        }
        nozzle(c, x, base, r, i + 1, next, time)
      }

      // The pigeon
      const x = at(pose.x)
      const flying = pose.part !== 'perched' && pose.part !== 'floating'
      const bob = pose.part === 'perched' ? Math.abs(Math.sin(time / 420)) * -r * 0.07 : pose.part === 'floating' ? Math.sin(time / 380) * r * 0.1 : 0
      const y = perchY - r + pose.y * h + bob
      const look = {
        mood: pose.mood,
        gear: GEAR[Math.max(0, scene.flights - 1) % GEAR.length]!,
        wing: !flying ? null : pose.part === 'hanging' ? Math.sin(scene.now / 32) * 0.8 : Math.sin(scene.now / 48),
        time
      }
      if (pose.part === 'under') {
        splash(c, x, water + r * 0.3, r, pose.t)
      } else {
        if (pose.part === 'floating') {
          const sign = SIGNS[Math.max(0, scene.flights - 1) % SIGNS.length]!
          drawPlacard(c, x + r * 0.2, y - r * 3.1, r * 0.72, sign)
          c.save()
          c.beginPath()
          c.rect(0, 0, w, water + r * 0.32)
          c.clip()
        }
        drawPigeon(c, x, y, r, pose.turn, look)
        if (pose.part === 'floating') {
          c.restore()
          c.fillStyle = '#e8fdff'
          c.beginPath()
          c.ellipse(x, water + r * 0.34, r * 1.35, r * 0.16, 0, 0, TAU)
          c.fill()
        } else if (pose.part === 'hanging') {
          letters(c, '!', x + r * 2, y - r * 1.6, r * 1.7, INK)
          letters(c, '!', x + r * 1.94, y - r * 1.66, r * 1.6, '#ffe83f')
        }
      }

      rain(c, w, h, time, scene.weather)
      if (scene.landed && scene.won && !scene.reducedMotion) confetti(c, w, h, time)
    }
  }
}
