/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { describe, expect, it } from 'vitest'

import { gameRoute, getGameCardState } from '@/features/games/availability'
import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_STAR_PINBALL,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameRound,
  type GameStatus,
} from '@/features/games/types'

function status(round: GameRound | null): GameStatus {
  return {
    round,
    server_time: 1,
    reward_amount: '0.00',
    games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE, GAME_KEY_STAR_PINBALL],
  }
}

function round(gameKey: GameKey, roundStatus: 1 | 2): GameRound {
  return {
    round_id: 'round-1',
    game_day: '2026-12-12',
    game_key: gameKey,
    display_name: 'Player',
    status: roundStatus,
    score: 100,
    reward_cents: 10,
    quota: 1,
    sequence: 0,
    started_at: 1,
    settled_at: 2,
    top_up_id: 0,
  }
}

describe('daily game availability', () => {
  it('makes all three games available before a choice is made', () => {
    const current = status(null)
    expect(getGameCardState(current, GAME_KEY_COIN_CAPTURE)).toBe('available')
    expect(getGameCardState(current, GAME_KEY_VAULT_DIVE)).toBe('available')
    expect(getGameCardState(current, GAME_KEY_STAR_PINBALL)).toBe('available')
  })

  it('allows only the selected game to continue', () => {
    const current = status(round(GAME_KEY_VAULT_DIVE, 1))
    expect(getGameCardState(current, GAME_KEY_VAULT_DIVE)).toBe('playing')
    expect(getGameCardState(current, GAME_KEY_COIN_CAPTURE)).toBe('locked')
  })

  it('keeps the other game locked after settlement', () => {
    const current = status(round(GAME_KEY_COIN_CAPTURE, 2))
    expect(getGameCardState(current, GAME_KEY_COIN_CAPTURE)).toBe('completed')
    expect(getGameCardState(current, GAME_KEY_VAULT_DIVE)).toBe('locked')
    expect(getGameCardState(current, GAME_KEY_STAR_PINBALL)).toBe('locked')
  })

  it('maps each game to its playable route', () => {
    expect(gameRoute(GAME_KEY_COIN_CAPTURE)).toBe('/midnight-heist')
    expect(gameRoute(GAME_KEY_VAULT_DIVE)).toBe('/vault-dive')
    expect(gameRoute(GAME_KEY_STAR_PINBALL)).toBe('/star-pinball')
  })
})
