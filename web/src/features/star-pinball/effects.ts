import { HEIGHT, WIDTH, type GameEffect, type Point } from './game'
import {
  CHARGE,
  GATES,
  PALETTES,
  type Sky,
  Sparks,
  circle,
  sparkle,
} from './sky'

export class StarAudio {
  private context?: AudioContext
  private lastHit = -100
  muted = false

  enable(): void {
    if (this.muted || typeof AudioContext === 'undefined') return
    try {
      this.context ??= new AudioContext()
      if (this.context.state === 'suspended') {
        void this.context.resume().catch(() => undefined)
      }
    } catch {
      this.muted = true
    }
  }

  dispose(): void {
    void this.context?.close().catch(() => undefined)
    this.context = undefined
  }

  private tone(
    start: number,
    end: number,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.context
    if (this.muted || !ctx || ctx.state !== 'running') return
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime + delay
    oscillator.type = start > 300 ? 'sine' : 'triangle'
    oscillator.frequency.setValueAtTime(start, now)
    oscillator.frequency.exponentialRampToValueAtTime(end, now + duration)
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(now)
    oscillator.stop(now + duration)
  }

  tick(): void {
    this.tone(740, 580, 0.12, 0.04)
  }

  play(effect: GameEffect): void {
    switch (effect.kind) {
      case 'launch':
        this.tone(150, 840, 0.22, 0.08)
        break
      case 'bounce':
        this.tone(430, 260, 0.1, 0.055)
        break
      case 'gate':
        this.tone(1100, 200, 0.32, 0.04)
        break
      case 'star':
        if (effect.at - this.lastHit >= 50) {
          const pitch = [523, 587, 659, 784, 880, 1047][effect.level]
          this.tone(pitch, pitch * 1.01, 0.23, 0.065)
          this.lastHit = effect.at
        }
        break
      case 'blast':
        this.tone(225, 38, 0.38, 0.18)
        this.tone(1000, 130, 0.13, 0.05)
        break
      case 'chain': {
        const root = 392 * 2 ** ((effect.level - 1) / 5)
        this.tone(root, root, 0.32, 0.075)
        this.tone(root * 1.5, root * 1.5, 0.34, 0.05, 0.06)
        break
      }
      case 'stage':
        this.tone(392, 784, 0.42, 0.07)
        this.tone(784, 1047, 0.38, 0.055, 0.12)
    }
  }
}

type Ripple = GameEffect & { color: string; started: boolean; previous?: Point }

export class StarEffects {
  private readonly sparks = new Sparks()
  private readonly ripples: Ripple[] = []
  private lastChain?: Point
  private shakeUntil = 0
  readonly trail: Point[] = []

  shake(ctx: CanvasRenderingContext2D, time: number): void {
    const amount = (this.shakeUntil - time) / 24
    if (amount > 0) {
      ctx.translate(amount * Math.sin(time), amount * Math.cos(time * 0.72))
    }
  }

  update(
    events: GameEffect[],
    time: number,
    stage: number,
    audio: StarAudio,
    quality: number,
    reduced: boolean
  ): void {
    for (const event of events) {
      if (
        event.kind === 'launch' ||
        event.kind === 'gate' ||
        event.kind === 'stage'
      ) {
        this.trail.length = 0
      }
      if (event.kind === 'launch') this.lastChain = undefined
      let color = PALETTES[stage][event.level % 2]
      if (event.kind === 'gate') color = GATES[event.level]
      if (event.kind === 'blast') {
        color = CHARGE[[48, 72, 100].indexOf(event.level)]
      }
      if (event.kind === 'chain') color = CHARGE[Math.min(2, event.level - 1)]
      const ripple: Ripple = { ...event, color, started: false }
      if (event.kind === 'chain') {
        ripple.previous = this.lastChain
        this.lastChain = event
      }
      this.ripples.push(ripple)
    }
    events.length = 0
    for (let index = this.ripples.length - 1; index >= 0; index--) {
      const ripple = this.ripples[index]
      const age = time - ripple.at
      if (age > 720) {
        this.ripples.splice(index, 1)
        continue
      }
      if (ripple.started || age < 0) continue
      ripple.started = true
      audio.play(ripple)
      if (reduced) continue
      const major = ripple.kind === 'blast' || ripple.kind === 'chain'
      if (major && ripple.level === 100) this.shakeUntil = ripple.at + 100
      this.sparks.burst(
        ripple,
        ripple.color,
        ripple.at + (major ? 60 : 0),
        major ? 118 : 16,
        quality
      )
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sky: Sky,
    time: number,
    quality: number,
    reduced: boolean,
    chainLabel: (count: number) => string
  ): void {
    this.sparks.draw(ctx, time, quality)
    ctx.save()
    ctx.textAlign = 'center'
    let chain: Ripple | undefined
    for (const ripple of this.ripples) {
      const age = time - ripple.at
      if (age < 0) continue
      const progress = age / 720
      const { color, kind, level } = ripple
      if (kind === 'chain' && level > 1) chain = ripple
      const major = kind === 'chain' || kind === 'blast'
      if (!reduced && kind !== 'star' && age < 460) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const expansion = Math.max(0, Math.min(1, (age - 60) / 370))
        let radius = major ? 85 : 36
        if (kind === 'blast') radius = level
        if (kind === 'stage') radius = WIDTH * 0.64
        if (age < 60) {
          sky.glow(ctx, ripple, color, radius * (1 - age / 90))
        } else {
          ctx.globalAlpha = (1 - expansion) ** 2
          const wave = radius * (1 - (1 - expansion) ** 3)
          sky.glow(ctx, ripple, color, wave * 1.8)
          ctx.strokeStyle = color
          ctx.lineWidth = major ? 7 : 3
          circle(ctx, ripple, wave)
          ctx.stroke()
          if (major) {
            ctx.lineWidth = 2
            circle(ctx, ripple, wave * 1.22)
            ctx.stroke()
            ctx.fillStyle = '#ffffff'
            sparkle(ctx, ripple, wave * 0.72)
          }
        }
        if (kind === 'chain' && ripple.previous && age < 250) {
          ctx.beginPath()
          ctx.moveTo(ripple.previous.x, ripple.previous.y)
          for (let segment = 1; segment <= 8; segment++) {
            const ratio = segment / 8
            const jitter =
              segment === 8 ? 0 : 10 * Math.sin(segment * 4 + age / 30)
            ctx.lineTo(
              ripple.previous.x * (1 - ratio) + ripple.x * ratio + jitter,
              ripple.previous.y * (1 - ratio) + ripple.y * ratio - jitter
            )
          }
          ctx.strokeStyle = color
          ctx.lineWidth = 4
          ctx.stroke()
        }
        ctx.restore()
      }
      if (!ripple.points) continue
      ctx.globalAlpha = Math.min(1, (1 - progress) * 2)
      ctx.font = kind === 'chain' ? '900 33px system-ui' : 'bold 24px system-ui'
      const offset = Math.max(28, ripple.y - 16 - (reduced ? 0 : 50 * progress))
      ctx.strokeStyle = '#060a24'
      ctx.lineWidth = 6
      ctx.strokeText(`+${ripple.points}`, ripple.x, offset)
      ctx.fillStyle = kind === 'chain' ? '#ffda78' : '#ffffff'
      ctx.fillText(`+${ripple.points}`, ripple.x, offset)
    }
    if (chain) {
      ctx.globalAlpha = Math.min(1, (720 - time + chain.at) / 300)
      if (!reduced && chain.level >= 5) {
        const progress = (time - chain.at) / 720
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha *= 0.45 * (1 - progress)
        sky.glow(ctx, chain, chain.color, WIDTH * 0.68)
        if (chain.level === 6) {
          ctx.translate(chain.x, chain.y)
          const radius = 960 * (1 - (1 - progress) ** 3)
          for (let ray = 0; ray < 24; ray++) {
            ctx.rotate(Math.PI / 12)
            ctx.fillStyle = ray % 2 ? '#ff9c50' : '#ffe3a1'
            ctx.beginPath()
            ctx.moveTo(0, -9)
            ctx.lineTo(radius * (0.7 + 0.3 * Math.sin(ray * 7)), 0)
            ctx.lineTo(0, 9)
            ctx.fill()
          }
        }
        ctx.restore()
      }
      ctx.fillStyle = chain.color
      ctx.font = 'italic 900 39px system-ui'
      ctx.fillText(chainLabel(chain.level), WIDTH / 2, HEIGHT - 140)
    }
    ctx.restore()
  }
}
