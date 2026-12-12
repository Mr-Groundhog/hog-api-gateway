import type { GameMovement } from '@/features/games/types'

export const WIDTH = 720
export const HEIGHT = 900
export const ORIGIN = { x: 360, y: 846 }
export const MAX_SCORE = 8000
export const DURATION_MS = 50_000
export const TICK = 20
export const BALL_RADIUS = 10
export const MAX_AIM = 960
const UNITS = 200

export type Point = { x: number; y: number }
type Constellation = { center: Point; stars: Point[] }
export type Stage = {
  endMs: number
  value: number
  bonus: number
  groups: Constellation[]
  portals: Point[]
}
export type StarMap = { stages: Stage[] }
export type GameEffect = Point & {
  kind: 'launch' | 'bounce' | 'gate' | 'star' | 'chain' | 'blast' | 'stage'
  at: number
  level: number
  points: number
}

function within(point: Point, center: Point, radius: number): boolean {
  const dx = point.x * UNITS - center.x
  const dy = point.y * UNITS - center.y
  return dx * dx + dy * dy <= radius * radius * UNITS * UNITS
}

export function direction(aim: number): Point {
  return { x: aim, y: -Math.round(Math.sqrt(1_000_000 - aim * aim)) }
}

export function aimAt(point: Point): number {
  const dx = point.x - ORIGIN.x
  const distance = Math.hypot(dx, Math.max(1, ORIGIN.y - point.y))
  return Math.max(
    -MAX_AIM,
    Math.min(MAX_AIM, Math.round((dx * 1000) / distance))
  )
}

export class PinballGame {
  readonly map: StarMap
  readonly movements: GameMovement[] = []
  readonly effects: GameEffect[] = []
  readonly lit = new Uint8Array(6)
  elapsed = 0
  stageIndex = 0
  stageStartedAt = 0
  score = 0
  hits = 0
  readyAt = 0
  explodeAt = 0
  cleared = 0
  private chain = 0
  private completed = 0
  private insideGate = false
  private position = { x: 0, y: 0 }
  private previous = { x: 0, y: 0 }
  private velocity = { x: 0, y: 0 }

  constructor(map: StarMap) {
    this.map = map
  }

  get stage(): Stage {
    return this.map.stages[
      Math.min(this.stageIndex, this.map.stages.length - 1)
    ]
  }

  get finished(): boolean {
    return this.stageIndex === this.map.stages.length
  }

  get radius(): number {
    return [48, 72, 100][Math.min(this.hits, 2)]
  }

  ball(alpha = 1): Point {
    return {
      x:
        (this.previous.x + (this.position.x - this.previous.x) * alpha) / UNITS,
      y:
        (this.previous.y + (this.position.y - this.previous.y) * alpha) / UNITS,
    }
  }

  act(input: Point): boolean {
    if (this.finished || this.movements.at(-1)?.elapsed_ms === this.elapsed) {
      return false
    }
    if (this.explodeAt) {
      if (input.x !== 0 || input.y !== 0) return false
      this.explode()
      this.checkStage()
    } else {
      if (
        this.elapsed < this.readyAt ||
        !Number.isInteger(input.x) ||
        Math.abs(input.x) > MAX_AIM ||
        input.y !== direction(input.x).y
      ) {
        return false
      }
      this.position = { x: ORIGIN.x * UNITS, y: ORIGIN.y * UNITS }
      this.previous = { ...this.position }
      this.velocity = { x: input.x, y: input.y }
      this.explodeAt = this.elapsed + 2400
      this.insideGate = false
      this.hits = 0
      this.chain = 0
      this.emit('launch', ORIGIN)
    }
    this.movements.push({ elapsed_ms: this.elapsed, x: input.x, y: input.y })
    return true
  }

  resume(history: GameMovement[], until: number): void {
    for (const move of history) {
      if (
        !move ||
        !Number.isInteger(move.elapsed_ms) ||
        move.elapsed_ms < this.elapsed ||
        move.elapsed_ms > until ||
        move.elapsed_ms % TICK !== 0
      ) {
        break
      }
      this.advance(move.elapsed_ms)
      if (!this.act(move)) break
    }
    this.advance(until)
    this.effects.length = 0
  }

  advance(until: number): void {
    while (!this.finished && this.elapsed + TICK <= until) {
      const stage = this.stage
      this.elapsed += TICK
      if (this.explodeAt) {
        this.previous.x = this.position.x
        this.previous.y = this.position.y
        for (
          let step = 0;
          step < 4 && this.explodeAt && this.cleared < stage.groups.length;
          step++
        ) {
          this.fly(stage)
        }
        if (
          this.explodeAt &&
          (this.elapsed >= this.explodeAt || this.elapsed === stage.endMs)
        ) {
          this.explode()
        }
      }
      this.checkStage()
    }
  }

  private emit(
    kind: GameEffect['kind'],
    point: Point,
    level = 0,
    points = 0,
    delay = 0
  ): void {
    this.effects.push({
      kind,
      x: point.x,
      y: point.y,
      at: this.elapsed + delay,
      level,
      points,
    })
  }

  private checkStage(): void {
    if (
      this.cleared < this.stage.groups.length &&
      this.elapsed < this.stage.endMs
    ) {
      return
    }
    if (this.explodeAt) this.retireBall()
    this.stageIndex++
    if (!this.finished) {
      this.stageStartedAt = this.elapsed
      this.completed = 0
      this.lit.fill(0)
      this.cleared = 0
      this.emit('stage', { x: WIDTH / 2, y: HEIGHT / 2 }, this.stageIndex)
    }
  }

  private retireBall(): void {
    this.explodeAt = 0
    this.readyAt = this.elapsed + 200
  }

  private explode(): void {
    this.emit('blast', this.ball(), this.radius)
    this.illuminate(this.position, this.radius, false)
    this.retireBall()
  }

  private fly(stage: Stage): void {
    const { position, velocity } = this
    position.x += velocity.x
    position.y += velocity.y
    if (
      position.x < BALL_RADIUS * UNITS ||
      position.x > (WIDTH - BALL_RADIUS) * UNITS
    ) {
      const wall =
        position.x < BALL_RADIUS * UNITS ? BALL_RADIUS : WIDTH - BALL_RADIUS
      position.x = 2 * wall * UNITS - position.x
      velocity.x = -velocity.x
      this.emit('bounce', this.ball())
    }
    if (position.y < BALL_RADIUS * UNITS) {
      position.y = 2 * BALL_RADIUS * UNITS - position.y
      velocity.y = -velocity.y
      this.emit('bounce', this.ball())
    }
    if (position.y > (HEIGHT + BALL_RADIUS) * UNITS) {
      this.retireBall()
      return
    }
    let inside = false
    for (let index = 0; index < stage.portals.length; index++) {
      const portal = stage.portals[index]
      if (!within(portal, position, 29)) continue
      inside = true
      if (!this.insideGate) {
        const exit = stage.portals[index ^ 1]
        this.emit('gate', portal, index >> 1)
        position.x = exit.x * UNITS
        position.y = exit.y * UNITS
        this.previous.x = position.x
        this.previous.y = position.y
        this.emit('gate', exit, index >> 1)
      }
      break
    }
    this.insideGate = inside
    this.illuminate(position, 25, true)
  }

  private illuminate(
    center: Point,
    radius: number,
    direct: boolean,
    delay = 0
  ): void {
    const stage = this.stage
    for (let index = 0; index < stage.groups.length; index++) {
      if (this.completed & (1 << index)) continue
      const stars = stage.groups[index].stars
      for (let star = 0; star < stars.length; star++) {
        if (
          this.lit[index] & (1 << star) ||
          !within(stars[star], center, radius)
        ) {
          continue
        }
        this.lit[index] |= 1 << star
        this.score += stage.value
        if (direct) this.hits++
        this.emit('star', stars[star], index, stage.value, delay)
      }
    }
    for (let index = 0; index < stage.groups.length; index++) {
      if (this.completed & (1 << index) || this.lit[index] !== 31) continue
      this.completed |= 1 << index
      this.cleared++
      this.score += stage.bonus
      const origin = stage.groups[index].center
      this.emit('chain', origin, ++this.chain, stage.bonus, delay)
      this.illuminate(
        { x: origin.x * UNITS, y: origin.y * UNITS },
        85,
        false,
        delay + 80
      )
    }
  }
}
