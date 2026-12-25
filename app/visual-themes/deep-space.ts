import { PLAIN_PIECES, drawBackground, drawJet, drawParticles, getColor, makeStars, makeWisps } from '~/utils/canvas-draw'
import type { Star, Wisp } from '~/utils/canvas-draw'
import type { VisualTheme } from './types'

/** The original look: a quiet starfield and a vector jet. */
export const DEEP_SPACE: VisualTheme = {
  id: 'deep-space',
  name: 'Deep Space',
  createBackdrop: () => {
    let stars: Star[] = []
    let wisps: Wisp[] = []
    let size = { w: 0, h: 0 }
    return {
      resize: (w, h) => {
        if (stars.length === 0) {
          stars = makeStars(w, h)
          wisps = makeWisps(w, h)
        } else {
          // Stretch the same sky to the new size; a fresh one makes the stars jump
          for (const body of [...stars, ...wisps]) {
            body.x *= w / size.w
            body.y *= h / size.h
          }
        }
        size = { w, h }
      },
      draw: (ctx, w, h, scene) => drawBackground(ctx, w, h, scene, stars, wisps)
    }
  },
  curveColor: getColor,
  curve: [{ width: 8, alpha: 0.15, blur: 20 }, { width: 3, alpha: 1, blur: 10 }],
  curveAfter: { won: '52,211,153', lost: '239,68,68' },
  drawFlyer: drawJet,
  pieces: PLAIN_PIECES,
  drawParticles,
  burst: { colors: ['#ef4444', '#f97316', '#fbbf24', '#ffffff'], count: 24, size: 3 },
  celebration: null,
  guides: {
    line: [0.04, 0.04],
    label: [0.15, 0.1],
    plate: null,
    target: 'rgba(251,191,36,0.3)',
    targetWidth: 1,
    hint: '#737373',
    textEdge: null,
    hudTop: 12
  },
  vars: {}
}
