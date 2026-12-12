import { HEIGHT, WIDTH, type Point } from './game'

export const PALETTES = [
  ['#52ecff', '#68ffd1', '#498aff', '#081643'],
  ['#c5a1ff', '#ff6fcb', '#8140ff', '#24114d'],
  ['#ffda70', '#ff9260', '#ff4662', '#3b1533'],
]
export const CHARGE = ['#5aeaff', '#c384ff', '#ffcb50']
export const GATES = ['#69feeb', '#ff8acf']
export const QUALITY = [120, 300, 600]

export function circle(
  ctx: CanvasRenderingContext2D,
  point: Point,
  radius: number
): void {
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2)
}

export function sparkle(
  ctx: CanvasRenderingContext2D,
  point: Point,
  size: number
): void {
  ctx.beginPath()
  ctx.moveTo(point.x, point.y - size)
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    ctx.quadraticCurveTo(
      point.x,
      point.y,
      point.x + dx * size,
      point.y + dy * size
    )
  }
  ctx.fill()
}

export class Sky {
  private readonly background = document.createElement('canvas')
  private readonly glows = new Map<string, HTMLCanvasElement>()
  private stage = -1

  glow(
    ctx: CanvasRenderingContext2D,
    point: Point,
    color: string,
    radius: number
  ): void {
    let texture = this.glows.get(color)
    if (!texture) {
      texture = document.createElement('canvas')
      texture.width = texture.height = 128
      const buffer = texture.getContext('2d')
      if (!buffer) return
      const gradient = buffer.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, color)
      gradient.addColorStop(0.23, `${color}88`)
      gradient.addColorStop(0.65, `${color}1c`)
      gradient.addColorStop(1, `${color}00`)
      buffer.fillStyle = gradient
      buffer.fillRect(0, 0, 128, 128)
      this.glows.set(color, texture)
    }
    ctx.drawImage(
      texture,
      point.x - radius,
      point.y - radius,
      radius * 2,
      radius * 2
    )
  }

  private paint(stage: number): void {
    this.stage = stage
    const [primary, secondary, accent, base] = PALETTES[stage]
    this.background.width = WIDTH
    this.background.height = HEIGHT
    const ctx = this.background.getContext('2d')
    if (!ctx) return
    const sky = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
    sky.addColorStop(0, base)
    sky.addColorStop(0.6, '#050922')
    sky.addColorStop(1, '#070522')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.globalCompositeOperation = 'lighter'
    for (let index = 0; index < 96; index++) {
      const offset = index * 9
      const point = {
        x: offset - 68,
        y: 590 - offset * 0.45 + Math.sin(index * 0.16) * 58,
      }
      ctx.globalAlpha = 0.02 + Math.random() * 0.045
      this.glow(
        ctx,
        point,
        index % 5 === 0 ? primary : accent,
        45 + Math.random() * 200
      )
    }
    for (let index = 0; index < 490; index++) {
      ctx.globalAlpha = Math.random() * 0.65 + 0.1
      ctx.fillStyle = index % 3 === 0 ? secondary : '#ffffff'
      const size = Math.random() * 1.7 + 0.45
      ctx.fillRect(Math.random() * WIDTH, Math.random() * HEIGHT, size, size)
    }
    ctx.save()
    ctx.translate(656, 785)
    ctx.rotate(-0.42)
    ctx.strokeStyle = primary
    for (const radius of [200, 227, 254]) {
      ctx.globalAlpha = 0.12
      ctx.lineWidth = radius === 227 ? 9 : 2
      ctx.beginPath()
      ctx.ellipse(0, 0, radius, radius * 0.18, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.84
    const planet = ctx.createRadialGradient(28, 35, 76, 28, 35, 154)
    planet.addColorStop(0, '#060925')
    planet.addColorStop(0.86, base)
    planet.addColorStop(1, accent)
    ctx.fillStyle = planet
    circle(ctx, { x: 0, y: 0 }, 111)
    ctx.fill()
    ctx.globalAlpha = 0.25
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 0, 227, 41, 0, 0, Math.PI)
    ctx.stroke()
    ctx.restore()
  }

  draw(
    ctx: CanvasRenderingContext2D,
    stage: number,
    time: number,
    quality: number
  ): void {
    if (this.stage !== stage) this.paint(stage)
    ctx.drawImage(this.background, 0, 0)
    const [primary, secondary] = PALETTES[stage]
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.15
    this.glow(
      ctx,
      { x: 180 + 110 * Math.sin(time / 3000), y: 200 },
      primary,
      420
    )
    for (let index = 0; index < 12 + quality * 12; index++) {
      const point = {
        x: (index * 293 + time * (0.003 + (index % 3) * 0.004)) % WIDTH,
        y: (index * 179 + time * 0.003) % HEIGHT,
      }
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time / 500 + index)
      ctx.fillStyle = index % 2 ? primary : secondary
      sparkle(ctx, point, 3 + (index % 4))
    }
    const progress = (time % 7500) / 850
    if (progress < 1 && quality > 0) {
      ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.45
      ctx.strokeStyle = primary
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(820 - progress * 900, progress * 410)
      ctx.lineTo(980 - progress * 900, progress * 410 - 74)
      ctx.stroke()
    }
    ctx.restore()
  }
}

export class Sparks {
  private cursor = 0
  private readonly particles = Array.from({ length: QUALITY[2] }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    born: -1000,
    life: 1,
    size: 0,
    color: '',
  }))

  burst(
    point: Point,
    color: string,
    time: number,
    amount: number,
    quality: number
  ): void {
    for (
      let index = 0;
      index < (amount * QUALITY[quality]) / QUALITY[2];
      index++
    ) {
      const particle = this.particles[this.cursor++ % QUALITY[quality]]
      const angle = Math.random() * Math.PI * 2
      const speed = Math.random() * (amount > 40 ? 0.65 : 0.24) + 0.06
      particle.x = point.x
      particle.y = point.y
      particle.vx = Math.cos(angle) * speed
      particle.vy = Math.sin(angle) * speed
      particle.born = time
      particle.life = 160 + Math.random() * 410
      particle.size = 1.1 + Math.random() * 3.2
      particle.color = index % 4 ? color : '#ffffff'
    }
  }

  draw(ctx: CanvasRenderingContext2D, time: number, quality: number): void {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let index = 0; index < QUALITY[quality]; index++) {
      const particle = this.particles[index]
      const age = time - particle.born
      if (age < 0 || age >= particle.life) continue
      const progress = age / particle.life
      const distance = age * (1 - progress / 2)
      ctx.globalAlpha = 1 - progress
      ctx.lineWidth = particle.size * (1 - progress)
      ctx.strokeStyle = particle.color
      ctx.beginPath()
      ctx.moveTo(
        particle.x + particle.vx * distance,
        particle.y + particle.vy * distance
      )
      ctx.lineTo(
        particle.x + particle.vx * (distance + 14),
        particle.y + particle.vy * (distance + 14)
      )
      ctx.stroke()
    }
    ctx.restore()
  }
}
