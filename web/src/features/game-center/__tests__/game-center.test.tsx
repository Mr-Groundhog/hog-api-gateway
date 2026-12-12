/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_VAULT_DIVE,
  type GameRound,
  type GameStatus,
} from '@/features/games/types'

import { GameCenter } from '..'

const apiMocks = vi.hoisted(() => ({
  getGameStatus: vi.fn(),
  startGame: vi.fn(),
}))
const navigation = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@/features/games/api', () => ({
  GAME_STATUS_QUERY_KEY: ['game-center', 'status'],
  getGameStatus: apiMocks.getGameStatus,
  startGame: apiMocks.startGame,
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigation.navigate,
  }
})

function round(
  gameKey: typeof GAME_KEY_COIN_CAPTURE | typeof GAME_KEY_VAULT_DIVE,
  status: 1 | 2
): GameRound {
  return {
    round_id: 'round-1',
    game_day: '2026-12-12',
    game_key: gameKey,
    display_name: 'Player',
    status,
    score: 420,
    reward_cents: 42,
    quota: 21000,
    sequence: 2,
    started_at: 1,
    settled_at: status === 2 ? 2 : 0,
    top_up_id: 0,
  }
}

function status(currentRound: GameRound | null): GameStatus {
  return {
    round: currentRound,
    server_time: 10,
    reward_amount: currentRound ? '0.42' : '0.00',
    games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE],
  }
}

function renderGameCenter() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <GameCenter />
    </QueryClientProvider>
  )
}

describe('Game Center', () => {
  beforeEach(() => {
    apiMocks.getGameStatus.mockReset()
    apiMocks.startGame.mockReset()
    navigation.navigate.mockReset()
  })

  it('opens the daily confirmation and only starts after the player confirms', async () => {
    apiMocks.getGameStatus.mockResolvedValue(status(null))
    apiMocks.startGame.mockResolvedValue(status(round(GAME_KEY_VAULT_DIVE, 1)))
    const user = userEvent.setup()
    renderGameCenter()

    await user.click(
      await screen.findByRole('button', {
        name: 'Choose game: Vault Dive',
      })
    )
    expect(
      screen.getByRole('alertdialog', { name: 'Start today’s game?' })
    ).toBeVisible()
    expect(apiMocks.startGame).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Start game' }))
    await waitFor(() =>
      expect(apiMocks.startGame).toHaveBeenCalledWith(GAME_KEY_VAULT_DIVE)
    )
    await waitFor(() =>
      expect(navigation.navigate).toHaveBeenCalledWith({ to: '/vault-dive' })
    )
  })

  it('continues the selected game and locks the other choice', async () => {
    apiMocks.getGameStatus.mockResolvedValue(
      status(round(GAME_KEY_VAULT_DIVE, 1))
    )
    const user = userEvent.setup()
    renderGameCenter()

    expect(
      await screen.findByRole('button', {
        name: 'Locked until tomorrow: Coin Capture Operation',
      })
    ).toBeDisabled()
    await user.click(
      screen.getByRole('button', { name: 'Continue run: Vault Dive' })
    )
    expect(navigation.navigate).toHaveBeenCalledWith({ to: '/vault-dive' })
  })

  it('shows the settled score and quota for the selected game', async () => {
    apiMocks.getGameStatus.mockResolvedValue(
      status(round(GAME_KEY_COIN_CAPTURE, 2))
    )
    renderGameCenter()

    expect(await screen.findByText('420')).toBeVisible()
    expect(screen.getByText('0.42')).toBeVisible()
    expect(
      screen.getByRole('button', {
        name: 'View result: Coin Capture Operation',
      })
    ).toBeEnabled()
    expect(
      screen.getByRole('button', {
        name: 'Locked until tomorrow: Vault Dive',
      })
    ).toBeDisabled()
  })
})
