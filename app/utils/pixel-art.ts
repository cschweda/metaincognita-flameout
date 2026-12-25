/**
 * Pixel art for the setup screen and the Ladder, drawn as SVG rectangles so
 * that nothing has to be downloaded. One character is one pixel.
 */
import type { GameChoice } from '~/types/flameout'

export interface PixelRun { x: number, y: number, width: number, fill: string }

const PALETTE: Record<string, string> = {
  w: '#fff6dc',
  k: '#1a1037',
  y: '#ffd23f',
  o: '#ff9a2e',
  r: '#ff4f5e',
  g: '#7be04e',
  c: '#4fd8ff',
  b: '#3f7dff',
  v: '#b99bff',
  n: '#8a5a2b',
  t: '#38e0b4',
  s: '#6a5f94'
}

/** A sprite as horizontal runs of one color; `.` is empty. */
export function pixels(rows: readonly string[], recolor: Record<string, string> = {}): PixelRun[] {
  const runs: PixelRun[] = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const key = row[x]!
      let end = x
      while (row[end] === key) end++
      if (key !== '.') runs.push({ x, y, width: end - x, fill: recolor[key] ?? PALETTE[key] ?? key })
      x = end
    }
  })
  return runs
}

export const SPRITES = {
  jet: [
    '....ww.......',
    '....www......',
    '..o.wwwww....',
    'royowwwwwccw.',
    'ryyywwwwwwwww',
    'royowwwwwwww.',
    '..o.wwwww....',
    '....www......',
    '....ww.......'
  ],
  burst: [
    'r.....r.....r',
    '.r..o.r.o..r.',
    '..oo.oyo.oo..',
    '..o.yyyyy.o..',
    '.o.yywwwyy.o.',
    'rroyywwwyyorr',
    '.o.yywwwyy.o.',
    '..o.yyyyy.o..',
    '..oo.oyo.oo..',
    '.r..o.r.o..r.',
    'r.....r.....r'
  ],
  coin: [
    '..yyyy..',
    '.ywwyyo.',
    'ywyooyyo',
    'yyyoyyyo',
    'yyyoyyyo',
    'yyoooyyo',
    '.yyyyoo.',
    '..oooo..'
  ],
  crate: [
    'nnnnnnnnnnn',
    'nooooooooon',
    'nooyyyyooon',
    'noyyooyyoon',
    'noooooyyoon',
    'nooooyyooon',
    'noooyyoooon',
    'nooooooooon',
    'noooyyoooon',
    'nooooooooon',
    'nnnnnnnnnnn'
  ],
  ball: [
    '..xxxx..',
    '.xwwxxx.',
    'xwwxxxxx',
    'xwxxxxxx',
    'xxxxxxxx',
    'xxxxxxxx',
    '.xxxxxx.',
    '..xxxx..'
  ],
  seven: [
    'rrrrrrrr',
    'rrrrrrrr',
    '.....rrr',
    '....rrr.',
    '...rrr..',
    '..rrr...',
    '..rrr...',
    '..rrr...'
  ],
  cherry: [
    '.....gg.',
    '....g.g.',
    '...g..g.',
    '..g...g.',
    'rrr..rrr',
    'rwrr.rwr',
    'rrrr.rrr',
    '.rr...r.'
  ],
  ladder: [
    's......s',
    'ssssssss',
    's..gg..s',
    's.gwgg.s',
    'ssggggss',
    's..gg..s',
    's......s',
    'ssssssss',
    's......s',
    's......s',
    'ssssssss',
    's......s'
  ],
  radar: [
    '...vvvvv...',
    '.vv..v..vv.',
    '.v...v.g.v.',
    'v....v....v',
    'v....v....v',
    'vvvvvwvvvvv',
    'v....v....v',
    'v.r..v....v',
    '.v...v...v.',
    '.vv..v..vv.',
    '...vvvvv...'
  ],
  twins: [
    '......ww....',
    '...o.wwww...',
    '..ryywwwwww.',
    '...o.wwww...',
    '......ww....',
    '............',
    '.cc.........',
    'cccc........',
    'cccccc......',
    'cccc........',
    '.cc.........'
  ],
  reels: [
    'yyyyyyyyyyyyy',
    'ywwwywwwywwwy',
    'yrrrwrrrwrrry',
    'ywwrywwrywwry',
    'ywrwywrwywrwy',
    'ywrwywrwywrwy',
    'ywwwywwwywwwy',
    'yyyyyyyyyyyyy'
  ],
  pigeon: [
    '......yy.yy..',
    '.....yccyccy.',
    '.....vvvvvvv.',
    '.....vwnvwnv.',
    '.....vvvoovv.',
    'v....gggcvv..',
    'vvvvvvggcv...',
    '.vvnvvvvvv...',
    '..vvnvvvv....',
    '...vvvvv.....',
    '....r..r.....'
  ]
} as const satisfies Record<string, readonly string[]>

export type SpriteName = keyof typeof SPRITES

/** How each game looks on the setup screen: its tile sprite and its color. */
export const GAME_LOOKS: Record<GameChoice, { sprite: SpriteName, color: string }> = {
  classic: { sprite: 'jet', color: '#ff9a2e' },
  double: { sprite: 'twins', color: '#4fd8ff' },
  short: { sprite: 'burst', color: '#ff7285' },
  ladder: { sprite: 'ladder', color: '#8ee65f' },
  predictor: { sprite: 'radar', color: '#b99bff' },
  gauntlet: { sprite: 'crate', color: '#38e0b4' },
  jackpot: { sprite: 'reels', color: '#ffd23f' },
  pigeon: { sprite: 'pigeon', color: '#ff8ad8' }
}

/** The wordmark, seven pixels tall. */
export const LOGO = [
  'ooooo.oo.....ooo...oo...oo.ooooo..ooo..oo..oo.oooooo',
  'oo....oo....oo.oo..ooo.ooo.oo....oo.oo.oo..oo...oo..',
  'oo....oo....oo.oo..ooooooo.oo....oo.oo.oo..oo...oo..',
  'oooo..oo....ooooo..oo.o.oo.oooo..oo.oo.oo..oo...oo..',
  'oo....oo....oo.oo..oo...oo.oo....oo.oo.oo..oo...oo..',
  'oo....oo....oo.oo..oo...oo.oo....oo.oo.oo..oo...oo..',
  'oo....ooooo.oo.oo..oo...oo.ooooo..ooo...oooo....oo..'
] as const
