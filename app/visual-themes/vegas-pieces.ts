import type { SidePieces } from '~/utils/canvas-draw'
import { TAU, disc, outlined, starPath } from './scene-kit'
import type { Ctx } from './scene-kit'

export const NIGHT = '#120308'
export const GOLD = '#ffd23f'
export const PALE_GOLD = '#fff3b0'
export const DARK_GOLD = '#b8720a'
export const RUBY = '#d01030'
export const IVORY = '#fff8e0'
/** Neon tubes and poker chips */
export const TUBES = ['#ff3ea5', '#ffd23f', '#2de2ff', '#ff5a36', '#6dff6a', '#c77dff'] as const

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
  metal.addColorStop(0, PALE_GOLD)
  metal.addColorStop(0.45, GOLD)
  metal.addColorStop(0.6, DARK_GOLD)
  metal.addColorStop(1, '#ffe07a')
  return metal
}

/** A poker chip, seen from above */
export function chip(ctx: Ctx, x: number, y: number, r: number, color: string, turn = 0) {
  disc(ctx, x, y, r * 1.14, NIGHT)
  disc(ctx, x, y, r, color)
  ctx.strokeStyle = IVORY
  ctx.lineWidth = r * 0.3
  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    ctx.arc(x, y, r * 0.85, turn + i * TAU / 6, turn + i * TAU / 6 + 0.45)
    ctx.stroke()
  }
  disc(ctx, x, y, r * 0.62, IVORY)
  disc(ctx, x, y, r * 0.52, color)
}

function path(ctx: Ctx, x: number, y: number, r: number, points: readonly (readonly [number, number])[]) {
  for (const [dx, dy] of points) ctx.lineTo(x + dx * r, y + dy * r)
  ctx.closePath()
}

function brilliant(ctx: Ctx, x: number, y: number, r: number) {
  outlined(ctx, '#7adfff', NIGHT, 3, () => path(ctx, x, y, r, [[-0.6, -0.75], [0.6, -0.75], [1, -0.2], [0, 0.95], [-1, -0.2]]))
  for (const [fill, points] of [
    ['#ffffff', [[-0.6, -0.75], [0, -0.75], [-0.35, -0.2], [-1, -0.2]]],
    ['#c4f3ff', [[-0.35, -0.2], [0.35, -0.2], [0, 0.95]]],
    ['#2a9fe0', [[0.35, -0.2], [1, -0.2], [0, 0.95]]]
  ] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    path(ctx, x, y, r, points)
    ctx.fill()
  }
}

function goldStar(ctx: Ctx, x: number, y: number, r: number) {
  outlined(ctx, plated(ctx, y - r, y + r), NIGHT, 3, () => starPath(ctx, x, y, r, 0.48))
  disc(ctx, x, y, r * 0.22, IVORY)
}

/** High-roller stock: cards, chips and gold plate. */
export const VEGAS_PIECES: SidePieces = {
  /** A card, face down */
  crate: (ctx, x, y, r) => {
    const w = r * 0.84
    outlined(ctx, IVORY, NIGHT, 5, () => ctx.roundRect(x - w, y - r * 1.1, w * 2, r * 2.2, r * 0.22))
    ctx.fillStyle = RUBY
    ctx.fillRect(x - w + 2.5, y - r * 1.1 + 2.5, w * 2 - 5, r * 2.2 - 5)
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 1.2
    ctx.strokeRect(x - w + 4.5, y - r * 1.1 + 4.5, w * 2 - 9, r * 2.2 - 9)
    letters(ctx, '?', x, y + 1, r * 1.35, PALE_GOLD)
  },
  item: (ctx, type, x, y, r) => {
    if (type === 'coin') {
      chip(ctx, x, y, r, '#0f8a4a')
      letters(ctx, '$', x, y + 1, r * 1.05, IVORY)
    } else if (type === 'star') {
      goldStar(ctx, x, y, r * 1.2)
    } else if (type === 'diamond') {
      brilliant(ctx, x, y, r * 1.1)
    } else if (type === 'mine') {
      // Lit, with the fuse nearly gone
      ctx.strokeStyle = PALE_GOLD
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + r * 0.45, y - r * 0.6)
      ctx.quadraticCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.05, y - r)
      ctx.stroke()
      disc(ctx, x, y + r * 0.1, r * 1.08, '#ff3030')
      disc(ctx, x, y + r * 0.1, r * 0.9, '#1c1016')
      disc(ctx, x + r * 1.08, y - r, r * 0.3, '#ff7a1a')
      disc(ctx, x + r * 1.08, y - r, r * 0.15, IVORY)
      ctx.strokeStyle = '#ff3030'
      ctx.lineWidth = r * 0.24
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const side of [-1, 1]) {
        ctx.moveTo(x - r * 0.35, y + r * 0.1 - side * r * 0.35)
        ctx.lineTo(x + r * 0.35, y + r * 0.1 + side * r * 0.35)
      }
      ctx.stroke()
    } else {
      // Thrown out by the volcano
      outlined(ctx, '#3a2220', NIGHT, 3, () => {
        for (let i = 0; i < 9; i++) {
          const reach = r * (0.98 + 0.2 * Math.sin(i * 3.7))
          ctx.lineTo(x + Math.cos(i * TAU / 9) * reach, y + Math.sin(i * TAU / 9) * reach)
        }
        ctx.closePath()
      })
      ctx.strokeStyle = '#ff6a1a'
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const line of [[[-0.7, -0.2], [-0.15, 0.05], [0.1, -0.5]], [[-0.15, 0.05], [0.2, 0.35], [0.7, 0.2]], [[0.2, 0.35], [0, 0.8]]] as const) {
        line.forEach(([dx, dy], i) => i ? ctx.lineTo(x + dx * r, y + dy * r) : ctx.moveTo(x + dx * r, y + dy * r))
      }
      ctx.stroke()
    }
  },
  /** A gold slot token */
  token: (ctx, x, y, r) => {
    disc(ctx, x, y, r + 4.5, RUBY)
    disc(ctx, x, y, r + 2, NIGHT)
    ctx.fillStyle = plated(ctx, y - r, y + r)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
    ctx.fillStyle = NIGHT
    ctx.fillRect(x - r * 0.8, y - r * 0.4, r * 1.6, r * 0.8)
    for (const i of [-1, 0, 1]) {
      ctx.fillStyle = IVORY
      ctx.fillRect(x + i * r * 0.5 - r * 0.2, y - r * 0.3, r * 0.4, r * 0.6)
      letters(ctx, '7', x + i * r * 0.5, y + 0.5, r * 0.6, RUBY)
    }
  },
  symbol: (ctx, symbol, x, y, size) => {
    const r = size / 2
    if (symbol === '7') {
      outlined(ctx, GOLD, NIGHT, 6, () => path(ctx, x, y, r, [[-0.75, -0.95], [0.8, -0.95], [0.8, -0.5], [0.1, 0.95], [-0.45, 0.95], [0.15, -0.4], [-0.75, -0.4]]))
      outlined(ctx, RUBY, GOLD, 2, () => path(ctx, x, y, r, [[-0.65, -0.85], [0.7, -0.85], [0.7, -0.5], [0.04, 0.85], [-0.3, 0.85], [0.32, -0.5], [-0.65, -0.5]]))
    } else if (symbol === 'cherry') {
      ctx.strokeStyle = '#167a36'
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - r * 0.45, y + r * 0.2)
      ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.5, x + r * 0.2, y - r * 0.9)
      ctx.quadraticCurveTo(x + r * 0.45, y - r * 0.3, x + r * 0.5, y + r * 0.2)
      ctx.stroke()
      ctx.fillStyle = '#2aa84a'
      ctx.beginPath()
      ctx.ellipse(x + r * 0.55, y - r * 0.8, r * 0.38, r * 0.17, 0.25, 0, TAU)
      ctx.fill()
      for (const side of [-1, 1]) {
        disc(ctx, x + side * r * 0.48, y + r * 0.45, r * 0.46, NIGHT)
        disc(ctx, x + side * r * 0.48, y + r * 0.45, r * 0.38, RUBY)
        disc(ctx, x + side * r * 0.48 - r * 0.12, y + r * 0.32, r * 0.1, IVORY)
      }
    } else if (symbol === 'diamond') {
      brilliant(ctx, x, y, r)
    } else if (symbol === 'star') {
      goldStar(ctx, x, y, r * 1.1)
    } else {
      outlined(ctx, plated(ctx, y - r * 0.6, y + r * 0.6), NIGHT, 3, () => ctx.roundRect(x - r * 1.35, y - r * 0.62, r * 2.7, r * 1.24, 3))
      ctx.fillStyle = NIGHT
      ctx.fillRect(x - r * 1.2, y - r * 0.44, r * 2.4, r * 0.88)
      letters(ctx, 'BAR', x, y + 1, size * 0.42, GOLD)
    }
  },
  /** Red enamel in a gold frame, with bulbs all the way around */
  cabinet: (ctx, x, y, w, h, time) => {
    outlined(ctx, plated(ctx, y - 4, y + h + 4), NIGHT, 4, () => ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 12))
    const enamel = ctx.createLinearGradient(0, y, 0, y + h)
    enamel.addColorStop(0, '#e0183a')
    enamel.addColorStop(1, '#6a0418')
    ctx.fillStyle = enamel
    ctx.beginPath()
    ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 8)
    ctx.fill()
    const step = Math.floor(time / 260)
    const across = 13
    for (let i = 0; i < across * 2; i++) {
      const lower = i >= across
      const lit = (i + 3000 - step % 3000) % 3 === 0
      const bx = x + 9 + (lower ? across * 2 - 1 - i : i) * (w - 18) / (across - 1)
      disc(ctx, bx, lower ? y + h - 7 : y + 7, 3, lit ? '#ffffff' : '#ffb01f')
    }
  },
  reel: { window: IVORY, haze: 'rgba(255,248,224,0.35)', label: GOLD, pair: '#12b45a', triple: GOLD }
}
