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
  VAULT_DURATION,
  VaultDiveGame,
  type VaultGameView,
  type VaultLayer,
  type VaultServerState,
} from '../game'

function layer(startX: number, startY: number): VaultLayer {
  return {
    loots: [],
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
    hearts: 3,
    finished: false,
    outcome: '',
    notice: '',
    noticeT: 0,
    noticePoints: 0,
  }
}

describe('VaultDiveGame', () => {
  it('records a target only once and submits when the 60 second clock ends', () => {
    const game = new VaultDiveGame()
    game.apply(view(state()), 0)

    game.predict(20, { x: 300, y: 100 })
    game.predict(40, { x: 300, y: 100 })
    game.predict(VAULT_DURATION * 1000, { x: 300, y: 100 })

    expect(game.movements).toEqual([
      { elapsed_ms: 0, x: 300, y: 100 },
      { elapsed_ms: 20_000, x: 300, y: 100 },
      { elapsed_ms: 40_000, x: 300, y: 100 },
    ])
    expect(game.mode).toBe('settling')
  })

  it('advances existing server time without inventing movements', () => {
    const game = new VaultDiveGame()
    game.apply(view(state(), 21_000), 0)

    expect(game.layer).toBe(2)
    expect(game.player.x).toBe(200)
    expect(game.player.y).toBe(200)
    expect(game.movements).toEqual([])
  })

  it('resets the player on automatic layer descent', () => {
    const game = new VaultDiveGame()
    game.apply(view(state()), 0)

    game.predict(20_000, { x: 700, y: 100 })

    expect(game.layer).toBe(2)
    expect(game.player.x).toBe(200)
    expect(game.player.y).toBe(200)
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
