/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import type { GameKey, GameStatus } from './types'

export type GameCardState = 'available' | 'playing' | 'completed' | 'locked'

export function getGameCardState(
  status: GameStatus,
  gameKey: GameKey
): GameCardState {
  if (!status.round) return 'available'
  if (status.round.game_key !== gameKey) return 'locked'
  return status.round.status === 1 ? 'playing' : 'completed'
}

const gameRoutes = {
  coin_capture: '/midnight-heist',
  vault_dive: '/vault-dive',
  star_pinball: '/star-pinball',
} as const satisfies Record<GameKey, string>

export function gameRoute(gameKey: GameKey) {
  return gameRoutes[gameKey]
}
