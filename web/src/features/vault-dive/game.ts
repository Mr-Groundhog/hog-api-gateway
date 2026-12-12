/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import {
  GAME_KEY_VAULT_DIVE,
  type GameMovement,
  type GameStatus,
} from '@/features/games/types'

export const VAULT_WIDTH = 900
export const VAULT_HEIGHT = 540
export const VAULT_DURATION = 50
export const VAULT_MAX_SCORE = 9999
export const VAULT_LAYER_COUNT = 3
export const VAULT_LAYER_ENDS_MS = [17_000, 34_000, 50_000] as const
export const VAULT_ELEVATOR_WINDOW_MS = 5_000
export const VAULT_STARTING_HEARTS = 2

const MAX_LOOT_SCORE = 8_000
const STEP_MS = 20
const PLAYER_RADIUS = 12
const PLAYER_SPEED = 480
const HIT_INVULNERABLE = 1.2
const SHIELD_DURATION = 8
const MAGNET_DURATION = 6
const SPEED_DURATION = 6
const SPEED_BOOST = 1.6
const MAGNET_RADIUS = 140
const MAGNET_PULL = 260

export type VaultPlayer = {
  x: number
  y: number
  tx: number
  ty: number
  r: number
  inv: number
}

export type VaultLoot = {
  x: number
  y: number
  r: number
  value: number
  phase: number
  spawnAtMs?: number
  collected: boolean
}

export type VaultItem = {
  x: number
  y: number
  r: number
  type: 'shield' | 'magnet' | 'speed'
  phase: number
  spawnAtMs?: number
  collected: boolean
}

export type VaultPatrol = {
  x: number
  y: number
  r: number
  axis: 'x' | 'y'
  center: number
  range: number
  speed: number
  phase: number
}

export type VaultLaser = {
  x: number
  y: number
  w: number
  h: number
  speed: number
  phase: number
}

export type VaultElevator = {
  x: number
  y: number
  w: number
  h: number
}

export type VaultLayer = {
  loots: VaultLoot[]
  items: VaultItem[]
  patrols: VaultPatrol[]
  lasers: VaultLaser[]
  elevator: VaultElevator
  startX: number
  startY: number
}

export type VaultServerState = {
  player: VaultPlayer
  layers: VaultLayer[]
  layer: number
  elapsedMs: number
  score: number
  hearts: number
  shieldT: number
  magnetT: number
  speedT: number
  finished: boolean
  outcome: '' | 'escaped' | 'time' | 'caught' | 'missed'
  notice: string
  noticeT: number
  noticePoints: number
}

export type VaultGameView = GameStatus<VaultServerState>

export type VaultParticle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  r: number
  color: string
}

export type VaultSnapshot = {
  mode: 'ready' | 'playing' | 'settling' | 'over' | 'locked'
  score: number
  seconds: number
  hearts: number
  layer: number
  elevatorOpen: boolean
  elevatorSeconds: number
  outcome: VaultServerState['outcome'] | ''
}

/** Local replay mirroring pkg/vaultdive; the server remains authoritative. */
export class VaultDiveGame {
  mode: VaultSnapshot['mode'] = 'ready'
  player: VaultPlayer = this.basePlayer()
  visualPlayer: VaultPlayer = this.basePlayer()
  layers: VaultLayer[] = []
  layer = 1
  score = 0
  hearts = VAULT_STARTING_HEARTS
  shieldT = 0
  magnetT = 0
  speedT = 0
  elapsed = 0
  fixedElapsed = 0
  finished = false
  outcome: VaultServerState['outcome'] | '' = ''
  notice = ''
  noticeT = 0
  noticePoints = 0
  particles: VaultParticle[] = []
  movements: GameMovement[] = []
  private clockAt = 0
  private lastFrame = 0
  private clockElapsed = 0
  private previousPlayer = { x: 70, y: 270 }

  private basePlayer(): VaultPlayer {
    return {
      x: 70,
      y: 270,
      tx: 70,
      ty: 270,
      r: PLAYER_RADIUS,
      inv: 0,
    }
  }

  apply(
    view: VaultGameView,
    now: number,
    resumedMovements: GameMovement[] = []
  ): void {
    this.clockAt = this.lastFrame = now
    if (!view.round) {
      this.mode = 'ready'
      return
    }
    if (view.round.game_key !== GAME_KEY_VAULT_DIVE) {
      this.mode = 'locked'
      return
    }
    if (view.round.status === 2) {
      this.mode = 'over'
      this.score = view.round.score
      this.elapsed = VAULT_DURATION
      this.fixedElapsed = VAULT_DURATION * 1000
      this.finished = true
      return
    }
    const state = view.game
    if (!state) return
    this.mode = 'playing'
    this.layers = state.layers.map((layer, index) => ({
      ...layer,
      loots: layer.loots.map((loot) => ({
        ...loot,
        value: Math.round(loot.value * this.layerMultiplier(index + 1)),
      })),
      items: (layer.items ?? []).map((item) => ({ ...item })),
      patrols: layer.patrols.map((patrol) => ({ ...patrol })),
      lasers: layer.lasers.map((laser) => ({ ...laser })),
      elevator: { ...layer.elevator },
    }))
    this.player = { ...state.player }
    this.visualPlayer = { ...state.player }
    this.previousPlayer = { x: state.player.x, y: state.player.y }
    this.layer = state.layer
    this.fixedElapsed = state.elapsedMs
    this.score = state.score
    this.hearts = state.hearts
    this.shieldT = state.shieldT ?? 0
    this.magnetT = state.magnetT ?? 0
    this.speedT = state.speedT ?? 0
    this.finished = state.finished
    this.outcome = state.outcome
    this.notice = state.notice
    this.noticeT = state.noticeT
    this.noticePoints = state.noticePoints
    this.particles = []
    this.clockElapsed = Math.min(
      VAULT_DURATION * 1000,
      Math.max(0, view.server_time - view.round.started_at)
    )
    this.movements = this.validResumeMovements(
      resumedMovements,
      this.clockElapsed
    )
    let target = { x: this.player.tx, y: this.player.ty }
    for (const movement of this.movements) {
      this.advance(movement.elapsed_ms, target, false)
      if (this.finished) break
      target = { x: movement.x, y: movement.y }
      this.player.tx = target.x
      this.player.ty = target.y
    }
    if (!this.finished) this.advance(this.clockElapsed, target, false)
    this.elapsed = Math.max(this.clockElapsed, this.fixedElapsed) / 1000
    this.visualPlayer = { ...this.player }
    if (this.finished || this.elapsed >= VAULT_DURATION) {
      this.mode = 'settling'
    }
  }

  setTarget(x: number, y: number): void {
    this.player.tx = Math.max(27, Math.min(VAULT_WIDTH - 27, x))
    this.player.ty = Math.max(27, Math.min(VAULT_HEIGHT - 27, y))
  }

  predict(now: number, target: { x: number; y: number }): void {
    if (this.mode !== 'playing') return
    const dt = Math.min(0.04, Math.max(0, (now - this.lastFrame) / 1000))
    this.lastFrame = now
    const elapsedMS = Math.min(
      VAULT_DURATION * 1000,
      this.clockElapsed + Math.max(0, now - this.clockAt)
    )
    this.advance(elapsedMS, target, true)
    this.elapsed = elapsedMS / 1000
    const alpha = Math.max(
      0,
      Math.min(1, (elapsedMS - this.fixedElapsed) / STEP_MS)
    )
    this.visualPlayer = {
      ...this.player,
      x:
        this.previousPlayer.x + (this.player.x - this.previousPlayer.x) * alpha,
      y:
        this.previousPlayer.y + (this.player.y - this.previousPlayer.y) * alpha,
    }
    this.updateParticles(dt)
    if (this.finished || this.elapsed >= VAULT_DURATION) {
      this.visualPlayer = { ...this.player }
      this.mode = 'settling'
    }
  }

  snapshot(): VaultSnapshot {
    return {
      mode: this.mode,
      score: this.score,
      seconds: Math.ceil(VAULT_DURATION - this.elapsed),
      hearts: this.hearts,
      layer: this.layer,
      elevatorOpen: this.elevatorOpen(),
      elevatorSeconds: this.elevatorSeconds(),
      outcome: this.outcome,
    }
  }

  private advance(
    elapsedMS: number,
    target: { x: number; y: number },
    record: boolean
  ): void {
    const limit = Math.min(VAULT_DURATION * 1000, Math.max(0, elapsedMS))
    const nextTarget = {
      x: Math.max(27, Math.min(VAULT_WIDTH - 27, target.x)),
      y: Math.max(27, Math.min(VAULT_HEIGHT - 27, target.y)),
    }
    while (!this.finished && this.fixedElapsed + STEP_MS <= limit) {
      if (nextTarget.x !== this.player.tx || nextTarget.y !== this.player.ty) {
        if (record) {
          this.movements.push({
            elapsed_ms: this.fixedElapsed,
            x: nextTarget.x,
            y: nextTarget.y,
          })
        }
        this.player.tx = nextTarget.x
        this.player.ty = nextTarget.y
      }
      this.previousPlayer = { x: this.player.x, y: this.player.y }
      this.fixedElapsed += STEP_MS
      this.step()
    }
  }

  private validResumeMovements(
    movements: GameMovement[],
    untilMS: number
  ): GameMovement[] {
    const valid: GameMovement[] = []
    let previous = -1
    for (const movement of movements) {
      if (
        !movement ||
        typeof movement !== 'object' ||
        !Number.isFinite(movement.elapsed_ms) ||
        !Number.isInteger(movement.elapsed_ms) ||
        movement.elapsed_ms <= previous ||
        movement.elapsed_ms < 0 ||
        movement.elapsed_ms >= VAULT_DURATION * 1000 ||
        movement.elapsed_ms % STEP_MS !== 0 ||
        !Number.isFinite(movement.x) ||
        !Number.isFinite(movement.y) ||
        movement.x < 27 ||
        movement.x > VAULT_WIDTH - 27 ||
        movement.y < 27 ||
        movement.y > VAULT_HEIGHT - 27
      ) {
        return []
      }
      if (movement.elapsed_ms > untilMS) break
      valid.push({ ...movement })
      previous = movement.elapsed_ms
    }
    return valid
  }

  private step(): void {
    const dt = STEP_MS / 1000
    this.player.inv = Math.max(0, this.player.inv - dt)
    this.shieldT = Math.max(0, this.shieldT - dt)
    this.magnetT = Math.max(0, this.magnetT - dt)
    this.speedT = Math.max(0, this.speedT - dt)
    this.noticeT = Math.max(0, this.noticeT - dt)

    const dx = this.player.tx - this.player.x
    const dy = this.player.ty - this.player.y
    const distance = Math.hypot(dx, dy)
    if (distance > 1) {
      const speed = this.speedT > 0 ? PLAYER_SPEED * SPEED_BOOST : PLAYER_SPEED
      const travel = Math.min(distance, speed * dt)
      this.player.x += (dx / distance) * travel
      this.player.y += (dy / distance) * travel
    }

    const currentLayer = this.layers[this.layer - 1]
    if (currentLayer && this.fixedElapsed >= this.elevatorEnd()) {
      const inside = this.circleIntersectsElevator(
        this.player,
        currentLayer.elevator
      )
      if (this.layer >= VAULT_LAYER_COUNT) {
        this.finished = true
        if (inside) {
          this.outcome = 'escaped'
          this.notice = 'escaped'
          this.pop(this.player.x, this.player.y, '#ffd66e', 28)
        } else {
          this.outcome = 'missed'
          this.notice = 'missed'
        }
        this.noticeT = 1.4
        return
      }
      if (inside) {
        this.layer += 1
        this.respawnAtTarget()
        this.notice = 'layer'
        this.noticePoints = this.layer
        this.noticeT = 1.2
      } else if (this.hearts > 1) {
        this.hearts -= 1
        this.layer += 1
        this.respawnAtTarget()
        this.notice = 'missed'
        this.noticeT = 1.4
      } else {
        this.hearts = 0
        this.finished = true
        this.outcome = 'missed'
        this.notice = 'missed'
        this.noticeT = 1.4
        return
      }
    }

    const layer = this.layers[this.layer - 1]
    if (!layer) return
    const seconds = this.fixedElapsed / 1000
    for (const patrol of layer.patrols) {
      const wave = Math.sin(seconds * patrol.speed + patrol.phase)
      if (patrol.axis === 'x') {
        patrol.x = patrol.center + wave * patrol.range
      } else {
        patrol.y = patrol.center + wave * patrol.range
      }
    }

    for (const loot of layer.loots) {
      if (loot.collected || this.fixedElapsed < (loot.spawnAtMs ?? 0)) {
        continue
      }
      if (this.magnetT > 0) {
        const pullX = this.player.x - loot.x
        const pullY = this.player.y - loot.y
        const proximity = Math.hypot(pullX, pullY)
        if (proximity > 0 && proximity < MAGNET_RADIUS) {
          const travel = Math.min(proximity, MAGNET_PULL * dt)
          loot.x += (pullX / proximity) * travel
          loot.y += (pullY / proximity) * travel
        }
      }
      if (
        Math.hypot(loot.x - this.player.x, loot.y - this.player.y) >=
        this.player.r + loot.r
      ) {
        continue
      }
      loot.collected = true
      const previous = this.score
      this.score = Math.min(MAX_LOOT_SCORE, this.score + loot.value)
      this.noticePoints = this.score - previous
      this.notice = 'loot'
      this.noticeT = 0.8
      this.pop(loot.x, loot.y, this.layerColor(), 10)
    }

    for (const item of layer.items) {
      if (item.collected || this.fixedElapsed < (item.spawnAtMs ?? 0)) {
        continue
      }
      if (
        Math.hypot(item.x - this.player.x, item.y - this.player.y) >=
        this.player.r + item.r
      ) {
        continue
      }
      item.collected = true
      if (item.type === 'shield') this.shieldT = SHIELD_DURATION
      else if (item.type === 'magnet') this.magnetT = MAGNET_DURATION
      else if (item.type === 'speed') this.speedT = SPEED_DURATION
      this.notice = item.type
      this.noticeT = 0.9
      this.pop(item.x, item.y, this.itemColor(item.type), 12)
    }

    if (this.player.inv <= 0) {
      for (const patrol of layer.patrols) {
        if (
          Math.hypot(patrol.x - this.player.x, patrol.y - this.player.y) <
          patrol.r + this.player.r
        ) {
          this.takeHit()
          break
        }
      }
    }
    if (!this.finished && this.player.inv <= 0) {
      for (const laser of layer.lasers) {
        if (!this.laserActive(laser, seconds)) continue
        if (this.circleIntersectsRect(this.player.x, this.player.y, laser)) {
          this.takeHit()
          break
        }
      }
    }
    if (this.finished) return
  }

  private takeHit(): void {
    if (this.player.inv > 0) return
    if (this.shieldT > 0) {
      this.shieldT = 0
      this.player.inv = HIT_INVULNERABLE
      this.notice = 'shielded'
      this.noticeT = 1
      this.pop(this.player.x, this.player.y, '#76d7ff', 18)
      return
    }
    this.hearts--
    this.player.inv = HIT_INVULNERABLE
    this.notice = 'hit'
    this.noticeT = 1
    this.pop(this.player.x, this.player.y, '#ff7b72', 16)
    if (this.hearts <= 0) {
      this.hearts = 0
      this.finished = true
      this.outcome = 'caught'
      this.notice = 'caught'
      this.noticeT = 1.2
    }
  }

  private respawnAtTarget(): void {
    const x = Math.max(27, Math.min(VAULT_WIDTH - 27, this.player.tx))
    const y = Math.max(27, Math.min(VAULT_HEIGHT - 27, this.player.ty))
    this.player = {
      x,
      y,
      tx: x,
      ty: y,
      r: PLAYER_RADIUS,
      inv: 0,
    }
    this.previousPlayer = { x, y }
  }

  private elevatorOpen(): boolean {
    const layerEnd = this.elevatorEnd()
    return (
      this.fixedElapsed >= layerEnd - VAULT_ELEVATOR_WINDOW_MS &&
      this.fixedElapsed < layerEnd
    )
  }

  private elevatorSeconds(): number {
    if (!this.elevatorOpen()) return 0
    return Math.max(
      0,
      Math.ceil((this.elevatorEnd() - this.fixedElapsed) / 1000)
    )
  }

  private elevatorEnd(): number {
    return VAULT_LAYER_ENDS_MS[this.layer - 1] ?? VAULT_DURATION * 1000
  }

  private layerMultiplier(layer: number): number {
    if (layer === 2) return 1.5
    if (layer === 3) return 2
    return 1
  }

  private layerColor(): string {
    if (this.layer === 2) return '#f0b35b'
    if (this.layer === 3) return '#e879d2'
    return '#58d7c5'
  }

  private itemColor(type: VaultItem['type']): string {
    if (type === 'shield') return '#76d7ff'
    if (type === 'magnet') return '#ff9d5c'
    return '#ffe36e'
  }

  private laserActive(laser: VaultLaser, seconds: number): boolean {
    return Math.sin(seconds * laser.speed + laser.phase) > 0
  }

  private circleIntersectsRect(
    x: number,
    y: number,
    laser: VaultLaser
  ): boolean {
    const closestX = Math.max(laser.x, Math.min(laser.x + laser.w, x))
    const closestY = Math.max(laser.y, Math.min(laser.y + laser.h, y))
    return Math.hypot(x - closestX, y - closestY) < this.player.r
  }

  private circleIntersectsElevator(
    player: VaultPlayer,
    elevator: VaultElevator
  ): boolean {
    const closestX = Math.max(
      elevator.x,
      Math.min(elevator.x + elevator.w, player.x)
    )
    const closestY = Math.max(
      elevator.y,
      Math.min(elevator.y + elevator.h, player.y)
    )
    return Math.hypot(player.x - closestX, player.y - closestY) < player.r
  }

  private pop(x: number, y: number, color: string, count: number): void {
    const limit = Math.min(count, 120 - this.particles.length)
    for (let index = 0; index < limit; index++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 25 + Math.random() * 90
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.3 + Math.random() * 0.45,
        max: 0.75,
        r: 1.5 + Math.random() * 2,
        color,
      })
    }
  }

  private updateParticles(dt: number): void {
    const drag = Math.pow(0.1, dt)
    for (const particle of this.particles) {
      particle.x += particle.vx * dt
      particle.y += particle.vy * dt
      particle.vx *= drag
      particle.vy *= drag
      particle.life -= dt
    }
    this.particles = this.particles.filter((particle) => particle.life > 0)
  }
}
