/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { describe, expect, it } from 'vitest'

import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameRound,
} from '@/features/games/types'

import {
  VaultDiveGame,
  type VaultGameView,
  type VaultLayer,
  type VaultServerState,
} from '../game'

function layer(startX: number, startY: number): VaultLayer {
  return {
    loots: [],
    items: [],
    patrols: [],
    lasers: [],
    elevator: { x: 800, y: 40, w: 64, h: 64 },
    startX,
    startY,
  }
}

function round(
  status: 1 | 2,
  gameKey: GameKey = GAME_KEY_VAULT_DIVE
): GameRound {
  return {
    round_id: 'round-1',
    game_day: '2026-12-12',
    game_key: gameKey,
    display_name: 'Player',
    status,
    score: 0,
    reward_cents: 0,
    quota: 0,
    sequence: 0,
    started_at: 1_000,
    settled_at: 0,
    top_up_id: 0,
  }
}

function view(game: VaultServerState, serverTime = 1_000): VaultGameView {
  return {
    round: round(1),
    game,
    server_time: serverTime,
    reward_amount: '0.00',
    games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE],
  }
}

function state(): VaultServerState {
  return {
    player: { x: 100, y: 100, tx: 100, ty: 100, r: 12, inv: 0 },
    layers: [layer(100, 100), layer(200, 200), layer(300, 300)],
    layer: 1,
    elapsedMs: 0,
    score: 0,
    hearts: 2,
    shieldT: 0,
    magnetT: 0,
    speedT: 0,
    finished: false,
    outcome: '',
    notice: '',
    noticeT: 0,
    noticePoints: 0,
  }
}

describe('VaultDiveGame', () => {
  it('records a target only once and submits after the final missed elevator', () => {
    const game = new VaultDiveGame()
    game.apply(view(state()), 0)

    game.predict(20, { x: 300, y: 100 })
    game.predict(40, { x: 300, y: 100 })
    game.predict(50_000, { x: 300, y: 100 })

    expect(game.movements).toEqual([{ elapsed_ms: 0, x: 300, y: 100 }])
    expect(game.mode).toBe('settling')
    expect(game.hearts).toBe(0)
  })

  it('advances existing server time without inventing movements', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    serverState.layer = 2
    serverState.elapsedMs = 18_000
    serverState.player = {
      ...serverState.player,
      tx: 250,
      ty: 250,
    }
    game.apply(view(serverState, 18_000), 0)

    expect(game.layer).toBe(2)
    expect(game.player.x).toBe(250)
    expect(game.player.y).toBe(250)
    expect(game.movements).toEqual([])
  })

  it('shows the remaining elevator open time while it is open', () => {
    const game = new VaultDiveGame()
    game.apply(view(state(), 15_000), 0)

    expect(game.snapshot().elevatorOpen).toBe(true)
    expect(game.snapshot().elevatorSeconds).toBe(3)
  })

  it('loses one heart and spawns at the current target after missing the elevator', () => {
    const game = new VaultDiveGame()
    game.apply(view(state()), 0)

    game.predict(17_000, { x: 700, y: 100 })

    expect(game.layer).toBe(2)
    expect(game.hearts).toBe(1)
    expect(game.player.x).toBe(700)
    expect(game.player.y).toBe(100)
  })

  it('advances to the next layer without losing a heart when inside the elevator', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    serverState.player = { ...serverState.player, x: 832, y: 72, tx: 832, ty: 72 }
    game.apply(view(serverState), 0)

    game.predict(17_000, { x: 832, y: 72 })

    expect(game.layer).toBe(2)
    expect(game.hearts).toBe(2)
    expect(game.mode).toBe('playing')
  })

  it('hides treasure until its spawn time', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    serverState.layers[0].loots = [
      {
        x: 100,
        y: 100,
        r: 12,
        value: 20,
        phase: 0,
        spawnAtMs: 1_000,
        collected: false,
      },
    ]
    game.apply(view(serverState), 0)

    game.predict(500, { x: 100, y: 100 })
    expect(game.score).toBe(0)

    game.predict(1_000, { x: 100, y: 100 })
    expect(game.score).toBe(20)
  })

  it('awards each displayed treasure value once as the layers advance', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    const target = { x: 832, y: 72 }
    serverState.player = { ...serverState.player, ...target, tx: 832, ty: 72 }
    for (const [index, value] of [50, 89, 125].entries()) {
      serverState.layers[index].loots = [
        { ...target, r: 12, value, phase: 0, collected: false },
      ]
    }
    game.apply(view(serverState), 0)

    expect(game.layers.map((layer) => layer.loots[0].value)).toEqual([
      50, 134, 250,
    ])
    game.predict(20, target)
    expect(game.score).toBe(50)
    game.predict(17_000, target)
    expect(game.noticePoints).toBe(134)
    expect(game.score).toBe(184)
    game.predict(34_000, target)
    expect(game.noticePoints).toBe(250)
    expect(game.score).toBe(434)
  })

  it('limits an oversized final pickup in an older round to 8,000 points', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    serverState.layer = 3
    serverState.elapsedMs = 49_960
    serverState.score = 7_990
    serverState.layers[2].loots = [
      { x: 100, y: 100, r: 12, value: 300, phase: 0, collected: false },
    ]
    game.apply(view(serverState, 50_960), 0)

    game.predict(20, { x: 100, y: 100 })
    expect(game.score).toBe(8_000)
    expect(game.noticePoints).toBe(10)

    game.predict(40, { x: 100, y: 100 })
    expect(game.snapshot().score).toBe(8_000)
  })

  it('activates a shield when its item is collected', () => {
    const game = new VaultDiveGame()
    const serverState = state()
    serverState.layers[0].items = [
      { x: 100, y: 100, r: 11, type: 'shield', phase: 0, collected: false },
    ]
    game.apply(view(serverState), 0)

    game.predict(20, { x: 100, y: 100 })

    expect(game.shieldT).toBe(8)
  })

  it('locks play when another game owns today’s attempt', () => {
    const game = new VaultDiveGame()
    game.apply(
      {
        ...view(state()),
        round: round(1, GAME_KEY_COIN_CAPTURE),
      },
      0
    )

    expect(game.mode).toBe('locked')
  })

  it('shows the authoritative score after settlement', () => {
    const game = new VaultDiveGame()
    game.apply(
      {
        ...view(state()),
        round: { ...round(2), score: 321 },
      },
      0
    )

    expect(game.mode).toBe('over')
    expect(game.score).toBe(321)
  })
})
