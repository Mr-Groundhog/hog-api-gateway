/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

export const GAME_KEY_COIN_CAPTURE = 'coin_capture'
export const GAME_KEY_VAULT_DIVE = 'vault_dive'
export const GAME_KEY_STAR_PINBALL = 'star_pinball'

export type GameKey =
  | typeof GAME_KEY_COIN_CAPTURE
  | typeof GAME_KEY_VAULT_DIVE
  | typeof GAME_KEY_STAR_PINBALL

export type GameMovement = {
  elapsed_ms: number
  x: number
  y: number
}

export type GameRound = {
  round_id: string
  game_day: string
  game_key: GameKey
  display_name: string
  status: 1 | 2
  score: number
  reward_cents: number
  quota: number
  sequence: number
  started_at: number
  settled_at: number
  top_up_id: number
}

export type GameStatus<TGame = unknown> = {
  round: GameRound | null
  game?: TGame
  server_time: number
  reward_amount: string
  games: GameKey[]
}

export type PlayerRanking = {
  round_id: string
  display_name: string
  score: number
}
