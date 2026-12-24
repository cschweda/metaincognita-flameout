import type { SidePieces } from '~/utils/canvas-draw'
import { TAU, disc, letters, outlined, plated, starPath, trace } from './scene-kit'
import type { Ctx } from './scene-kit'

export const INKWELL = '#16042e'
export const GOLD = '#ffd23f'
export const JADE = '#0fa868'
export const PALE_JADE = '#9dffb8'
export const RUBY = '#e0123c'
export const PEARL = '#fff6dc'
export const JEWELS = ['#ff2f55', '#2fe08a', '#38b6ff', '#c25bff', '#ff8a1c', '#ffe45c'] as const

/** A cut stone, lit from the left */
export function gem(ctx: Ctx, x: number, y: number, r: number, color: string) {
  outlined(ctx, color, INKWELL, Math.max(1.5, r * 0.25), () =>
    trace(ctx, x, y, r, [[-0.55, -0.85], [0.55, -0.85], [0.95, 0], [0.55, 0.85], [-0.55, 0.85], [-0.95, 0]]))
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.beginPath()
  trace(ctx, x, y, r, [[-0.55, -0.85], [0.1, -0.85], [-0.2, 0], [-0.95, 0]])
  ctx.fill()
  ctx.fillStyle = 'rgba(20,0,40,0.3)'
  ctx.beginPath()
  trace(ctx, x, y, r, [[0.4, 0], [0.95, 0], [0.55, 0.85], [-0.55, 0.85]])
  ctx.fill()
}

/** An old coin with a square hole */
export function coin(ctx: Ctx, x: number, y: number, r: number) {
  disc(ctx, x, y, r * 1.15, INKWELL)
  disc(ctx, x, y, r, '#c8780c')
  disc(ctx, x, y, r * 0.84, GOLD)
  ctx.strokeStyle = '#fff3b0'
  ctx.lineWidth = r * 0.12
  ctx.beginPath()
  ctx.arc(x, y, r * 0.68, Math.PI * 0.95, Math.PI * 1.5)
  ctx.stroke()
  ctx.fillStyle = '#7a3a04'
  ctx.fillRect(x - r * 0.26, y - r * 0.26, r * 0.52, r * 0.52)
}

/** Fire, pointing up from its base */
export function flame(ctx: Ctx, x: number, base: number, width: number, height: number, sway = 0) {
  for (const [scale, fill] of [[1, '#e0201a'], [0.72, '#ff8a1c'], [0.4, '#ffe45c']] as const) {
    const [w, h] = [width * scale / 2, height * scale]
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(x - w, base)
    ctx.quadraticCurveTo(x - w * 1.3, base - h * 0.5, x + sway * scale, base - h)
    ctx.quadraticCurveTo(x + w * 1.3, base - h * 0.45, x + w, base)
    ctx.quadraticCurveTo(x, base + w * 0.8, x - w, base)
    ctx.fill()
  }
}

/** Out of the dragon's own treasury, or its throat. */
export const DRAGON_PIECES: SidePieces = {
  /** A locked chest */
  crate: (ctx, x, y, r) => {
    outlined(ctx, '#7a3414', INKWELL, 5, () => ctx.roundRect(x - r * 1.1, y - r * 0.95, r * 2.2, r * 1.9, [r * 0.6, r * 0.6, 2, 2]))
    ctx.fillStyle = '#a8501e'
    ctx.fillRect(x - r, y - r * 0.55, r * 2, r * 0.3)
    ctx.fillStyle = GOLD
    ctx.fillRect(x - r * 1.1, y - r * 0.18, r * 2.2, r * 0.22)
    for (const side of [-1, 1]) ctx.fillRect(x + side * r * 0.82 - r * 0.12, y - r * 0.9, r * 0.24, r * 1.85)
    disc(ctx, x, y, r * 0.68, INKWELL)
    disc(ctx, x, y, r * 0.57, GOLD)
    letters(ctx, '?', x, y + 1, r * 1.05, '#7a1408')
  },
  item: (ctx, type, x, y, r) => {
    if (type === 'coin') {
      coin(ctx, x, y, r)
    } else if (type === 'star') {
      outlined(ctx, plated(ctx, y - r, y + r), INKWELL, 3, () => starPath(ctx, x, y, r * 1.2, 0.5))
      gem(ctx, x, y, r * 0.38, RUBY)
    } else if (type === 'diamond') {
      gem(ctx, x, y, r * 1.1, '#5ae6ff')
    } else if (type === 'mine') {
      // Black iron, still hot
      outlined(ctx, '#2a1a2a', '#ff3a1a', 3, () => {
        for (let i = 0; i < 16; i++) {
          const reach = r * (i % 2 ? 0.75 : 1.35)
          ctx.lineTo(x + Math.cos(i * TAU / 16) * reach, y + Math.sin(i * TAU / 16) * reach)
        }
        ctx.closePath()
      })
      ctx.strokeStyle = '#ff5a2a'
      ctx.lineWidth = r * 0.26
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const side of [-1, 1]) {
        ctx.moveTo(x - r * 0.33, y - side * r * 0.33)
        ctx.lineTo(x + r * 0.33, y + side * r * 0.33)
      }
      ctx.stroke()
    } else {
      // A falling rock with its fire still on it
      flame(ctx, x, y + r * 0.2, r * 2, r * 1.9, r * 0.3)
      outlined(ctx, '#5a4a5e', INKWELL, 3, () => {
        for (let i = 0; i < 9; i++) {
          const reach = r * (0.78 + 0.16 * Math.sin(i * 3.7))
          ctx.lineTo(x + Math.cos(i * TAU / 9) * reach, y + r * 0.3 + Math.sin(i * TAU / 9) * reach)
        }
        ctx.closePath()
      })
      disc(ctx, x - r * 0.2, y + r * 0.2, r * 0.18, '#362a3c')
      disc(ctx, x + r * 0.28, y + r * 0.5, r * 0.13, '#362a3c')
    }
  },
  token: (ctx, x, y, r) => {
    disc(ctx, x, y, r + 5, INKWELL)
    disc(ctx, x, y, r + 3.5, JADE)
    ctx.fillStyle = plated(ctx, y - r, y + r)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
    for (const i of [-1, 0, 1]) {
      ctx.fillStyle = INKWELL
      ctx.fillRect(x + i * r * 0.52 - r * 0.24, y - r * 0.38, r * 0.48, r * 0.76)
      disc(ctx, x + i * r * 0.52, y, r * 0.16, JEWELS[i + 1]!)
    }
  },
  symbol: (ctx, symbol, x, y, size) => {
    const r = size / 2
    if (symbol === '7') {
      const fire = ctx.createLinearGradient(0, y - r, 0, y + r)
      fire.addColorStop(0, '#fff3a0')
      fire.addColorStop(0.45, '#ff9a1c')
      fire.addColorStop(1, '#e0123c')
      outlined(ctx, fire, INKWELL, 4, () => trace(ctx, x, y, r, [[-0.8, -1], [0.85, -1], [0.85, -0.5], [0.12, 1], [-0.5, 1], [0.12, -0.4], [-0.8, -0.4]]))
    } else if (symbol === 'cherry') {
      ctx.strokeStyle = '#6be08a'
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - r * 0.45, y + r * 0.2)
      ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.5, x + r * 0.25, y - r * 0.95)
      ctx.quadraticCurveTo(x + r * 0.42, y - r * 0.3, x + r * 0.5, y + r * 0.2)
      ctx.stroke()
      for (const side of [-1, 1]) {
        disc(ctx, x + side * r * 0.48, y + r * 0.45, r * 0.44, '#ff2f55')
        disc(ctx, x + side * r * 0.48 - r * 0.13, y + r * 0.3, r * 0.12, '#ffc4d0')
      }
    } else if (symbol === 'diamond') {
      gem(ctx, x, y, r, '#2fe08a')
    } else if (symbol === 'star') {
      ctx.fillStyle = plated(ctx, y - r, y + r)
      ctx.beginPath()
      starPath(ctx, x, y, r * 1.1, 0.5)
      ctx.fill()
      gem(ctx, x, y, r * 0.34, RUBY)
    } else {
      // A bar of gold, stamped
      ctx.fillStyle = '#fff3b0'
      ctx.beginPath()
      trace(ctx, x, y, r, [[-1.05, -0.7], [1.05, -0.7], [1.3, -0.35], [-1.3, -0.35]])
      ctx.fill()
      ctx.fillStyle = GOLD
      ctx.fillRect(x - r * 1.3, y - r * 0.35, r * 2.6, r * 1.05)
      letters(ctx, 'BAR', x, y + r * 0.2, size * 0.42, '#7a2a04')
    }
  },
  /** Lacquer in a gold frame, a stone set in each corner */
  cabinet: (ctx, x, y, w, h) => {
    outlined(ctx, plated(ctx, y - 4, y + h + 4), INKWELL, 4, () => ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 6))
    const lacquer = ctx.createLinearGradient(0, y, 0, y + h)
    lacquer.addColorStop(0, '#12a878')
    lacquer.addColorStop(1, '#04405a')
    ctx.fillStyle = lacquer
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4)
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 1.5
    ctx.strokeRect(x + 6, y + 6, w - 12, h - 12)
    for (const [gx, gy, color] of [[x + 2, y + 2, RUBY], [x + w - 2, y + 2, '#38b6ff'], [x + 2, y + h - 2, '#38b6ff'], [x + w - 2, y + h - 2, RUBY]] as const) gem(ctx, gx, gy, 7, color)
  },
  reel: { window: '#2c0a4a', haze: 'rgba(44,10,74,0.3)', label: '#ffe27a', pair: '#4dffa0', triple: GOLD }
}
