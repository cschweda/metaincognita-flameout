<script setup lang="ts">
import { formatCents, JACKPOT_SPIN_MS } from '~/types/flameout'
import type { GauntletItem, JackpotTrigger, FloatingText, SlotSpinState } from '~/types/flameout'
import { smoothMultiplier } from '~/utils/flameout-math'
import {
  yForMultiplier,
  drawSlotTrigger,
  drawSlotOverlay,
  drawFloatingTexts,
  drawTextEdge
} from '~/utils/canvas-draw'
import type { Particle } from '~/utils/canvas-draw'
import { targetApproach } from '~/visual-themes'
import type { SceneState, VisualTheme } from '~/visual-themes'
import {
  makeGauntletItem,
  openCrate,
  gauntletSpawnInterval,
  makeJackpotTrigger,
  jackpotSpawnInterval,
  rollReels,
  calcSlotPayout,
  gauntletReserveCents,
  keepOnCanvas
} from '~/utils/flameout-variants'
import { isDialogOpen, isEditableTarget } from '~/utils/keyboard'

// What just showed on the canvas, for the page to put a sound to
const emit = defineEmits<{
  crate: [cents: number]
  reelStop: [reel: number]
  spinResult: [paid: number, staked: number]
}>()

const store = useFlameoutStore()
const { theme: chosenTheme } = useVisualTheme()
const canvasRef = ref<HTMLCanvasElement | null>(null)

const isGauntlet = computed(() => store.settings.gameMode === 'gauntlet')
const isJackpot = computed(() => store.settings.gameMode === 'jackpot')
const isVariantMode = computed(() => isGauntlet.value || isJackpot.value)

// ── Render-loop state ───────────────────────────────────────────────────────
// Plain (non-reactive) on purpose: only the draw loop reads this, and paying
// Vue proxy overhead on every per-frame mutation buys nothing.

let cssW = 0
let cssH = 0
// Read fresh on every resize — dragging the window to a monitor with a
// different pixel density must re-rasterize, not keep the old ratio.
let dpr = 1
// The look being drawn. It decides pictures and colors, never the round.
let theme: VisualTheme = chosenTheme.value
let backdrop = theme.createBackdrop()
let particles: Particle[] = []
let curvePoints: { x: number, m: number }[] = []
let frameCount = 0
let globalTime = 0
let reducedMotion = false

let shakeIntensity = 0
let shakeDecay = 0

// Variant state
let gauntletItems: GauntletItem[] = []
let jackpotTriggers: JackpotTrigger[] = []
let floatingTexts: FloatingText[] = []
let playerYOffset = 0
let sideNetThisRound = 0
let nextItemId = 0
let lastSpawnMs = 0
let activeSpin: SlotSpinState | null = null
const keysDown = { up: false, down: false }
// Touch / mouse steering: the canvas-space y the jet should fly toward
// while a pointer is held down, else null.
let pointerTargetY: number | null = null
let coarsePointer = false

const SCROLL_PX_PER_MS = 0.12
const JET_X_FRAC = 0.28

// ── Particles & shake ───────────────────────────────────────────────────────

function spawnTrailParticle(x: number, y: number, color: string) {
  if (reducedMotion || particles.length >= 30) return
  particles.push({
    x, y,
    vx: (Math.random() - 0.7) * 1.5,
    vy: (Math.random() - 0.3) * 1.2,
    life: 0,
    maxLife: 300 + Math.random() * 300,
    size: 2 + Math.random() * 3,
    color
  })
}

function spawnBurst(x: number, y: number, { colors, count, size }: VisualTheme['burst']) {
  if (reducedMotion) return
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3
    const speed = 1.5 + Math.random() * 3
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 500 + Math.random() * 500,
      size: size + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)]!
    })
  }
}

function updateParticles(dt: number) {
  particles = particles.filter((p) => {
    p.life += dt
    p.x += p.vx
    p.y += p.vy
    p.vy += 0.02
    return p.life < p.maxLife
  })
}

function triggerShake(intensity: number, decay: number) {
  if (reducedMotion) return
  shakeIntensity = intensity
  shakeDecay = decay
}

// ── Shared geometry ─────────────────────────────────────────────────────────

// One source of truth for the vertical scale, so the crash burst lands
// exactly where the curve was drawn.
function computeMaxM(multiplier: number): number {
  return Math.max(multiplier * 1.3, store.settings.autoCashoutTarget || 2, 2)
}

// In flight the picture follows the unrounded multiplier; once the round is
// decided it shows the exact figure the round ended on.
function drawnMultiplier(): number {
  const round = store.currentRound
  if (!round) return 1
  return store.phase === 'RUNNING'
    ? smoothMultiplier(round.elapsedMs, store.settings.speedFactor)
    : round.currentMultiplier
}

function maxPlayerOffset(): number {
  return cssH * 0.35
}

// ── Variant updates ─────────────────────────────────────────────────────────

function resetVariantState() {
  gauntletItems = []
  jackpotTriggers = []
  floatingTexts = []
  playerYOffset = 0
  sideNetThisRound = 0
  nextItemId = 0
  lastSpawnMs = 0
  activeSpin = null
  releaseKeys()
}

function updatePlayerPosition(dt: number) {
  // Steering is per-millisecond, not per-frame — a 120Hz display must not
  // steer twice as fast as a 60Hz one. dt is clamped so the first frame
  // after a background tab can't teleport the jet.
  const frames = Math.min(dt, 50) / 16.67
  const moveSpeed = Math.max(3, cssH * 0.011) * frames
  if (keysDown.up) playerYOffset -= moveSpeed
  if (keysDown.down) playerYOffset += moveSpeed

  // A held pointer steers toward itself at the same speed the keys give —
  // touch is a second way to fly, not a faster one.
  const multiplier = drawnMultiplier()
  const curveY = yForMultiplier(multiplier, cssH, computeMaxM(multiplier))
  if (pointerTargetY !== null && !keysDown.up && !keysDown.down) {
    const jetY = curveY + playerYOffset
    const gap = pointerTargetY - jetY
    if (Math.abs(gap) > 4) playerYOffset += Math.sign(gap) * Math.min(moveSpeed, Math.abs(gap))
  }
  const limit = maxPlayerOffset()
  playerYOffset = Math.max(-limit, Math.min(limit, playerYOffset))
  // …and never off the screen
  playerYOffset = keepOnCanvas(curveY + playerYOffset, cssH) - curveY
}

function updateFloatingTexts(dt: number, rise: number) {
  floatingTexts = floatingTexts.filter((ft) => {
    ft.life += dt
    ft.y -= rise
    return ft.life < ft.maxLife
  })
}

function updateGauntlet(currentMs: number, dt: number) {
  updatePlayerPosition(dt)

  // The first crate is put up at once, on a short lead; the rest follow the
  // normal schedule (which restarts from here).
  if (nextItemId === 0) {
    gauntletItems.push(makeGauntletItem(nextItemId++, currentMs, Math.random, true))
    lastSpawnMs = currentMs
  } else if (currentMs - lastSpawnMs > gauntletSpawnInterval(currentMs)) {
    gauntletItems.push(makeGauntletItem(nextItemId++, currentMs))
    lastSpawnMs = currentMs
  }

  gauntletItems = gauntletItems.filter((item) => {
    if (item.collected || item.missed) return item.timeMs > currentMs - 1000
    if (item.timeMs < currentMs - 500) item.missed = true
    return true
  })

  updateFloatingTexts(dt, 0.8)
}

function updateJackpot(currentMs: number, dt: number) {
  updatePlayerPosition(dt)

  // First trigger at once, on a short lead; the rest on the normal schedule
  if (nextItemId === 0) {
    jackpotTriggers.push(makeJackpotTrigger(nextItemId++, currentMs, Math.random, true))
    lastSpawnMs = currentMs
  } else if (currentMs - lastSpawnMs > jackpotSpawnInterval(currentMs)) {
    jackpotTriggers.push(makeJackpotTrigger(nextItemId++, currentMs))
    lastSpawnMs = currentMs
  }

  jackpotTriggers = jackpotTriggers.filter((t) => {
    if (t.collected || t.missed) return t.timeMs > currentMs - 1500
    if (t.timeMs < currentMs - 500) t.missed = true
    return true
  })

  // Advance the spin phase machine
  if (activeSpin) {
    const elapsed = globalTime - activeSpin.startTime
    if (activeSpin.phase === 'spinning' && elapsed > 400) {
      activeSpin.phase = 'stop1'
      emit('reelStop', 1)
    } else if (activeSpin.phase === 'stop1' && elapsed > 800) {
      activeSpin.phase = 'stop2'
      emit('reelStop', 2)
    } else if (activeSpin.phase === 'stop2' && elapsed > 1200) {
      activeSpin.phase = 'stop3'
      emit('reelStop', 3)
    } else if (activeSpin.phase === 'stop3' && elapsed > 1600) {
      activeSpin.phase = 'result'
      // The stake left at collection; the payout lands now, with the reels,
      // so the balance can't give the result away early.
      store.revealJackpotSpin()
      emit('spinResult', activeSpin.payout, activeSpin.stake)
      if (activeSpin.payout > 0) {
        sideNetThisRound += activeSpin.payout
        const isTriple = activeSpin.reels[0] === activeSpin.reels[1] && activeSpin.reels[1] === activeSpin.reels[2]
        floatingTexts.push({
          x: activeSpin.triggerX,
          y: activeSpin.triggerY - 60,
          text: `+${formatCents(activeSpin.payout)}`,
          color: isTriple ? '#facc15' : '#34d399',
          life: 0,
          maxLife: 2000
        })
      }
    } else if (activeSpin.phase === 'result' && elapsed > JACKPOT_SPIN_MS) {
      activeSpin = null
      // Unfreezes round time AND persists the shifted clock, so a reload
      // from here on resolves the round on the frozen timeline.
      store.endJackpotSpin()
    }
  }

  updateFloatingTexts(dt, 0.6)
}

// ── Drawing ─────────────────────────────────────────────────────────────────

function drawVariantTrail(
  ctx: CanvasRenderingContext2D,
  points: { x: number, m: number }[],
  currentMs: number,
  jetX: number,
  jetY: number,
  color: string,
  maxM: number
) {
  for (const pass of theme.curve) {
    ctx.beginPath()
    ctx.lineWidth = pass.width
    ctx.lineCap = pass.dash ? 'butt' : 'round'
    ctx.setLineDash(pass.dash ? [...pass.dash] : [])
    ctx.lineJoin = 'round'
    let started = false
    for (const pt of points) {
      const screenX = jetX - (currentMs - pt.x) * SCROLL_PX_PER_MS
      if (screenX < -10) continue
      const screenY = yForMultiplier(pt.m, cssH, maxM)
      if (!started) {
        ctx.moveTo(screenX, screenY)
        started = true
      } else {
        ctx.lineTo(screenX, screenY)
      }
    }
    ctx.lineTo(jetX, jetY)
    ctx.strokeStyle = pass.color ?? color
    // The glow is a little fainter here, where there are items to see past it
    ctx.globalAlpha = pass.alpha < 1 ? pass.alpha * 0.8 : 1
    ctx.shadowColor = pass.color ?? color
    ctx.shadowBlur = pass.blur
    ctx.stroke()
    ctx.setLineDash([])
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }
}

function drawSideNetHud(ctx: CanvasRenderingContext2D, w: number, label: string) {
  if (sideNetThisRound === 0) return
  ctx.fillStyle = sideNetThisRound > 0 ? (isJackpot.value ? '#facc15' : '#34d399') : '#ef4444'
  ctx.font = 'bold 13px monospace'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'top'
  ctx.globalAlpha = 0.8
  const sign = sideNetThisRound > 0 ? '+' : ''
  const text = `${label}: ${sign}${formatCents(sideNetThisRound)}`
  drawTextEdge(ctx, text, w - 12, theme.guides.hudTop, theme.guides.textEdge)
  ctx.fillText(text, w - 12, theme.guides.hudTop)
  ctx.globalAlpha = 1
}

function drawKeyHint(ctx: CanvasRenderingContext2D, currentMs: number, x: number, text: string) {
  if (currentMs >= 3000) return
  ctx.globalAlpha = Math.max(0, 1 - currentMs / 3000)
  ctx.fillStyle = theme.guides.hint
  ctx.font = '11px system-ui'
  ctx.textAlign = 'center'
  drawTextEdge(ctx, text, x, cssH - 15, theme.guides.textEdge)
  ctx.fillText(text, x, cssH - 15)
  ctx.globalAlpha = 1
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas || cssW === 0 || cssH === 0) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = cssW
  const h = cssH

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  if (shakeIntensity > 0.5) {
    const sx = (Math.random() - 0.5) * shakeIntensity
    const sy = (Math.random() - 0.5) * shakeIntensity
    ctx.translate(sx, sy)
    shakeIntensity *= shakeDecay
  } else {
    shakeIntensity = 0
  }

  const multiplier = drawnMultiplier()

  const scene: SceneState = {
    multiplier,
    phase: store.phase,
    cashedOut: store.phase === 'CRASHED' && !store.exploded,
    won: store.phase === 'CRASHED' && store.roundResult?.won === true,
    approach: store.phase === 'RUNNING' ? targetApproach(multiplier, store.targetLines) : 0,
    globalTime,
    drift: store.phase === 'RUNNING',
    reducedMotion
  }
  backdrop.draw(ctx, w, h, scene)
  drawRound(ctx, w, h, multiplier)
  theme.drawOverlay?.(ctx, w, h, scene)
}

function drawRound(ctx: CanvasRenderingContext2D, w: number, h: number, multiplier: number) {
  const round = store.currentRound
  const { guides } = theme

  // The betting screen has no round yet (the crash point is drawn with the
  // bet) but still shows the grid and the auto-cashout line.
  if (!round && store.phase !== 'WAITING') return

  const maxM = computeMaxM(multiplier)
  const intensity = Math.min((multiplier - 1) / 8, 1)
  const margin = 40

  // ── Grid lines ─────────────────────────────────────────────────────────
  const gridAlpha = guides.line[0] + intensity * guides.line[1]
  ctx.lineWidth = 1
  const gridMultipliers = [1, 1.5, 2, 3, 5, 10, 20, 50, 100].filter(m => m <= maxM * 1.2)
  for (const gm of gridMultipliers) {
    const y = yForMultiplier(gm, h, maxM)
    if (y > 10 && y < h - 10) {
      ctx.strokeStyle = `rgba(255,255,255,${gridAlpha})`
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
      ctx.font = '10px monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      if (guides.plate) {
        ctx.fillStyle = guides.plate
        ctx.fillRect(1, y - 13, ctx.measureText(`${gm}×`).width + 6, 13)
      }
      ctx.fillStyle = `rgba(255,255,255,${guides.label[0] + intensity * guides.label[1]})`
      ctx.fillText(`${gm}×`, 4, y - 3)
    }
  }

  // ── Target lines ───────────────────────────────────────────────────────
  for (const target of store.targetLines) {
    if (target > maxM * 1.2) continue
    const acY = yForMultiplier(target, h, maxM)
    ctx.strokeStyle = guides.target
    ctx.lineWidth = guides.targetWidth
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(0, acY)
    ctx.lineTo(w, acY)
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (!round) return

  // ── RUNNING phase ──────────────────────────────────────────────────────
  if (store.phase === 'RUNNING' && curvePoints.length > 1) {
    const points = curvePoints
    const color = theme.curveColor(round.currentMultiplier)
    const currentMs = round.elapsedMs

    if (isVariantMode.value) {
      const jetX = w * JET_X_FRAC
      const curveY = yForMultiplier(multiplier, h, maxM)
      const jetY = curveY + playerYOffset

      drawVariantTrail(ctx, points, currentMs, jetX, jetY, color, maxM)

      const pulse = Math.sin(globalTime * (isGauntlet.value ? 0.005 : 0.004))

      if (isGauntlet.value) {
        // Draw crates + collide in one pass
        for (const item of gauntletItems) {
          if (item.missed) continue
          const itemX = jetX + (item.timeMs - currentMs) * SCROLL_PX_PER_MS
          if (itemX < -20 || itemX > w + 20) continue
          const itemCurveY = yForMultiplier(smoothMultiplier(item.timeMs, store.settings.speedFactor), h, maxM)
          const itemY = keepOnCanvas(itemCurveY + item.yOffsetFrac * h, h)

          if (item.collected) {
            // The reveal: what the crate held, fading as it scrolls away
            if (item.opened && item.opened.type !== 'empty') {
              ctx.globalAlpha = Math.max(0, 1 - (currentMs - item.timeMs) / 900)
              theme.pieces.item(ctx, item.opened.type, itemX, itemY, item.radius * (0.9 + 0.1 * pulse))
              ctx.shadowBlur = 0
              ctx.globalAlpha = 1
            }
            continue
          }

          theme.pieces.crate(ctx, itemX, itemY, item.radius * (0.92 + 0.08 * pulse))

          const dx = jetX - itemX
          const dy = jetY - itemY
          if (Math.sqrt(dx * dx + dy * dy) < item.radius + 16) {
            // A crate can only be opened while the balance could cover the
            // worst thing in it — otherwise opening one would be a free roll.
            const reserve = gauntletReserveCents(round.betAmount)
            if (store.bankroll.balance < reserve) {
              item.missed = true
              floatingTexts.push({
                x: itemX,
                y: itemY - 20,
                text: `Need ${formatCents(reserve)} in reserve`,
                color: '#a3a3a3',
                life: 0,
                maxLife: 1200
              })
              continue
            }

            // Decided here, on contact — not when the crate appeared
            const outcome = openCrate(round.betAmount)
            if (outcome.value !== 0 && !store.applySideGameDelta(outcome.value)) {
              item.missed = true
              continue
            }
            item.collected = true
            item.opened = outcome
            emit('crate', outcome.value)
            sideNetThisRound += outcome.value
            floatingTexts.push({
              x: itemX,
              y: itemY - 20,
              text: outcome.type === 'empty'
                ? 'Empty'
                : `${outcome.value > 0 ? '+' : ''}${formatCents(outcome.value)} ${outcome.type}`,
              color: outcome.value > 0 ? '#34d399' : outcome.value < 0 ? '#ef4444' : '#a3a3a3',
              life: 0,
              maxLife: 1200
            })
            if (outcome.value < 0) triggerShake(4, 0.9)
          }
        }

        drawFloatingTexts(ctx, floatingTexts, theme.guides.textEdge)

        frameCount++
        if (frameCount % 2 === 0) spawnTrailParticle(jetX - 15, jetY, color)
        theme.drawParticles(ctx, particles)

        // Fixed horizontal angle like Scramble/Zaxxon
        theme.drawFlyer(ctx, jetX, jetY, -0.05, color, 1.6, reducedMotion, globalTime)

        // Movement range indicator (subtle)
        ctx.strokeStyle = 'rgba(255,255,255,0.06)'
        ctx.lineWidth = 1
        ctx.setLineDash([2, 4])
        ctx.beginPath()
        ctx.moveTo(jetX - 20, curveY - maxPlayerOffset())
        ctx.lineTo(jetX - 20, curveY + maxPlayerOffset())
        ctx.stroke()
        ctx.setLineDash([])

        drawSideNetHud(ctx, w, 'Crates')
        drawKeyHint(ctx, currentMs, jetX, coarsePointer ? 'Drag into a crate to open it — or fly past' : '↑↓ Steer into a crate to open it — or fly past')
      } else {
        // Jackpot: draw triggers + collide (no collection while a spin runs)
        for (const trigger of jackpotTriggers) {
          if (trigger.collected || trigger.missed) continue
          const tX = jetX + (trigger.timeMs - currentMs) * SCROLL_PX_PER_MS
          if (tX < -20 || tX > w + 20) continue
          const tCurveY = yForMultiplier(smoothMultiplier(trigger.timeMs, store.settings.speedFactor), h, maxM)
          const tY = keepOnCanvas(tCurveY + trigger.yOffsetFrac * h, h)
          drawSlotTrigger(ctx, tX, tY, trigger.radius, pulse, trigger.stake, theme.pieces, theme.guides.textEdge)

          if (activeSpin) continue
          const dx = jetX - tX
          const dy = jetY - tY
          if (Math.sqrt(dx * dx + dy * dy) < trigger.radius + 18) {
            if (store.bankroll.balance < trigger.stake) {
              trigger.missed = true
              floatingTexts.push({
                x: tX, y: tY - 20,
                text: `Need ${formatCents(trigger.stake)}`,
                color: '#737373',
                life: 0,
                maxLife: 1200
              })
              continue
            }
            const reels = rollReels()
            const payout = calcSlotPayout(reels, trigger.stake)
            // The store takes the stake now and owes the payout until the
            // reels stop. It holds the spin, not this component, so
            // unmounting mid-spin can never eat a winning spin's payout.
            if (!store.startJackpotSpin(trigger.stake, payout)) {
              trigger.missed = true
              continue
            }
            trigger.collected = true
            sideNetThisRound -= trigger.stake
            floatingTexts.push({
              x: tX, y: tY - 20,
              text: `-${formatCents(trigger.stake)} staked`,
              color: '#fbbf24',
              life: 0,
              maxLife: 1400
            })
            activeSpin = {
              phase: 'spinning',
              reels,
              startTime: globalTime,
              stake: trigger.stake,
              payout,
              triggerX: tX,
              triggerY: tY
            }
          }
        }

        frameCount++
        if (frameCount % 2 === 0) spawnTrailParticle(jetX - 15, jetY, color)
        theme.drawParticles(ctx, particles)

        theme.drawFlyer(ctx, jetX, jetY, -0.05, color, 1.6, reducedMotion, globalTime)
        drawFloatingTexts(ctx, floatingTexts, theme.guides.textEdge)

        if (activeSpin) drawSlotOverlay(ctx, activeSpin, w, h, globalTime, theme.pieces, theme.guides.textEdge, reducedMotion)

        drawSideNetHud(ctx, w, 'Slots net')
        drawKeyHint(ctx, currentMs, jetX + 40, coarsePointer ? 'Drag to hit the golden slots' : '↑↓ Steer to hit the golden slots')
      }
    } else {
      // ── Classic mode: curve tip at right edge ───────────────────────────
      const maxTime = points[points.length - 1]!.x || 1

      for (const pass of theme.curve) {
        ctx.beginPath()
        ctx.lineWidth = pass.width
        ctx.lineCap = pass.dash ? 'butt' : 'round'
        ctx.setLineDash(pass.dash ? [...pass.dash] : [])
        ctx.lineJoin = 'round'
        for (const pt of points) {
          const px = margin + (pt.x / maxTime) * (w - margin * 2)
          const py = yForMultiplier(pt.m, h, maxM)
          if (pt === points[0]) {
            ctx.moveTo(px, py)
          } else {
            ctx.lineTo(px, py)
          }
        }
        ctx.strokeStyle = pass.color ?? color
        ctx.globalAlpha = pass.alpha
        ctx.shadowColor = pass.color ?? color
        ctx.shadowBlur = pass.blur
        ctx.stroke()
        ctx.setLineDash([])
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
      }

      const last = points[points.length - 1]!
      const prev = points[Math.max(0, points.length - 5)]!
      const tipX = margin + (last.x / maxTime) * (w - margin * 2)
      const tipY = yForMultiplier(last.m, h, maxM)
      const prevX = margin + (prev.x / maxTime) * (w - margin * 2)
      const prevY = yForMultiplier(prev.m, h, maxM)
      const angle = Math.atan2(tipY - prevY, tipX - prevX)

      frameCount++
      if (frameCount % 2 === 0) {
        spawnTrailParticle(tipX - Math.cos(angle) * 10, tipY - Math.sin(angle) * 10, color)
      }

      theme.drawParticles(ctx, particles)
      theme.drawFlyer(ctx, tipX, tipY, angle, color, 1.4, reducedMotion, globalTime)
    }
  }

  // ── CRASHED state ──────────────────────────────────────────────────────
  if (store.phase === 'CRASHED' && curvePoints.length > 1) {
    const points = curvePoints
    const maxTime = points[points.length - 1]!.x || 1
    const cashedOut = !store.exploded
    const fadedRgb = cashedOut ? theme.curveAfter.won : theme.curveAfter.lost
    const fadedColor = `rgba(${fadedRgb},0.4)`

    if (isVariantMode.value) {
      const finalMs = round.elapsedMs
      const jetX = w * JET_X_FRAC

      ctx.beginPath()
      ctx.lineWidth = 2
      let started = false
      for (const pt of points) {
        const screenX = jetX - (finalMs - pt.x) * SCROLL_PX_PER_MS
        if (screenX < -10 || screenX > w + 10) continue
        const screenY = yForMultiplier(pt.m, h, maxM)
        if (!started) {
          ctx.moveTo(screenX, screenY)
          started = true
        } else {
          ctx.lineTo(screenX, screenY)
        }
      }
      ctx.strokeStyle = fadedColor
      ctx.stroke()

      theme.drawParticles(ctx, particles)
      drawFloatingTexts(ctx, floatingTexts, theme.guides.textEdge)

      if (isJackpot.value && activeSpin) {
        drawSlotOverlay(ctx, activeSpin, w, h, globalTime, theme.pieces, theme.guides.textEdge, reducedMotion)
      }

      drawSideNetHud(ctx, w, isGauntlet.value ? 'Crates' : 'Slots net')

      if (cashedOut) {
        const curveY = yForMultiplier(round.currentMultiplier, h, maxM)
        ctx.globalAlpha = 0.6
        theme.drawFlyer(ctx, jetX, curveY + playerYOffset, -0.15, `rgb(${fadedRgb})`, 1.6, reducedMotion, globalTime)
        ctx.globalAlpha = 1
      }
    } else {
      for (const pass of [{ width: 6, alpha: `rgba(${fadedRgb},0.15)` }, { width: 2, alpha: fadedColor }]) {
        ctx.beginPath()
        ctx.lineWidth = pass.width
        for (const pt of points) {
          const px = margin + (pt.x / maxTime) * (w - margin * 2)
          const py = yForMultiplier(pt.m, h, maxM)
          if (pt === points[0]) {
            ctx.moveTo(px, py)
          } else {
            ctx.lineTo(px, py)
          }
        }
        ctx.strokeStyle = pass.alpha
        ctx.stroke()
      }

      theme.drawParticles(ctx, particles)

      if (cashedOut) {
        const last = points[points.length - 1]!
        const prev = points[Math.max(0, points.length - 5)]!
        const tipX = margin + (last.x / maxTime) * (w - margin * 2)
        const tipY = yForMultiplier(last.m, h, maxM)
        const prevX = margin + (prev.x / maxTime) * (w - margin * 2)
        const prevY = yForMultiplier(prev.m, h, maxM)
        const angle = Math.atan2(tipY - prevY, tipX - prevX)
        ctx.globalAlpha = 0.6
        theme.drawFlyer(ctx, tipX, tipY, angle, `rgb(${fadedRgb})`, 1.4, reducedMotion, globalTime)
        ctx.globalAlpha = 1
      }
    }
  }
}

// ── Animation loop ─────────────────────────────────────────────────────────

let rafId: number | null = null
let lastTime = 0
let staticFrameDrawn = false

function renderLoop(time: number = 0) {
  const dt = lastTime ? time - lastTime : 16
  lastTime = time
  globalTime = time

  if (store.phase === 'RUNNING' && store.currentRound) {
    curvePoints.push({
      x: store.currentRound.elapsedMs,
      m: drawnMultiplier()
    })

    // Long rounds: thin out old points — the curve is smooth, nobody can tell
    if (curvePoints.length > 2400) {
      curvePoints = curvePoints.filter((_, i) => i % 2 === 0 || i === curvePoints.length - 1)
    }

    if (isGauntlet.value) {
      updateGauntlet(store.currentRound.elapsedMs, dt)
    } else if (isJackpot.value) {
      updateJackpot(store.currentRound.elapsedMs, dt)
    }
  }

  updateParticles(dt)

  // Under reduced motion an idle scene (no round, no effects in flight) is
  // pixel-identical frame to frame — draw it once and skip the rest instead
  // of burning battery repainting a static image. Any state change that can
  // alter the picture resets staticFrameDrawn.
  const isStatic = reducedMotion
    && store.phase !== 'RUNNING'
    && particles.length === 0
    && shakeIntensity === 0
    && !activeSpin
  if (!isStatic || !staticFrameDrawn) {
    draw()
    staticFrameDrawn = isStatic
  }

  rafId = requestAnimationFrame(renderLoop)
}

/**
 * Rebuild the curve when mounting mid-round (navigation back to the game
 * page): sample the multiplier function from 0 to the current elapsed time.
 */
function backfillCurve() {
  const round = store.currentRound
  if (!round || store.phase !== 'RUNNING') return
  curvePoints = []
  const elapsed = Math.max(round.elapsedMs, Date.now() - round.startedAt)
  if (elapsed <= 0) return
  const samples = 240
  for (let i = 0; i <= samples; i++) {
    const t = (elapsed * i) / samples
    curvePoints.push({ x: t, m: smoothMultiplier(t, store.settings.speedFactor) })
  }
}

watch(() => store.phase, (phase) => {
  staticFrameDrawn = false
  if (phase === 'RUNNING') {
    curvePoints = []
    particles = []
    frameCount = 0
    if (isVariantMode.value) resetVariantState()
  } else if (phase === 'WAITING') {
    curvePoints = []
    particles = []
  } else if (phase === 'CRASHED') {
    // A loss gets the explosion alone; confetti is for money actually made
    const party = store.roundResult?.won ? theme.celebration : null
    if (curvePoints.length > 1 && (store.exploded || party)) {
      const points = curvePoints
      const last = points[points.length - 1]!
      const maxTime = last.x || 1
      const round = store.currentRound
      if (cssW > 0 && round) {
        const maxM = computeMaxM(round.currentMultiplier)
        let tipX: number, tipY: number
        if (isVariantMode.value) {
          tipX = cssW * JET_X_FRAC
          tipY = yForMultiplier(last.m, cssH, maxM) + playerYOffset
        } else {
          const crashMargin = 40
          tipX = crashMargin + (last.x / maxTime) * (cssW - crashMargin * 2)
          tipY = yForMultiplier(last.m, cssH, maxM)
        }
        if (store.exploded) {
          spawnBurst(tipX, tipY, theme.burst)
          triggerShake(8, 0.92)
        }
        if (party) spawnBurst(tipX, tipY, party)
      }
    }
  }
})

// Changing the look mid-round swaps the picture and leaves the flight alone
watch(chosenTheme, (next) => {
  theme = next
  backdrop = next.createBackdrop()
  if (cssW > 0) backdrop.resize(cssW, cssH, dpr)
  staticFrameDrawn = false
})

// ── Sizing ─────────────────────────────────────────────────────────────────

let resizeObserver: ResizeObserver | null = null

function syncCanvasSize() {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  cssW = rect.width
  cssH = rect.height
  dpr = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round(rect.width * dpr))
  canvas.height = Math.max(1, Math.round(rect.height * dpr))
  backdrop.resize(cssW, cssH, dpr)
  staticFrameDrawn = false
  // Setting canvas.width clears it: repaint now, not a blank frame later
  draw()
}

// ── Keyboard (variant steering only) ────────────────────────────────────────

function handleKeyDown(e: KeyboardEvent) {
  if (!isVariantMode.value || store.phase !== 'RUNNING') return
  // Never steer (or preventDefault) while the user is typing in a field —
  // arrows inside a number input are its stepper, not flight controls.
  if (isEditableTarget(e.target) || isDialogOpen()) return
  if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    keysDown.up = true
    e.preventDefault()
  }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    keysDown.down = true
    e.preventDefault()
  }
}

// A key released while the window is elsewhere never sends its keyup, and
// the jet would keep drifting — drop held keys when focus leaves.
function releaseKeys() {
  keysDown.up = false
  keysDown.down = false
  pointerTargetY = null
}

// ── Pointer (touch, pen, mouse) steering ────────────────────────────────────

function steeringLive(): boolean {
  return isVariantMode.value && store.phase === 'RUNNING'
}

function pointerYInCanvas(e: PointerEvent): number | null {
  const rect = canvasRef.value?.getBoundingClientRect()
  return rect ? e.clientY - rect.top : null
}

function handlePointerDown(e: PointerEvent) {
  if (!steeringLive()) return
  pointerTargetY = pointerYInCanvas(e)
  // Keep steering if the finger slides off the canvas edge
  canvasRef.value?.setPointerCapture?.(e.pointerId)
  e.preventDefault()
}

function handlePointerMove(e: PointerEvent) {
  if (pointerTargetY === null || !steeringLive()) return
  pointerTargetY = pointerYInCanvas(e)
}

function handlePointerUp() {
  pointerTargetY = null
}

function handleKeyUp(e: KeyboardEvent) {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keysDown.up = false
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keysDown.down = false
}

// ── Reduced motion ──────────────────────────────────────────────────────────

let motionQuery: MediaQueryList | null = null

function onMotionPreferenceChange() {
  reducedMotion = motionQuery?.matches ?? false
  staticFrameDrawn = false
}

// ── Lifecycle ───────────────────────────────────────────────────────────────

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion = motionQuery.matches
  coarsePointer = window.matchMedia('(pointer: coarse)').matches
  motionQuery.addEventListener('change', onMotionPreferenceChange)

  syncCanvasSize()
  resizeObserver = new ResizeObserver(syncCanvasSize)
  if (canvasRef.value) resizeObserver.observe(canvasRef.value)

  backfillCurve()

  lastTime = 0
  renderLoop()

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  window.addEventListener('blur', releaseKeys)
})

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  motionQuery?.removeEventListener('change', onMotionPreferenceChange)
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('keyup', handleKeyUp)
  window.removeEventListener('blur', releaseKeys)
})
</script>

<template>
  <canvas
    ref="canvasRef"
    role="img"
    :aria-label="isVariantMode
      ? 'Animated multiplier curve. Steer with the arrow keys, or by touching and dragging. Current value is shown below the chart.'
      : 'Animated multiplier curve. Current value is shown below the chart.'"
    class="w-full h-full max-h-[400px]"
    :class="isVariantMode ? 'touch-none select-none' : ''"
    style="aspect-ratio: 2/1;"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
    @pointercancel="handlePointerUp"
    @lostpointercapture="handlePointerUp"
  />
</template>
