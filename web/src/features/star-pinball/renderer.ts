import { type StarAudio, StarEffects } from './effects'
import {
  BALL_RADIUS,
  DURATION_MS,
  HEIGHT,
  ORIGIN,
  TICK,
  WIDTH,
  direction,
  type PinballGame,
  type Point,
} from './game'
import { CHARGE, GATES, PALETTES, Sky, circle, sparkle } from './sky'

export class StarRenderer {
  private readonly ctx: CanvasRenderingContext2D
  private readonly sky = new Sky()
  private readonly effects = new StarEffects()
  private readonly motion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  )
  private quality = 2
  private samples = 0
  private sampledAt = 0
  private lastSecond = DURATION_MS / 1000

  constructor(context: CanvasRenderingContext2D) {
    this.ctx = context
  }

  resize(): void {
    const canvas = this.ctx.canvas
    const density = Math.min(2, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(canvas.clientWidth * density))
    const height = Math.round((width * HEIGHT) / WIDTH)
    canvas.width = width
    canvas.height = height
    this.ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0)
  }

  private groups(game: PinballGame, palette: string[], time: number): void {
    const ctx = this.ctx
    ctx.save()
    for (const [index, group] of game.stage.groups.entries()) {
      const color = palette[index % 2]
      const lit = game.lit[index]
      const done = lit === 31
      ctx.globalAlpha = done ? 0.27 : 1
      ctx.strokeStyle = `${color}${done ? 'aa' : '80'}`
      ctx.lineWidth = 2
      ctx.beginPath()
      for (const star of group.stars) ctx.lineTo(star.x, star.y)
      ctx.closePath()
      ctx.fillStyle = `${color}0c`
      ctx.fill()
      ctx.stroke()
      if (!done) {
        ctx.setLineDash([8, 40])
        ctx.lineDashOffset = -time / 28
        ctx.strokeStyle = color
        ctx.stroke()
        ctx.setLineDash([])
      }
      for (const [starIndex, star] of group.stars.entries()) {
        const active = lit & (1 << starIndex)
        if (active) {
          ctx.fillStyle = color
          sparkle(ctx, star, 11)
          circle(ctx, star, 12)
          ctx.stroke()
          continue
        }
        const phase = Math.sin(time / 430 + starIndex + index)
        this.sky.glow(ctx, star, color, 37 + phase * 4)
        ctx.fillStyle = '#ffffff'
        sparkle(ctx, star, 20 + phase * 2)
        circle(ctx, star, 5)
        ctx.fill()
      }
      ctx.fillStyle = color
      for (let dot = 0; dot < 5; dot++) {
        const point = { x: group.center.x + (dot - 2) * 10, y: group.center.y }
        circle(ctx, point, 3)
        if (lit & (1 << dot)) ctx.fill()
        else ctx.stroke()
      }
    }
    ctx.restore()
  }

  private portal(point: Point, index: number, time: number): void {
    const ctx = this.ctx
    const pair = index >> 1
    const color = GATES[pair]
    this.sky.glow(ctx, point, color, 72)
    ctx.save()
    ctx.translate(point.x, point.y)
    ctx.rotate((time / 460) * (index % 2 ? -1 : 1))
    ctx.fillStyle = '#04031e'
    circle(ctx, { x: 0, y: 0 }, 29)
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 3.5
    ctx.setLineDash([29, 7])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#ffffff'
    for (let arm = 0; arm < 3 + pair; arm++) {
      ctx.rotate((Math.PI * 2) / (3 + pair))
      ctx.beginPath()
      ctx.arc(0, 0, 21, 0, 1.1)
      ctx.quadraticCurveTo(-12, 21, 0, 0)
      ctx.stroke()
      const distance = 49 - ((time / 19 + arm * 14) % 42)
      sparkle(ctx, { x: distance, y: 0 }, 5)
    }
    ctx.restore()
  }

  private launcher(
    aim: number,
    time: number,
    ready: boolean,
    energy: number
  ): void {
    const ctx = this.ctx
    const vector = direction(aim)
    ctx.save()
    if (ready) {
      const wall = aim < 0 ? BALL_RADIUS : WIDTH - BALL_RADIUS
      const horizontal = aim === 0 ? Infinity : (wall - ORIGIN.x) / aim
      const vertical = (BALL_RADIUS - ORIGIN.y) / vector.y
      const length = Math.min(horizontal, vertical)
      const impact = {
        x: ORIGIN.x + vector.x * length,
        y: ORIGIN.y + vector.y * length,
      }
      ctx.beginPath()
      ctx.moveTo(ORIGIN.x, ORIGIN.y)
      ctx.lineTo(impact.x, impact.y)
      ctx.lineTo(
        impact.x + vector.x * (horizontal <= vertical ? -0.18 : 0.18),
        impact.y + vector.y * (vertical <= horizontal ? -0.18 : 0.18)
      )
      ctx.setLineDash([4, 15])
      ctx.lineDashOffset = -time / 28
      ctx.strokeStyle = '#b6f6ffbe'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.setLineDash([])
      this.sky.glow(ctx, impact, CHARGE[0], 29)
    }
    ctx.translate(ORIGIN.x, ORIGIN.y)
    ctx.rotate(Math.atan2(vector.x, -vector.y))
    ctx.strokeStyle = CHARGE[energy]
    ctx.fillStyle = '#172c59'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, -59)
    ctx.lineTo(35, 23)
    ctx.lineTo(0, 12)
    ctx.lineTo(-35, 23)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    this.sky.glow(ctx, { x: 0, y: 0 }, CHARGE[energy], 44)
    sparkle(ctx, { x: 0, y: 0 }, ready ? 25 : 12)
    ctx.restore()
  }

  private ball(
    game: PinballGame,
    time: number,
    reduced: boolean,
    energy: number
  ): void {
    const ctx = this.ctx
    const point = game.ball(Math.min(1, (time - game.elapsed) / TICK))
    const color = CHARGE[energy]
    const trail = this.effects.trail
    const previous = trail.at(-1)
    if (
      !previous ||
      Math.hypot(point.x - previous.x, point.y - previous.y) > 6
    ) {
      trail.push(point)
    }
    const limit = reduced ? 3 : 7 + this.quality * 2 + energy * 4
    if (trail.length > limit) trail.splice(0, trail.length - limit)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = color
    for (let index = 1; index < trail.length; index++) {
      ctx.globalAlpha = (index / trail.length) * 0.85
      ctx.lineWidth = (index / trail.length) * 16
      ctx.beginPath()
      ctx.moveTo(trail[index - 1].x, trail[index - 1].y)
      ctx.lineTo(trail[index].x, trail[index].y)
      ctx.stroke()
    }
    ctx.globalAlpha = 0.8
    ctx.lineWidth = 2.5
    ctx.fillStyle = `${color}1a`
    circle(ctx, point, game.radius)
    ctx.fill()
    ctx.stroke()
    ctx.globalAlpha = 1
    this.sky.glow(ctx, point, color, 48 + energy * 8)
    ctx.fillStyle = '#ffffff'
    circle(ctx, point, BALL_RADIUS)
    ctx.fill()
    if (energy === 2 && !reduced) {
      ctx.beginPath()
      for (let index = 0; index <= 16; index++) {
        const angle = (index * Math.PI) / 8 + time / 130
        const radius = 24 + 7 * Math.sin(index * 3 + time / 45)
        ctx.lineTo(
          point.x + radius * Math.cos(angle),
          point.y + radius * Math.sin(angle)
        )
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  draw(
    game: PinballGame,
    aim: number,
    time: number,
    audio: StarAudio,
    chainLabel: (count: number) => string
  ): void {
    const ctx = this.ctx
    const reduced = this.motion.matches
    const clock = reduced ? 0 : time
    const stage = Math.min(2, game.stageIndex)
    if (++this.samples >= 45) {
      const fps = (this.samples * 1000) / Math.max(1, time - this.sampledAt)
      if (fps < 45) this.quality = Math.max(0, this.quality - 1)
      if (fps > 56) this.quality = Math.min(2, this.quality + 1)
      this.sampledAt = time
      this.samples = 0
    }
    const seconds = Math.ceil((DURATION_MS - time) / 1000)
    if (
      seconds !== this.lastSecond &&
      seconds <= 5 &&
      seconds > 0 &&
      !game.finished
    ) {
      audio.tick()
    }
    this.lastSecond = seconds
    this.effects.update(game.effects, time, stage, audio, this.quality, reduced)
    this.sky.draw(ctx, stage, clock, this.quality)
    ctx.save()
    ctx.lineCap = 'round'
    if (!reduced) this.effects.shake(ctx, time)
    this.groups(game, PALETTES[stage], clock)
    for (const [index, portal] of game.stage.portals.entries()) {
      this.portal(portal, index, clock)
    }
    const energy = game.explodeAt ? Math.min(2, game.hits) : 0
    this.launcher(aim, clock, !game.explodeAt && !game.finished, energy)
    if (game.explodeAt) this.ball(game, time, reduced, energy)
    this.effects.draw(ctx, this.sky, time, this.quality, reduced, chainLabel)
    ctx.restore()
    if (!game.finished) {
      const duration = game.stage.endMs - game.stageStartedAt
      const remaining = Math.max(0, game.stage.endMs - time)
      ctx.fillStyle = '#ffffff22'
      ctx.fillRect(15, 14, WIDTH - 30, 6)
      ctx.fillStyle = remaining <= 3000 ? '#ff917d' : PALETTES[stage][0]
      ctx.fillRect(15, 14, ((WIDTH - 30) * remaining) / duration, 6)
    }
    if (seconds <= 5) {
      ctx.strokeStyle = '#ff677caa'
      ctx.lineWidth = 9 + Math.sin(clock / 150) * 4
      ctx.strokeRect(0, 0, WIDTH, HEIGHT)
    }
  }
}
