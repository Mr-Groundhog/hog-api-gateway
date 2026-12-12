/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import {
  VAULT_HEIGHT as H,
  VAULT_WIDTH as W,
  type VaultDiveGame,
  type VaultItem,
  type VaultLaser,
  type VaultPatrol,
} from './game'

const LAYER_PALETTES = [
  { top: '#0d2426', bottom: '#071417', line: '#2a7470', glow: '#58d7c5' },
  { top: '#2a1d0d', bottom: '#120d08', line: '#8c6429', glow: '#f0b35b' },
  { top: '#281026', bottom: '#110911', line: '#8b3c79', glow: '#e879d2' },
] as const

export class VaultRenderer {
  private ctx: CanvasRenderingContext2D
  private backdrops: HTMLCanvasElement[] = []

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx
    for (let layer = 0; layer < 3; layer++) {
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const backdrop = canvas.getContext('2d', { alpha: false })
      if (!backdrop) continue
      this.paintBackground(backdrop, layer)
      this.backdrops.push(canvas)
    }
  }

  private paintBackground(
    ctx: CanvasRenderingContext2D,
    layerIndex: number
  ): void {
    const palette = LAYER_PALETTES[layerIndex]
    const gradient = ctx.createLinearGradient(0, 0, W, H)
    gradient.addColorStop(0, palette.top)
    gradient.addColorStop(0.55, palette.bottom)
    gradient.addColorStop(1, '#050809')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)

    ctx.strokeStyle = `${palette.line}22`
    ctx.lineWidth = 1
    for (let x = 18; x < W; x += 36) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, H)
      ctx.stroke()
    }
    for (let y = 18; y < H; y += 36) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(W, y)
      ctx.stroke()
    }

    ctx.fillStyle = 'rgba(0,0,0,.24)'
    ctx.fillRect(0, 0, 46, H)
    ctx.fillRect(W - 46, 0, 46, H)
    ctx.strokeStyle = `${palette.line}66`
    ctx.lineWidth = 2
    ctx.strokeRect(13, 13, W - 26, H - 26)

    for (let row = 0; row < 5; row++) {
      for (const side of [0, 1]) {
        const x = side === 0 ? 22 : W - 40
        const y = 58 + row * 88
        ctx.fillStyle = 'rgba(0,0,0,.28)'
        ctx.fillRect(x, y, 18, 56)
        ctx.strokeStyle = `${palette.line}55`
        ctx.strokeRect(x, y, 18, 56)
        ctx.fillStyle = `${palette.glow}66`
        ctx.fillRect(x + 7, y + 9, 4, 4)
      }
    }

    ctx.strokeStyle = `${palette.line}33`
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(52, 0)
    ctx.lineTo(52, 72)
    ctx.lineTo(150, 72)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(W - 52, H)
    ctx.lineTo(W - 52, H - 68)
    ctx.lineTo(W - 160, H - 68)
    ctx.stroke()

    ctx.fillStyle = `${palette.glow}22`
    for (let index = 0; index < 28; index++) {
      const x = (index * 173 + 41) % W
      const y = (index * 97 + 29) % H
      ctx.beginPath()
      ctx.arc(x, y, index % 4 === 0 ? 1.7 : 1, 0, Math.PI * 2)
      ctx.fill()
    }

    const vignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      H * 0.22,
      W / 2,
      H / 2,
      W * 0.68
    )
    vignette.addColorStop(0, 'rgba(0,0,0,0)')
    vignette.addColorStop(1, 'rgba(0,0,0,.46)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, W, H)
  }

  private drawElevator(game: VaultDiveGame): void {
    const ctx = this.ctx
    const layer = game.layers[game.layer - 1]
    if (!layer) return
    const elevator = layer.elevator
    const snapshot = game.snapshot()
    const open = snapshot.elevatorOpen
    ctx.save()
    ctx.translate(elevator.x, elevator.y)
    if (open) {
      ctx.shadowColor = '#ffd66e'
      ctx.shadowBlur = 28
      ctx.strokeStyle = '#ffe39a'
      ctx.lineWidth = 3
      ctx.strokeRect(-4, -4, elevator.w + 8, elevator.h + 8)
    }
    const metal = ctx.createLinearGradient(0, 0, elevator.w, elevator.h)
    metal.addColorStop(0, open ? '#8f7540' : '#343b3b')
    metal.addColorStop(0.5, open ? '#f0cc73' : '#596161')
    metal.addColorStop(1, open ? '#755a2e' : '#242a2a')
    ctx.fillStyle = metal
    ctx.fillRect(0, 0, elevator.w, elevator.h)
    ctx.shadowBlur = 0
    ctx.strokeStyle = open ? '#fff0b4' : '#737b78'
    ctx.lineWidth = 2
    ctx.strokeRect(3, 3, elevator.w - 6, elevator.h - 6)
    ctx.beginPath()
    ctx.moveTo(elevator.w / 2, 8)
    ctx.lineTo(elevator.w / 2, elevator.h - 8)
    ctx.stroke()
    ctx.fillStyle = open ? '#fff4c4' : '#9ca4a1'
    for (const direction of [-1, 1]) {
      const cx = elevator.w / 2 + direction * 12
      ctx.beginPath()
      ctx.moveTo(cx, elevator.h * 0.62)
      ctx.lineTo(cx - 5, elevator.h * 0.5)
      ctx.lineTo(cx + 5, elevator.h * 0.5)
      ctx.closePath()
      ctx.fill()
    }
    if (open) {
      const label = `${snapshot.elevatorSeconds}s`
      ctx.font = 'bold 13px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const width = ctx.measureText(label).width + 12
      const left = elevator.w / 2 - width / 2
      const top = elevator.h + 7
      ctx.fillStyle = 'rgba(5,8,9,.82)'
      ctx.fillRect(left, top, width, 18)
      ctx.strokeStyle = '#ffd66e'
      ctx.lineWidth = 1
      ctx.strokeRect(left, top, width, 18)
      ctx.fillStyle = '#fff4c4'
      ctx.fillText(label, elevator.w / 2, top + 9)
    }
    ctx.restore()
  }

  private drawItem(item: VaultItem, seconds: number): void {
    const ctx = this.ctx
    let color = '#ffe36e'
    if (item.type === 'shield') color = '#76d7ff'
    else if (item.type === 'magnet') color = '#ff9d5c'
    const bob = Math.sin(seconds * 3 + item.phase) * 3
    const pulse = 1 + Math.sin(seconds * 5 + item.phase) * 0.08
    ctx.save()
    ctx.translate(item.x, item.y + bob)
    ctx.scale(pulse, pulse)
    ctx.shadowColor = color
    ctx.shadowBlur = 14
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 2
    if (item.type === 'shield') {
      ctx.beginPath()
      for (let index = 0; index < 6; index++) {
        const angle = -Math.PI / 2 + (index * Math.PI) / 3
        const x = Math.cos(angle) * item.r * 0.78
        const y = Math.sin(angle) * item.r * 0.78
        if (index === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.stroke()
      ctx.globalAlpha = 0.18
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.moveTo(0, -item.r * 0.42)
      ctx.lineTo(item.r * 0.34, 0)
      ctx.lineTo(0, item.r * 0.48)
      ctx.lineTo(-item.r * 0.34, 0)
      ctx.closePath()
      ctx.stroke()
    } else if (item.type === 'magnet') {
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(-item.r * 0.5, item.r * 0.55)
      ctx.lineTo(-item.r * 0.5, -item.r * 0.1)
      ctx.quadraticCurveTo(
        -item.r * 0.5,
        -item.r * 0.65,
        0,
        -item.r * 0.65
      )
      ctx.quadraticCurveTo(
        item.r * 0.5,
        -item.r * 0.65,
        item.r * 0.5,
        -item.r * 0.1
      )
      ctx.lineTo(item.r * 0.5, item.r * 0.55)
      ctx.stroke()
      ctx.fillRect(-item.r * 0.62, item.r * 0.38, item.r * 0.24, item.r * 0.32)
      ctx.fillRect(item.r * 0.38, item.r * 0.38, item.r * 0.24, item.r * 0.32)
    } else {
      ctx.beginPath()
      ctx.moveTo(item.r * 0.08, -item.r * 0.78)
      ctx.lineTo(-item.r * 0.46, item.r * 0.08)
      ctx.lineTo(-item.r * 0.04, item.r * 0.08)
      ctx.lineTo(-item.r * 0.16, item.r * 0.82)
      ctx.lineTo(item.r * 0.5, -item.r * 0.14)
      ctx.lineTo(item.r * 0.08, -item.r * 0.14)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  private drawLaser(laser: VaultLaser, seconds: number): void {
    const ctx = this.ctx
    const active = Math.sin(seconds * laser.speed + laser.phase) > 0
    ctx.save()
    ctx.globalAlpha = active ? 1 : 0.22
    if (active) {
      ctx.shadowColor = '#ff554f'
      ctx.shadowBlur = 16
      const glow = ctx.createLinearGradient(
        laser.x,
        laser.y,
        laser.x + laser.w,
        laser.y + laser.h
      )
      glow.addColorStop(0, '#8f1719')
      glow.addColorStop(0.5, '#ff8d79')
      glow.addColorStop(1, '#8f1719')
      ctx.fillStyle = glow
    } else {
      ctx.fillStyle = '#5e282a'
    }
    ctx.fillRect(laser.x, laser.y, laser.w, laser.h)
    ctx.shadowBlur = 0
    const horizontal = laser.w >= laser.h
    ctx.fillStyle = '#bfc4bd'
    if (horizontal) {
      ctx.fillRect(laser.x - 4, laser.y - 4, 8, laser.h + 8)
      ctx.fillRect(laser.x + laser.w - 4, laser.y - 4, 8, laser.h + 8)
    } else {
      ctx.fillRect(laser.x - 4, laser.y - 4, laser.w + 8, 8)
      ctx.fillRect(laser.x - 4, laser.y + laser.h - 4, laser.w + 8, 8)
    }
    ctx.restore()
  }

  private drawPatrol(patrol: VaultPatrol, seconds: number): void {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(patrol.x, patrol.y)
    const sweep = Math.sin(seconds * 2.4 + patrol.phase) * 0.55
    ctx.rotate(sweep)
    const cone = ctx.createLinearGradient(0, 0, 95, 0)
    cone.addColorStop(0, 'rgba(255,88,76,.28)')
    cone.addColorStop(1, 'rgba(255,88,76,0)')
    ctx.fillStyle = cone
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(94, -38)
    ctx.lineTo(94, 38)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#ff776c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, patrol.r + 3, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#2a1718'
    ctx.beginPath()
    ctx.arc(0, 0, patrol.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.rotate(-sweep * 2)
    ctx.fillStyle = '#ff5d54'
    ctx.shadowColor = '#ff4c45'
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private drawLoot(
    loot: VaultDiveGame['layers'][number]['loots'][number],
    seconds: number,
    layer: number
  ): void {
    const ctx = this.ctx
    const palette = LAYER_PALETTES[layer - 1]
    const bob = Math.sin(seconds * 3 + loot.phase) * 3
    const pulse = 1 + Math.sin(seconds * 4 + loot.phase) * 0.08
    ctx.save()
    ctx.translate(loot.x, loot.y + bob)
    ctx.scale(pulse, pulse)
    ctx.rotate(Math.PI / 4)
    ctx.shadowColor = palette.glow
    ctx.shadowBlur = 15
    ctx.fillStyle = palette.glow
    ctx.globalAlpha = 0.9
    ctx.fillRect(-loot.r * 0.7, -loot.r * 0.7, loot.r * 1.4, loot.r * 1.4)
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
    ctx.fillStyle = '#f8fff9'
    ctx.fillRect(-loot.r * 0.38, -loot.r * 0.38, loot.r * 0.33, loot.r * 0.33)
    ctx.rotate(-Math.PI / 4)
    ctx.fillStyle = '#081111'
    ctx.font = 'bold 9px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(loot.value), 0, 1)
    ctx.restore()
  }

  private drawPlayer(game: VaultDiveGame): void {
    const ctx = this.ctx
    const player = game.visualPlayer
    const pulse = 1 + Math.sin(game.elapsed * 8) * 0.06
    ctx.save()
    ctx.translate(player.x, player.y)
    ctx.strokeStyle = 'rgba(255,214,110,.26)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(0, 0, player.r + 9 + Math.sin(game.elapsed * 3) * 2, 0, Math.PI * 2)
    ctx.stroke()
    if (game.shieldT > 0) {
      ctx.strokeStyle = 'rgba(118,215,255,.9)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, 0, player.r + 6, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (game.magnetT > 0) {
      ctx.strokeStyle = 'rgba(255,157,92,.75)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([3, 4])
      ctx.beginPath()
      ctx.arc(0, 0, player.r + 14, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (game.speedT > 0) {
      ctx.strokeStyle = 'rgba(255,227,110,.85)'
      ctx.lineWidth = 2
      for (const offset of [-5, 5]) {
        ctx.beginPath()
        ctx.moveTo(offset, player.r + 5)
        ctx.lineTo(offset, player.r + 13)
        ctx.stroke()
      }
    }
    ctx.scale(pulse, pulse)
    ctx.shadowColor = '#ffd66e'
    ctx.shadowBlur = player.inv > 0 ? 18 : 9
    ctx.fillStyle = player.inv > 0 ? '#fff2bf' : '#e9d18a'
    ctx.beginPath()
    ctx.arc(0, 0, player.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = '#202725'
    ctx.beginPath()
    ctx.arc(0, 0, player.r * 0.72, Math.PI * 1.05, Math.PI * 1.95)
    ctx.fill()
    ctx.fillStyle = '#f7fbef'
    ctx.beginPath()
    ctx.arc(-3.2, -1.5, 1.7, 0, Math.PI * 2)
    ctx.arc(3.2, -1.5, 1.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#101514'
    ctx.beginPath()
    ctx.arc(-3.2, -1.2, 0.7, 0, Math.PI * 2)
    ctx.arc(3.2, -1.2, 0.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  draw(game: VaultDiveGame, notice: string): void {
    const ctx = this.ctx
    const backdrop = this.backdrops[game.layer - 1]
    if (backdrop) ctx.drawImage(backdrop, 0, 0)
    if (!game.layers.length) {
      ctx.fillStyle = '#091113'
      ctx.fillRect(0, 0, W, H)
      return
    }
    const layer = game.layers[game.layer - 1]
    const seconds = game.elapsed
    for (const laser of layer.lasers) this.drawLaser(laser, seconds)
    this.drawElevator(game)
    for (const loot of layer.loots) {
      if (!loot.collected && seconds * 1000 >= (loot.spawnAtMs ?? 0)) {
        this.drawLoot(loot, seconds, game.layer)
      }
    }
    for (const item of layer.items) {
      if (!item.collected && seconds * 1000 >= (item.spawnAtMs ?? 0)) {
        this.drawItem(item, seconds)
      }
    }
    for (const patrol of layer.patrols) this.drawPatrol(patrol, seconds)
    for (const particle of game.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.max))
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    this.drawPlayer(game)
    if (game.noticeT > 0) {
      ctx.globalAlpha = Math.max(0, Math.min(1, game.noticeT / 0.3))
      ctx.fillStyle = '#fff2ba'
      ctx.font = 'bold 17px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(notice, game.visualPlayer.x, game.visualPlayer.y - 28)
      ctx.globalAlpha = 1
    }
  }
}
