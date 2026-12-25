/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { describe, expect, it } from 'vitest'

import { GAME_KEY_COIN_CAPTURE } from '@/features/games/types'

import { CoinCaptureGame, type GameView, type ServerGame } from '../game'

function state(overrides: Partial<ServerGame> = {}): ServerGame {
  return {
    randomState: 0x6d2b79f5,
    player: { x: 450, y: 270, tx: 600, ty: 270, r: 12, inv: 0 },
    coins: [],
    items: [],
    patrols: [],
    score: 0,
    coinsCollected: 0,
    elapsedMs: 0,
    combo: 0,
    comboUntil: 0,
    magnetT: 0,
    smokeT: 0,
    multT: 0,
    caughtT: 0,
    notice: '',
    noticeT: 0,
    noticePoints: 0,
    spawnAt: 1_000_000,
    itemAt: 1_000_000,
    ...overrides,
  }
}

function view(game: ServerGame): GameView {
  return {
    round: {
      round_id: 'round-1',
      game_day: '2026-12-19',
      game_key: GAME_KEY_COIN_CAPTURE,
      display_name: 'Player',
      status: 1,
      score: 0,
      reward_cents: 0,
      quota: 0,
      sequence: 0,
      started_at: 1_000,
      settled_at: 0,
      top_up_id: 0,
    },
    game,
    server_time: 1_000,
    reward_amount: '0.00',
    games: [GAME_KEY_COIN_CAPTURE],
  }
}

describe('CoinCaptureGame scoring', () => {
  it.each([
    { name: 'no combo', combo: 0, multT: 0, multiplier: 1 },
    { name: 'five combo', combo: 5, multT: 0, multiplier: 1.5 },
    { name: 'ten combo', combo: 10, multT: 0, multiplier: 2 },
    { name: 'twenty combo', combo: 20, multT: 0, multiplier: 3 },
    { name: 'double gem alone', combo: 4, multT: 6, multiplier: 2 },
    { name: 'double gem with five combo', combo: 5, multT: 6, multiplier: 3 },
    { name: 'double gem with ten combo', combo: 10, multT: 6, multiplier: 4 },
    {
      name: 'double gem caps twenty combo',
      combo: 20,
      multT: 6,
      multiplier: 5,
    },
    {
      name: 'double gem caps longer combo',
      combo: 30,
      multT: 6,
      multiplier: 5,
    },
  ])('uses multiplier $multiplier for $name', (test) => {
    const game = new CoinCaptureGame()
    game.apply(view(state({ combo: test.combo, multT: test.multT })), 1_000)
    expect(game.snapshot().multiplier).toBe(test.multiplier)
  })

  it.each([
    { name: 'base points', combo: 0, magnetT: 0, multT: 0, score: 0, want: 60 },
    {
      name: 'magnet adds twenty percent',
      combo: 0,
      magnetT: 4.5,
      multT: 0,
      score: 0,
      want: 72,
    },
    {
      name: 'expired magnet gives no bonus',
      combo: 0,
      magnetT: 0.02,
      multT: 0,
      score: 0,
      want: 60,
    },
    {
      name: 'highest combo stays triple',
      combo: 20,
      magnetT: 0,
      multT: 0,
      score: 0,
      want: 180,
    },
    {
      name: 'double gem preserves lower combo tier',
      combo: 10,
      magnetT: 0,
      multT: 6,
      score: 0,
      want: 240,
    },
    {
      name: 'reaching twenty combo caps double gem',
      combo: 19,
      magnetT: 0,
      multT: 6,
      score: 0,
      want: 300,
    },
    {
      name: 'magnet stacks over capped double gem',
      combo: 20,
      magnetT: 4.5,
      multT: 6,
      score: 0,
      want: 360,
    },
    {
      name: 'expired double gem leaves combo and magnet bonus',
      combo: 20,
      magnetT: 4.5,
      multT: 0.02,
      score: 0,
      want: 216,
    },
    {
      name: 'round score remains capped',
      combo: 20,
      magnetT: 4.5,
      multT: 6,
      score: 9990,
      want: 9999,
    },
  ])('finishes with $want points when $name', (test) => {
    const game = new CoinCaptureGame()
    game.apply(
      view(
        state({
          combo: test.combo,
          comboUntil: 2500,
          magnetT: test.magnetT,
          multT: test.multT,
          score: test.score,
          coins: [
            { x: 470, y: 270, value: 1, r: 9, phase: 0, alive: true },
            { x: 465, y: 270, value: 3, r: 12, phase: 0, alive: true },
          ],
        })
      ),
      1_000
    )
    game.predict(51_000, { x: 600, y: 270 })
    expect(game.snapshot().coinsCollected).toBe(2)
    expect(game.snapshot().score).toBe(test.want)
  })
})

describe('CoinCaptureGame magnet', () => {
  it.each([
    {
      name: 'pulls coins inside 80 pixels',
      distance: 79,
      magnetT: 4.5,
      collected: 1,
      score: 12,
    },
    {
      name: 'does not pull coins at 80 pixels',
      distance: 80,
      magnetT: 4.5,
      collected: 0,
      score: 0,
    },
    {
      name: 'expired magnet cannot pull coins',
      distance: 79,
      magnetT: 0.02,
      collected: 0,
      score: 0,
    },
  ])('$name', (test) => {
    const game = new CoinCaptureGame()
    const target = { x: 450, y: 270 }
    game.apply(
      view(
        state({
          player: { ...target, tx: target.x, ty: target.y, r: 12, inv: 0 },
          magnetT: test.magnetT,
          coins: [
            {
              x: target.x + test.distance,
              y: target.y,
              value: 1,
              r: 9,
              phase: 0,
              alive: true,
            },
          ],
        })
      ),
      1_000
    )
    game.predict(1_400, target)
    expect(game.snapshot().coinsCollected).toBe(test.collected)
    expect(game.snapshot().score).toBe(test.score)
  })

  it('activates a picked magnet for four and a half seconds', () => {
    const game = new CoinCaptureGame()
    const target = { x: 450, y: 270 }
    game.apply(
      view(
        state({
          player: { ...target, tx: target.x, ty: target.y, r: 12, inv: 0 },
          items: [
            {
              ...target,
              r: 12,
              type: 'magnet',
              phase: 0,
              life: 10,
              gone: false,
            },
          ],
        })
      ),
      1_000
    )
    game.predict(1_020, target)
    expect(game.items).toHaveLength(0)
    expect(game.magnetT).toBe(4.5)
    game.predict(5_500, target)
    expect(game.snapshot().status).toBe('magnet')
    game.predict(5_560, target)
    expect(game.snapshot().status).toBe('safe')
  })
})
