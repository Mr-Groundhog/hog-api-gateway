/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { GAME_KEY_VAULT_DIVE, type GameKey, type GameStatus } from './types'

export type GameCardState = 'available' | 'playing' | 'completed' | 'locked'

export function getGameCardState(
  status: GameStatus,
  gameKey: GameKey
): GameCardState {
  if (!status.round) return 'available'
  if (status.round.game_key !== gameKey) return 'locked'
  return status.round.status === 1 ? 'playing' : 'completed'
}

export function gameRoute(gameKey: GameKey): '/midnight-heist' | '/vault-dive' {
  return gameKey === GAME_KEY_VAULT_DIVE ? '/vault-dive' : '/midnight-heist'
}
