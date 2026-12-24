import type { SidePieces } from '~/utils/canvas-draw'
import type { Ctx } from './scene-kit'

export const TAU = Math.PI * 2
export const PLUM = '#4a0638'
export const PINK = '#ff3f8f'
export const WHITE = '#ffffff'
export const CHOCOLATE = '#4a200c'
export const CANDY = ['#ff3f8f', '#ffb01f', '#35c8ff', '#4dff9c', '#b04cff', '#ffe45c'] as const

export function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

export function swirl(c: Ctx, x: number, y: number, r: number, turn: number) {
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

/** A filled shape with the same dark line around it as the rocket. The path
 *  closes itself: closing again after a roundRect leaves a dot at its corner. */
function shape(ctx: Ctx, fill: string, path: () => void, line = 3) {
  ctx.beginPath()
  path()
  ctx.lineJoin = 'round'
  ctx.lineWidth = line
  ctx.strokeStyle = PLUM
  ctx.stroke()
  ctx.fillStyle = fill
  ctx.fill()
}

function starPath(ctx: Ctx, x: number, y: number, r: number, inner = 0.55) {
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 - Math.PI / 2
    const reach = i % 2 ? r * inner : r
    ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach)
  }
  ctx.closePath()
}

/** A gummy star */
function gummyStar(ctx: Ctx, x: number, y: number, r: number) {
  shape(ctx, '#ffc21f', () => starPath(ctx, x, y, r))
  ctx.beginPath()
  starPath(ctx, x, y - r * 0.06, r * 0.55)
  ctx.fillStyle = '#ffec8a'
  ctx.fill()
}

/** Rock candy, cut like a gem */
function rockCandy(ctx: Ctx, x: number, y: number, r: number) {
  shape(ctx, '#35c8ff', () => {
    for (const [dx, dy] of [[0, -1], [0.75, -0.3], [0.55, 0.65], [0, 1], [-0.55, 0.65], [-0.75, -0.3]] as const) ctx.lineTo(x + dx * r, y + dy * r)
    ctx.closePath()
  })
  for (const [fill, points] of [
    ['#c8f4ff', [[0, -1], [0, 0.1], [-0.75, -0.3]]],
    ['#8ae4ff', [[-0.75, -0.3], [0, 0.1], [-0.55, 0.65]]],
    ['#1290d8', [[0.55, 0.65], [0, 0.1], [0, 1]]]
  ] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    for (const [dx, dy] of points) ctx.lineTo(x + dx * r, y + dy * r)
    ctx.fill()
  }
}

/** A chocolate coin in gold foil */
function foil(ctx: Ctx, x: number, y: number, r: number) {
  disc(ctx, x, y, r + 2, PLUM)
  disc(ctx, x, y, r, '#d98a10')
  disc(ctx, x, y, r * 0.86, '#ffd23f')
  ctx.strokeStyle = '#fff3b0'
  ctx.lineWidth = r * 0.12
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y, r * 0.7, Math.PI * 1.05, Math.PI * 1.45)
  ctx.stroke()
}

function letters(ctx: Ctx, text: string, x: number, y: number, size: number, fill: string) {
  ctx.font = `900 ${Math.round(size)}px system-ui`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

/** Everything from the sweet shop, the bad things included. */
export const SUGAR_PIECES: SidePieces = {
  /** A box of chocolates, tied shut */
  crate: (ctx, x, y, r) => {
    shape(ctx, PINK, () => ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3), 6)
    ctx.fillStyle = WHITE
    ctx.fillRect(x - r * 0.2, y - r, r * 0.4, r * 2)
    ctx.fillRect(x - r, y - r * 0.2, r * 2, r * 0.4)
    disc(ctx, x, y, r * 0.72, PLUM)
    disc(ctx, x, y, r * 0.6, WHITE)
    letters(ctx, '?', x, y + 1, r * 1.05, '#c0187a')
  },
  item: (ctx, type, x, y, r) => {
    if (type === 'coin') {
      foil(ctx, x, y, r)
      letters(ctx, '$', x, y + 1, r * 1.2, '#8a4a00')
    } else if (type === 'star') {
      gummyStar(ctx, x, y, r * 1.15)
    } else if (type === 'diamond') {
      rockCandy(ctx, x, y, r * 1.1)
    } else if (type === 'mine') {
      // A sour one, all spikes
      shape(ctx, '#e0102a', () => {
        for (let i = 0; i < 20; i++) {
          const reach = r * (i % 2 ? 0.8 : 1.3)
          ctx.lineTo(x + Math.cos(i * TAU / 20) * reach, y + Math.sin(i * TAU / 20) * reach)
        }
        ctx.closePath()
      })
      ctx.strokeStyle = WHITE
      ctx.lineWidth = r * 0.24
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const side of [-1, 1]) {
        ctx.moveTo(x - r * 0.35, y - side * r * 0.35)
        ctx.lineTo(x + r * 0.35, y + side * r * 0.35)
      }
      ctx.stroke()
    } else {
      // Rocky road, very stale
      shape(ctx, '#6a4a3a', () => {
        for (let i = 0; i < 9; i++) {
          const reach = r * (0.95 + 0.2 * Math.sin(i * 3.7))
          ctx.lineTo(x + Math.cos(i * TAU / 9) * reach, y + Math.sin(i * TAU / 9) * reach)
        }
        ctx.closePath()
      })
      for (const [dx, dy, size, fill] of [[-0.35, -0.3, 0.24, '#b0a098'], [0.35, 0.1, 0.28, '#b0a098'], [-0.15, 0.45, 0.2, '#2e1a10'], [0.2, -0.5, 0.16, '#2e1a10']] as const) {
        disc(ctx, x + dx * r, y + dy * r, size * r, fill)
      }
    }
  },
  token: (ctx, x, y, r) => {
    disc(ctx, x, y, r + 5, WHITE)
    foil(ctx, x, y, r)
    for (const i of [-1, 0, 1]) {
      const width = r * 0.4
      shape(ctx, WHITE, () => ctx.roundRect(x + i * r * 0.5 - width / 2, y - r * 0.32, width, r * 0.64, 1.5), 2)
      ctx.fillStyle = CANDY[i + 1]!
      ctx.fillRect(x + i * r * 0.5 - width / 4, y - r * 0.16, width / 2, r * 0.32)
    }
  },
  symbol: (ctx, symbol, x, y, size) => {
    const r = size / 2
    if (symbol === '7') {
      shape(ctx, '#ff1f4a', () => {
        for (const [dx, dy] of [[-0.75, -0.95], [0.8, -0.95], [0.8, -0.5], [0.15, 0.95], [-0.45, 0.95], [0.12, -0.4], [-0.75, -0.4]] as const) ctx.lineTo(x + dx * r, y + dy * r)
        ctx.closePath()
      })
      ctx.fillStyle = '#ffb0c4'
      ctx.fillRect(x - r * 0.62, y - r * 0.84, r * 1.2, r * 0.14)
    } else if (symbol === 'cherry') {
      ctx.strokeStyle = '#1f9a4a'
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - r * 0.45, y + r * 0.2)
      ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.5, x + r * 0.3, y - r * 0.95)
      ctx.quadraticCurveTo(x + r * 0.35, y - r * 0.3, x + r * 0.5, y + r * 0.2)
      ctx.stroke()
      for (const side of [-1, 1]) {
        disc(ctx, x + side * r * 0.48, y + r * 0.45, r * 0.47, PLUM)
        disc(ctx, x + side * r * 0.48, y + r * 0.45, r * 0.38, '#ff1f4a')
        disc(ctx, x + side * r * 0.48 - r * 0.12, y + r * 0.32, r * 0.1, WHITE)
      }
    } else if (symbol === 'diamond') {
      rockCandy(ctx, x, y, r)
    } else if (symbol === 'star') {
      gummyStar(ctx, x, y, r * 1.05)
    } else {
      // A bar of chocolate, what else
      shape(ctx, '#7a4020', () => ctx.roundRect(x - r * 1.3, y - r * 0.6, r * 2.6, r * 1.2, 3))
      letters(ctx, 'BAR', x, y + 1, size * 0.46, '#ffe0a0')
    }
  },
  /** Pink icing in a candy-cane frame */
  cabinet: (ctx, x, y, w, h) => {
    const frame = () => {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 14)
    }
    for (const [color, width, dash] of [[PLUM, 12, []], [WHITE, 8, []], ['#ff1f4a', 8, [9, 9]]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = 'butt'
      ctx.setLineDash([...dash])
      frame()
      ctx.stroke()
    }
    ctx.setLineDash([])
    const icing = ctx.createLinearGradient(0, y, 0, y + h)
    icing.addColorStop(0, '#ff9ad4')
    icing.addColorStop(1, '#e0408f')
    ctx.fillStyle = icing
    ctx.beginPath()
    ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 10)
    ctx.fill()
  },
  reel: { window: '#fff4fb', haze: 'rgba(255,244,251,0.35)', label: '#ffe45c', pair: '#0fa85a', triple: '#ff9a00' }
}
