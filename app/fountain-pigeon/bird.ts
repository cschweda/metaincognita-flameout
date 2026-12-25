import { TAU, disc, letters, outlined, trace } from '~/visual-themes/scene-kit'
import type { Ctx } from '~/visual-themes/scene-kit'

export type Mood = 'serious' | 'worried' | 'dizzy' | 'soggy' | 'happy'
/** What the pigeon thinks will help this time. It never does. */
export const GEAR = ['goggles', 'propeller hat', 'rain hat', 'snorkel', 'rubber duck', 'umbrella'] as const
export type Gear = typeof GEAR[number]

const INK = '#2a1050'
const LEG = '#ff6f91'

interface Look {
  mood: Mood
  gear: Gear
  /** -1, wings down, to 1, wings up; null when folded */
  wing: number | null
  time: number
}

function wing(c: Ctx, x: number, y: number, beat: number | null) {
  c.save()
  c.translate(x, y)
  if (beat !== null) c.rotate(beat * 1.25 + 0.15)
  outlined(c, '#93a0ff', INK, 0.09, () => {
    if (beat === null) {
      c.moveTo(0.3, -0.25)
      c.quadraticCurveTo(-0.35, -0.55, -1.15, 0.2)
      c.quadraticCurveTo(-0.2, 0.7, 0.3, -0.25)
    } else {
      c.moveTo(0.28, -0.1)
      c.quadraticCurveTo(-0.1, -0.6, -1.5, -0.35)
      c.quadraticCurveTo(-1.25, -0.05, -1.3, 0.1)
      c.quadraticCurveTo(-1, 0.12, -0.95, 0.32)
      c.quadraticCurveTo(-0.2, 0.5, 0.28, -0.1)
    }
    c.closePath()
  })
  // The two dark bars every city pigeon has
  c.strokeStyle = '#4a3aa8'
  c.lineWidth = 0.13
  c.lineCap = 'round'
  c.beginPath()
  for (const bar of [-0.42, -0.72]) {
    c.moveTo(bar, -0.2)
    c.lineTo(bar - 0.08, 0.2)
  }
  c.stroke()
  c.restore()
}

/** Face-on enough for two eyes: it has to look at us when it finds out. */
function face(c: Ctx, { mood, time }: Look) {
  const eyes = [0.42, 0.95] as const
  const worried = mood === 'worried'
  const y = -0.98
  const r = worried ? 0.31 : 0.27

  if (mood === 'happy' || mood === 'serious') {
    c.globalAlpha = 0.55
    disc(c, 0.28, -0.68, 0.13, '#ff7ab8')
    disc(c, 1.12, -0.68, 0.13, '#ff7ab8')
    c.globalAlpha = 1
  }

  // Beak, with the white bump over it
  const open = worried ? 0.16 + Math.sin(time / 45) * 0.03 : mood === 'dizzy' ? 0.14 : 0
  if (open) outlined(c, '#c2185b', INK, 0.07, () => c.ellipse(0.74, -0.52, 0.17, open, 0, 0, TAU))
  outlined(c, '#ffb01f', INK, 0.08, () => {
    c.moveTo(0.52, -0.72)
    c.quadraticCurveTo(0.75, -0.86, 0.98, -0.7)
    c.quadraticCurveTo(0.95, -0.52, 0.8, -0.46 - open * 0.8)
    c.quadraticCurveTo(0.6, -0.54 - open * 0.8, 0.52, -0.72)
    c.closePath()
  })
  outlined(c, '#ffffff', INK, 0.05, () => c.ellipse(0.74, -0.77, 0.14, 0.07, 0, 0, TAU))

  c.lineCap = 'round'
  eyes.forEach((x, i) => {
    const side = i ? 1 : -1
    c.strokeStyle = INK
    c.lineWidth = 0.09
    if (mood === 'happy') {
      c.beginPath()
      c.arc(x, y + 0.08, 0.17, Math.PI * 1.1, Math.PI * 1.9)
      c.stroke()
      return
    }
    outlined(c, '#ffffff', INK, 0.09, () => c.arc(x, y, r, 0, TAU))
    if (mood === 'dizzy') {
      c.lineWidth = 0.055
      c.beginPath()
      for (let k = 0; k <= 30; k++) {
        const a = k * 0.42 + time / 90 * side
        c.lineTo(x + Math.cos(a) * r * 0.85 * k / 30, y + Math.sin(a) * r * 0.85 * k / 30)
      }
      c.stroke()
      return
    }
    if (worried) {
      disc(c, x, y, 0.075, INK)
      c.beginPath()
      c.moveTo(x - 0.17, y - 0.42 - (side > 0 ? 0.12 : 0))
      c.lineTo(x + 0.17, y - 0.42 - (side < 0 ? 0.12 : 0))
      c.stroke()
      return
    }
    disc(c, x + (mood === 'soggy' ? 0 : 0.07), y + 0.03, 0.15, '#ffa62e')
    disc(c, x + (mood === 'soggy' ? 0 : 0.08), y + 0.03, 0.105, INK)
    disc(c, x + 0.05, y - 0.02, 0.045, '#ffffff')
    // Lids: one flat and fed up, the other set on the job
    const [inner, outer] = mood === 'soggy' ? [0, 0] : [-0.05, -0.15]
    c.fillStyle = '#8f9bff'
    c.beginPath()
    c.arc(x, y, r, Math.PI, 0)
    c.lineTo(x + r, y - 0.04 + (side < 0 ? inner : outer))
    c.lineTo(x - r, y - 0.04 + (side < 0 ? outer : inner))
    c.fill()
    c.beginPath()
    c.moveTo(x - r - 0.03, y - 0.04 + (side < 0 ? outer : inner))
    c.lineTo(x + r + 0.03, y - 0.04 + (side < 0 ? inner : outer))
    c.stroke()
  })
  if (worried) {
    // Sweat
    for (const [x, delay] of [[-0.15, 0], [1.5, 0.5]] as const) {
      const fall = (time / 420 + delay) % 1
      c.globalAlpha = 1 - fall
      disc(c, x, -1.35 + fall * 0.6, 0.09, '#7ae8ff')
    }
    c.globalAlpha = 1
  }
}

function drawGear(c: Ctx, gear: Gear, time: number) {
  const part = (fill: string, path: () => void) => outlined(c, fill, INK, 0.08, path)
  if (gear === 'goggles') {
    // Pushed up on the forehead, so as not to hide the determination
    c.strokeStyle = '#7a3414'
    c.lineWidth = 0.13
    c.beginPath()
    c.arc(0.62, -0.9, 0.66, Math.PI * 1.08, Math.PI * 1.92)
    c.stroke()
    for (const x of [0.42, 0.86]) {
      part('#ffd23f', () => c.arc(x, -1.48, 0.2, 0, TAU))
      disc(c, x, -1.48, 0.125, '#5ae6ff')
      disc(c, x - 0.04, -1.53, 0.04, '#ffffff')
    }
  } else if (gear === 'propeller hat') {
    part('#ff2f7a', () => {
      c.arc(0.62, -1.38, 0.42, Math.PI, 0)
      c.closePath()
    })
    c.fillStyle = '#ffe45c'
    c.beginPath()
    c.moveTo(0.46, -1.38)
    c.quadraticCurveTo(0.5, -1.7, 0.62, -1.8)
    c.quadraticCurveTo(0.74, -1.7, 0.78, -1.38)
    c.fill()
    part('#38e0b4', () => c.ellipse(0.62, -1.92, 0.55 * Math.abs(Math.cos(time / 120)) + 0.06, 0.09, 0, 0, TAU))
    disc(c, 0.62, -1.92, 0.08, INK)
  } else if (gear === 'rain hat') {
    part('#ffd91f', () => c.ellipse(0.55, -1.36, 0.82, 0.17, -0.08, 0, TAU))
    part('#ffe95c', () => {
      c.arc(0.6, -1.42, 0.44, Math.PI, 0)
      c.closePath()
    })
  } else if (gear === 'snorkel') {
    c.lineCap = 'round'
    for (const [color, width] of [[INK, 0.25], ['#ff5a1a', 0.13]] as const) {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      c.moveTo(0.02, -0.55)
      c.quadraticCurveTo(-0.28, -0.7, -0.22, -1.2)
      c.lineTo(-0.2, -1.9)
      c.stroke()
    }
    c.strokeStyle = '#ff2f9a'
    c.lineWidth = 0.1
    c.beginPath()
    c.roundRect(0.08, -1.32, 1.2, 0.64, 0.25)
    c.stroke()
  } else if (gear === 'rubber duck') {
    part('#ffe01f', () => c.ellipse(-0.05, 0.42, 1.12, 0.34, -0.06, 0, TAU))
    c.fillStyle = '#fff6a8'
    c.beginPath()
    c.ellipse(-0.25, 0.33, 0.6, 0.09, -0.06, 0, TAU)
    c.fill()
    part('#ffe01f', () => c.arc(1.12, 0.12, 0.28, 0, TAU))
    part('#ff7a1c', () => c.ellipse(1.42, 0.16, 0.15, 0.08, 0, 0, TAU))
    disc(c, 1.18, 0.05, 0.05, INK)
  } else {
    c.strokeStyle = INK
    c.lineWidth = 0.09
    c.beginPath()
    c.moveTo(-0.35, 0)
    c.lineTo(-0.1, -2.3)
    c.stroke()
    const colors = ['#ff2f7a', '#ffe45c', '#38e0ff', '#ff2f7a', '#ffe45c']
    colors.forEach((color, i) => part(color, () => {
      const [a, b] = [Math.PI * (1 + i / 5), Math.PI * (1 + (i + 1) / 5)]
      c.moveTo(-0.1, -2.5)
      c.lineTo(-0.1 + Math.cos(a) * 1.3, -1.72 + Math.sin(a) * 0.85)
      c.lineTo(-0.1 + Math.cos(b) * 1.3, -1.72 + Math.sin(b) * 0.85)
      c.closePath()
    }))
  }
}

/** The pigeon, facing right. `r` is about half its height. */
export function drawPigeon(ctx: Ctx, x: number, y: number, r: number, turn: number, look: Look) {
  const c = ctx
  const { mood, gear, time } = look
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.scale(r, r)
  const flying = look.wing !== null

  // Legs: tucked in the air, braced on a perch
  if (mood !== 'soggy') {
    c.strokeStyle = LEG
    c.lineWidth = 0.12
    c.lineCap = 'round'
    c.beginPath()
    for (const foot of [-0.2, 0.22]) {
      if (flying) {
        c.moveTo(foot, 0.6)
        c.lineTo(foot - 0.35, 0.88)
      } else {
        c.moveTo(foot, 0.6)
        c.lineTo(foot, 1)
        c.moveTo(foot - 0.14, 1.02)
        c.lineTo(foot + 0.24, 1.02)
      }
    }
    c.stroke()
  }
  if (flying) wing(c, 0.15, -0.2, look.wing! * 0.9)

  outlined(c, '#7480f0', INK, 0.09, () => trace(c, 0, 0, 1, [[-0.7, -0.15], [-1.75, 0.02], [-1.68, 0.2], [-1.78, 0.34], [-1.6, 0.44], [-0.6, 0.45]]))
  const feathers = c.createLinearGradient(0, -0.8, 0, 0.8)
  feathers.addColorStop(0, '#a9b4ff')
  feathers.addColorStop(0.55, '#c9ccff')
  feathers.addColorStop(1, '#f3e6ff')
  outlined(c, feathers, INK, 0.09, () => c.ellipse(-0.05, 0, 0.98, 0.7, -0.12, 0, TAU))
  // The oil-slick collar
  const sheen = c.createLinearGradient(0.1, -0.7, 1.1, 0.1)
  sheen.addColorStop(0, '#19e0a0')
  sheen.addColorStop(0.5, '#2ab8ff')
  sheen.addColorStop(1, '#ff3fc8')
  outlined(c, sheen, INK, 0.09, () => c.ellipse(0.52, -0.35, 0.5, 0.52, 0.3, 0, TAU))
  outlined(c, '#8f9bff', INK, 0.09, () => c.arc(0.66, -0.92, 0.64, 0, TAU))

  if (mood === 'soggy') {
    // A wet forelock, still dripping
    c.strokeStyle = INK
    c.lineWidth = 0.1
    c.lineCap = 'round'
    c.beginPath()
    for (const lock of [0.45, 0.62, 0.8]) {
      c.moveTo(0.62, -1.55)
      c.quadraticCurveTo(lock, -1.6, lock + 0.05, -1.3)
    }
    c.stroke()
    for (const [dx, delay] of [[-0.05, 0], [1.35, 0.4], [0.5, 0.7]] as const) {
      const fall = (time / 900 + delay) % 1
      c.globalAlpha = 1 - fall * 0.6
      disc(c, dx, -0.9 + fall * 0.9, 0.08, '#5ae6ff')
    }
    c.globalAlpha = 1
  }
  face(c, look)
  wing(c, 0.05, flying ? -0.15 : 0.05, look.wing)
  drawGear(c, gear, time)
  c.restore()
}

/** Held up out of the water, in the great tradition. */
export function drawPlacard(c: Ctx, x: number, y: number, size: number, text: string) {
  const w = size * (text.length * 0.66 + 1.2)
  c.save()
  c.translate(x, y)
  c.rotate(-0.08)
  outlined(c, '#c8781e', INK, 3, () => c.rect(-size * 0.12, 0, size * 0.24, size * 2.2))
  outlined(c, '#fff6dc', INK, 4, () => c.roundRect(-w / 2, -size * 1.5, w, size * 1.8, 4))
  letters(c, text, 0, -size * 0.58, size, '#d3126a')
  c.restore()
}
