/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { api, type ApiRequestConfig } from '@/lib/api'
import {
  createServerError,
  getServerErrorStatus,
  requireServerSuccess,
} from '@/lib/server-error-message'

import type { GameKey, GameMovement, GameStatus, PlayerRanking } from './types'

type Response<T> = { success: boolean; message: string; data: T }

const gameHeaders = { 'X-Game-Center': '1' }

export const GAME_STATUS_QUERY_KEY = ['game-center', 'status'] as const

export const gameLeaderboardQueryKey = (gameKey: GameKey) =>
  ['game-center', 'leaderboard', gameKey] as const

async function requestGame<T>(
  url: string,
  config: ApiRequestConfig
): Promise<T> {
  try {
    const response = await api.request<Response<T>>({
      ...config,
      url,
      skipBusinessError: true,
      skipErrorHandler: true,
    })
    if (
      typeof response.data !== 'object' ||
      response.data === null ||
      typeof response.data.success !== 'boolean'
    ) {
      throw createServerError({
        message_key:
          'The game service is unavailable. Update and restart the backend, then retry.',
      })
    }
    const body = requireServerSuccess(response.data)
    if (body.data === undefined) {
      throw createServerError({
        message_key:
          'The game service returned an invalid response. Please retry.',
      })
    }
    return body.data
  } catch (error) {
    if (getServerErrorStatus(error) === 404) {
      throw createServerError({
        message_key:
          'The game service is unavailable. Update and restart the backend, then retry.',
        cause: error,
      })
    }
    throw error
  }
}

export async function getGameStatus<TGame = unknown>(
  signal?: AbortSignal
): Promise<GameStatus<TGame>> {
  return requestGame('/api/games/status', { method: 'GET', signal })
}

export async function getGameLeaderboard(
  gameKey: GameKey,
  signal?: AbortSignal
): Promise<PlayerRanking[]> {
  return requestGame('/api/games/leaderboard', {
    method: 'GET',
    params: { game: gameKey },
    signal,
  })
}

export async function startGame<TGame = unknown>(
  gameKey: GameKey
): Promise<GameStatus<TGame>> {
  return requestGame<GameStatus<TGame>>('/api/games/start', {
    method: 'POST',
    data: { game_key: gameKey },
    headers: gameHeaders,
  })
}

export async function settleGame<TGame = unknown>(
  roundId: string,
  movements: GameMovement[],
  signal: AbortSignal
): Promise<GameStatus<TGame>> {
  return requestGame<GameStatus<TGame>>('/api/games/settle', {
    method: 'POST',
    data: { round_id: roundId, movements },
    headers: gameHeaders,
    signal,
  })
}
