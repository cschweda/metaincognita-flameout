import type { SidePieces } from '~/utils/canvas-draw'
import { SPRITES, pixels } from '~/utils/pixel-art'
import type { PixelRun } from '~/utils/pixel-art'
import type { Ctx } from './scene-kit'

export const INK = '#12023a'
export const PINK = '#ff2fa0'
export const CYAN = '#2df6ff'
export const LIME = '#7cff4f'
export const YELLOW = '#ffe74a'
export const ORANGE = '#ff9a2e'
export const RED = '#ff3b6b'
export const RAINBOW = [RED, ORANGE, YELLOW, LIME, CYAN, '#9a7bff', PINK] as const

interface Sprite { runs: PixelRun[], cols: number, rows: number }
const sprite = (rows: readonly string[], recolor?: Record<string, string>): Sprite =>
  ({ runs: pixels(rows, recolor), cols: rows[0]!.length, rows: rows.length })

/** Whole pixels only, so a pulse never makes a sprite shimmer. */
function stamp(ctx: Ctx, art: Sprite, x: number, y: number, size: number, edges: readonly string[]) {
  const px = Math.max(2, Math.round(size / Math.max(art.cols, art.rows)))
  const left = Math.round(x - art.cols * px / 2)
  const top = Math.round(y - art.rows * px / 2)
  const layer = (grow: number, fill?: string) => {
    for (const run of art.runs) {
      ctx.fillStyle = fill ?? run.fill
      ctx.fillRect(left + run.x * px - grow, top + run.y * px - grow, run.width * px + grow * 2, px + grow * 2)
    }
  }
  // The outermost edge is listed first
  edges.forEach((edge, i) => layer((edges.length - i) * 2, edge))
  layer(0)
}

const STAR = sprite([
  '....y....',
  '....y....',
  '...ywy...',
  'yyywwwyyy',
  '.yywwyyy.',
  '..yyyyo..',
  '..yyyyo..',
  '.yyo.yoo.',
  '.yo...oo.'
])
const DIAMOND = sprite([
  '..ccccc..',
  '.cwwcccb.',
  'cwwcccbbb',
  'ccccccbbb',
  '.ccccbbb.',
  '..cccbb..',
  '...cbb...',
  '....b....'
])
const COIN = sprite(SPRITES.coin)
const ITEMS = {
  coin: COIN,
  star: STAR,
  diamond: DIAMOND,
  mine: sprite([
    'r...r...r',
    '.r.rrr.r.',
    '..rrrrr..',
    '.rrwrwrr.',
    'rrrrwrrrr',
    '.rrwrwrr.',
    '..rrrrr..',
    '.r.rrr.r.',
    'r...r...r'
  ]),
  asteroid: sprite([
    '..ssss...',
    '.svvssss.',
    'svvskksss',
    'svsskksss',
    'sssssssss',
    'skksssks.',
    '.kksssss.',
    '...ssss..'
  ])
} as const
const SYMBOLS = {
  7: sprite(SPRITES.seven),
  cherry: sprite(SPRITES.cherry),
  diamond: DIAMOND,
  star: STAR,
  bar: sprite([
    'yyyyyyyyyyyyy',
    'ykkyyykyykkyy',
    'ykykykykykyky',
    'ykkyykkkykkyy',
    'ykykykykykyky',
    'ykkyykykykyky',
    'yyyyyyyyyyyyy'
  ])
} as const
const CRATE = sprite(SPRITES.crate, { n: '#5b1fc0', o: PINK, y: '#ffffff' })
const TOKEN = sprite([
  '...yyyyy...',
  '.yywwyyyyo.',
  '.ywyyyyyyo.',
  'ykkykkykkyo',
  'ykcykcykcyo',
  'ykkykkykkyo',
  'yyyyyyyyyyo',
  '.yyyyyyyoo.',
  '.oyyyyyooo.',
  '...ooooo...'
])

/** An 8-bit set: hard edges, and neon around whatever can be steered into. */
export const NEON_PIECES: SidePieces = {
  crate: (ctx, x, y, r) => stamp(ctx, CRATE, x, y, r * 2, [CYAN, INK]),
  item: (ctx, type, x, y, r) => stamp(ctx, ITEMS[type], x, y, r * 2.2, [INK]),
  token: (ctx, x, y, r) => stamp(ctx, TOKEN, x, y, r * 2, [PINK, INK]),
  symbol: (ctx, symbol, x, y, size) => stamp(ctx, SYMBOLS[symbol], x, y, size, []),
  cabinet: (ctx, x, y, w, h, time) => {
    for (const [grow, color] of [[6, INK], [4, PINK], [2, YELLOW], [0, '#2a0a6a']] as const) {
      ctx.fillStyle = color
      ctx.fillRect(x - grow, y - grow, w + grow * 2, h + grow * 2)
    }
    // Bulbs chase around the reels at the pace of the ones along the edge
    const step = Math.floor(time / 260)
    const count = 14
    for (const [by, direction] of [[y + 7, 1], [y + h - 7, -1]] as const) {
      for (let i = 0; i < count; i++) {
        const lit = (((i * direction - step) % 3) + 3) % 3 === 0
        ctx.globalAlpha = lit ? 1 : 0.4
        ctx.fillStyle = RAINBOW[i % RAINBOW.length]!
        ctx.fillRect(x + (i + 0.5) * w / count - 2.5, by - 2.5, 5, 5)
      }
    }
    ctx.globalAlpha = 1
  },
  reel: { window: '#0a0020', haze: 'rgba(10,0,32,0.3)', label: YELLOW, pair: LIME, triple: YELLOW }
}
