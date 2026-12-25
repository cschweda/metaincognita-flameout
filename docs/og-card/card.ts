import { createPigeonScene } from '~/fountain-pigeon/scene'
import { LOGO, pixels } from '~/utils/pixel-art'
import { VISUAL_THEMES } from '~/visual-themes'
import type { VisualThemeId } from '~/visual-themes'
import type { Ctx } from '~/visual-themes/scene-kit'

/** One flight through every look, with the pigeon along for the ride. */
const [W, H, DPR] = [1200, 630, 2]
const FIRE = ['#fff6dc', '#ffe58a', '#ffd23f', '#ffb52e', '#ff9a2e', '#ff7a3c', '#ff4f5e']

document.querySelector('svg')!.setAttribute('viewBox', `0 0 ${LOGO[0].length} ${LOGO.length}`)
document.querySelector('svg')!.innerHTML = pixels(LOGO)
  .map(run => `<rect x="${run.x}" y="${run.y}" width="${run.width}" height="1" fill="${FIRE[run.y]}"/>`).join('')

const canvas = document.querySelector('canvas')!
canvas.width = W * DPR
canvas.height = H * DPR
const ctx = canvas.getContext('2d')!
ctx.scale(DPR, DPR)

const SLANT = 90
/** Draw in a slanted strip from `left` to `right`, measured at mid-height. */
function strip(left: number, right: number, draw: () => void) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(left + SLANT, 0)
  ctx.lineTo(right + SLANT, 0)
  ctx.lineTo(right - SLANT, H)
  ctx.lineTo(left - SLANT, H)
  ctx.closePath()
  ctx.clip()
  draw()
  ctx.restore()
}

const theme = (id: VisualThemeId) => VISUAL_THEMES.find(t => t.id === id)!

/** A look's scenery, `width` wide with its left edge at `x`. */
function scenery(id: VisualThemeId, x: number, width: number) {
  const backdrop = theme(id).createBackdrop()
  backdrop.resize(width, H, DPR)
  ctx.translate(x, 0)
  backdrop.draw(ctx, width, H, {
    multiplier: 6, phase: 'RUNNING', cashedOut: false, won: false, approach: 0.7, globalTime: 0, drift: false, reducedMotion: true
  })
}

const EDGES = [-200, 300, 560, 820, 1400] as const
strip(EDGES[0], EDGES[1], () => {
  const scene = createPigeonScene()
  scene.resize(700, H, DPR)
  // Moved down so the sign clears the pigeon's head; its sky carries on above
  ctx.fillStyle = '#3a1fc8'
  ctx.fillRect(0, 0, W, 130)
  ctx.translate(-30, 126)
  scene.draw(ctx, 700, H, {
    now: 0, reducedMotion: true, cleared: 3, hop: null, landed: true, won: true, flights: 1, weather: 'calm', gurgling: false,
    pays: ['1.05×', '1.14×', '1.24×', '1.35×', '1.47×', '1.60×', '1.74×', '1.89×', '2.05×', '2.23×']
  })
})
strip(EDGES[1], EDGES[2], () => scenery('sugar-rush', 180, 760))
strip(EDGES[2], EDGES[3], () => scenery('neon-arcade', 330, 720))
strip(EDGES[3], EDGES[4], () => scenery('vegas-meltdown', 560, 760))

// Bright seams between the strips
for (const [i, x] of EDGES.slice(1, -1).entries()) {
  for (const [width, color] of [[16, '#140a37'], [7, ['#ffe83f', '#35f0ff', '#ff2f9a'][i]!]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x + SLANT * 1.1, -H * 0.05)
    ctx.lineTo(x - SLANT * 1.1, H * 1.05)
    ctx.stroke()
  }
}

// The flight
const path = (c: Ctx) => {
  c.beginPath()
  c.moveTo(-20, 618)
  c.bezierCurveTo(560, 606, 900, 520, 1096, 150)
}
ctx.lineCap = 'round'
for (const [width, color] of [[30, '#140a37'], [20, '#ff2f9a'], [12, '#ffd23f'], [5, '#ffffff']] as const) {
  path(ctx)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
theme('vegas-meltdown').drawFlyer(ctx, 1100, 138, -1.08, '#ffd23f', 4.2, true, 0)
document.title = 'ready'
