/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_STAR_PINBALL,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameRound,
  type GameStatus,
} from '@/features/games/types'

import { GameCenter } from '..'

const apiMocks = vi.hoisted(() => ({
  getGameStatus: vi.fn(),
  getGameLeaderboard: vi.fn(),
}))
const navigation = vi.hoisted(() => ({ navigate: vi.fn() }))
const originalGetAnimations = Object.getOwnPropertyDescriptor(
  Element.prototype,
  'getAnimations'
)

vi.mock('@/features/games/api', async (original) => ({
  ...(await original<typeof import('@/features/games/api')>()),
  getGameStatus: apiMocks.getGameStatus,
  getGameLeaderboard: apiMocks.getGameLeaderboard,
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigation.navigate,
  }
})

function round(gameKey: GameKey, status: 1 | 2): GameRound {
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
    games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE, GAME_KEY_STAR_PINBALL],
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
    // jsdom does not implement the animation API used by Base UI scroll areas.
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    apiMocks.getGameStatus.mockReset()
    apiMocks.getGameLeaderboard.mockReset()
    navigation.navigate.mockReset()
  })

  afterEach(() => {
    if (originalGetAnimations) {
      Object.defineProperty(
        Element.prototype,
        'getAnimations',
        originalGetAnimations
      )
    } else {
      Reflect.deleteProperty(Element.prototype, 'getAnimations')
    }
    vi.unstubAllGlobals()
  })

  it('loads separate daily top 20 lists with medals only when the Hall of Fame opens', async () => {
    apiMocks.getGameStatus.mockResolvedValue(status(null))
    apiMocks.getGameLeaderboard.mockImplementation(async (gameKey: GameKey) =>
      Array.from({ length: 21 }, (_, index) => ({
        round_id: `${gameKey}-${index}`,
        display_name: `${gameKey} player ${index + 1}`,
        score: 8000 - index,
      }))
    )
    const user = userEvent.setup()
    renderGameCenter()
    const games = screen.getByRole('tab', { name: 'Game Center' })
    expect(games).toHaveAttribute('aria-selected', 'true')
    expect(
      await screen.findByRole('list', { name: 'Game Center' })
    ).toBeVisible()
    expect(apiMocks.getGameLeaderboard).not.toHaveBeenCalled()

    const rankings = screen.getByRole('tab', { name: 'Hall of Fame' })
    await user.click(rankings)
    expect(rankings).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('list', { name: 'Game Center' })).toBeNull()
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    for (const [name, gameKey] of [
      ['Coin Capture Operation', GAME_KEY_COIN_CAPTURE],
      ['Vault Dive', GAME_KEY_VAULT_DIVE],
      ['Star Pinball', GAME_KEY_STAR_PINBALL],
    ]) {
      const card = await screen.findByRole('region', { name })
      expect(card).toHaveClass('h-full', 'min-h-0')
      const board = within(card)
      expect(board.getByText('Today’s top 20')).toBeVisible()
      const scores = board.getByRole('group', { name: 'Player rankings' })
      expect(scores).toHaveClass('min-h-0', 'flex-1')
      const list = await within(scores).findByRole('list')
      const rows = within(list).getAllByRole('listitem')
      expect(rows).toHaveLength(20)
      expect(rows[0]).toHaveTextContent(`${gameKey} player 1`)
      expect(rows[19]).toHaveTextContent(`${gameKey} player 20`)
      expect(board.queryByText(`${gameKey} player 21`)).toBeNull()
      expect(board.getAllByRole('img')).toHaveLength(3)
      for (const [index, medal] of ['Gold', 'Silver', 'Bronze'].entries()) {
        expect(
          within(rows[index]).getByRole('img', { name: `${medal} medal` })
        ).toBeVisible()
      }
    }
    await user.keyboard('{ArrowLeft}{Enter}')
    expect(games).toHaveAttribute('aria-selected', 'true')
    expect(
      await screen.findByRole('list', { name: 'Game Center' })
    ).toBeVisible()
    expect(screen.queryByText('Today’s top 20')).toBeNull()
  })

  it('opens the played game on mobile and identifies the player by round, not name', async () => {
    const media = window.matchMedia
    vi.stubGlobal('matchMedia', (query: string) => ({
      ...media(query),
      matches: query.includes('max-width') || media(query).matches,
    }))
    apiMocks.getGameStatus.mockResolvedValue(
      status(round(GAME_KEY_VAULT_DIVE, 2))
    )
    apiMocks.getGameLeaderboard.mockImplementation(async (gameKey: GameKey) => {
      if (gameKey !== GAME_KEY_VAULT_DIVE) return []
      return [
        { round_id: 'other', display_name: 'Player', score: 600 },
        { round_id: 'round-1', display_name: 'Player', score: 420 },
      ]
    })
    const user = userEvent.setup()
    renderGameCenter()
    await user.click(screen.getByRole('tab', { name: 'Hall of Fame' }))
    expect(
      await screen.findByRole('tab', { name: 'Vault Dive' })
    ).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText('You')).toBeVisible()
    expect(screen.getByRole('listitem', { current: true })).toHaveTextContent(
      '420 points'
    )
    expect(apiMocks.getGameLeaderboard).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('tab', { name: 'Star Pinball' }))
    expect(await screen.findByText('No scores yet')).toBeVisible()
    expect(screen.getByRole('tabpanel', { name: 'Star Pinball' })).toHaveClass(
      'min-h-0',
      'overflow-hidden'
    )
    expect(screen.getByRole('region', { name: 'Star Pinball' })).toHaveClass(
      'h-full',
      'min-h-0'
    )
    expect(screen.queryByRole('region', { name: 'Vault Dive' })).toBeNull()
    expect(screen.queryByText('You')).toBeNull()
  })

  it('omits unavailable games and retries a failed ranking without hiding other scores', async () => {
    apiMocks.getGameStatus.mockResolvedValue({
      ...status(null),
      games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE],
    })
    const leader = 'An exceptionally long player name that must fit the card'
    apiMocks.getGameLeaderboard.mockImplementation(async (gameKey: GameKey) => {
      if (gameKey === GAME_KEY_VAULT_DIVE) throw new Error('Offline')
      return [{ round_id: 'first', display_name: leader, score: 900 }]
    })
    const user = userEvent.setup()
    renderGameCenter()
    await user.click(screen.getByRole('tab', { name: 'Hall of Fame' }))
    expect(await screen.findByText(leader)).toHaveClass('truncate')
    expect(screen.queryByText('Star Pinball')).toBeNull()
    expect(
      await screen.findByText('Failed to load player rankings')
    ).toBeVisible()
    apiMocks.getGameLeaderboard.mockResolvedValueOnce([])
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No scores yet')).toBeVisible()
    expect(screen.getByText(leader)).toBeVisible()
  })

  it('enters the selected game page without starting it immediately', async () => {
    apiMocks.getGameStatus.mockResolvedValue(status(null))
    const user = userEvent.setup()
    renderGameCenter()

    await user.click(
      await screen.findByRole('button', {
        name: 'Choose game: Vault Dive',
      })
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(navigation.navigate).toHaveBeenCalledWith({ to: '/vault-dive' })
  })

  it('fits cards to the available width and keeps touch actions reachable', async () => {
    apiMocks.getGameStatus.mockResolvedValue(status(null))
    renderGameCenter()
    const games = await screen.findByRole('list', { name: 'Game Center' })
    expect(within(games).getByText('Up to 35 seconds')).toBeVisible()
    expect(within(games).getAllByText('50 seconds')).toHaveLength(2)
    expect(games).toHaveClass(
      'grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]'
    )
    for (const action of screen.getAllByRole('button', {
      name: /^Choose game:/,
    })) {
      expect(action).toHaveClass('min-h-11')
    }
  })

  it('keeps guide buttons compact with an expanded touch target on touchscreens', async () => {
    apiMocks.getGameStatus.mockResolvedValue(status(null))
    renderGameCenter()
    const guides = await screen.findAllByRole('button', {
      name: /^How to play:/,
    })
    expect(guides).toHaveLength(3)
    for (const guide of guides) {
      expect(guide).not.toHaveClass('min-h-11')
      expect(guide).toHaveClass('h-6', 'any-pointer-coarse:after:-inset-y-2.5')
    }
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

  it('shows the pinball guide and opens the selected daily run without unlocking the vaults', async () => {
    apiMocks.getGameStatus.mockResolvedValue(
      status(round(GAME_KEY_STAR_PINBALL, 1))
    )
    const user = userEvent.setup()
    renderGameCenter()
    await user.click(
      await screen.findByRole('button', { name: 'How to play: Star Pinball' })
    )
    const guide = await screen.findByRole('dialog')
    expect(guide).toHaveTextContent('Hit white stars to score')
    expect(guide).toHaveTextContent('Each star dims')
    expect(guide).not.toHaveTextContent('Map timers:')
    expect(guide).toHaveTextContent('direct hit adds 40 points')
    expect(guide).toHaveTextContent('another 200 for gold stars')
    expect(guide).not.toHaveTextContent(/8,?000 points|11 gold stars/)
    expect(guide).toHaveTextContent('Drag to aim')
    await user.keyboard('{Escape}')
    expect(
      await screen.findByRole('button', {
        name: 'Locked until tomorrow: Vault Dive',
      })
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: 'Locked until tomorrow: Coin Capture Operation',
      })
    ).toBeDisabled()
    await user.click(
      screen.getByRole('button', { name: 'Continue run: Star Pinball' })
    )
    expect(navigation.navigate).toHaveBeenCalledWith({ to: '/star-pinball' })
  })

  it('hides Star Pinball when the server does not offer it', async () => {
    apiMocks.getGameStatus.mockResolvedValue({
      ...status(null),
      games: [GAME_KEY_COIN_CAPTURE, GAME_KEY_VAULT_DIVE],
    })
    renderGameCenter()
    expect(
      await screen.findByRole('button', { name: 'Choose game: Vault Dive' })
    ).toBeEnabled()
    expect(screen.queryByText('Star Pinball')).not.toBeInTheDocument()
  })

  it('keeps settled details off the card and opens them through View result', async () => {
    apiMocks.getGameStatus.mockResolvedValue(
      status(round(GAME_KEY_COIN_CAPTURE, 2))
    )
    const user = userEvent.setup()
    renderGameCenter()

    const result = await screen.findByRole('button', {
      name: 'View result: Coin Capture Operation',
    })
    expect(screen.getByText('Completed')).toBeVisible()
    expect(screen.queryByText('Score')).toBeNull()
    expect(screen.queryByText('Quota earned')).toBeNull()
    expect(screen.queryByText('420')).toBeNull()
    expect(screen.queryByText('0.42')).toBeNull()
    await user.click(result)
    expect(navigation.navigate).toHaveBeenCalledWith({ to: '/midnight-heist' })
    expect(
      screen.getByRole('button', {
        name: 'Locked until tomorrow: Vault Dive',
      })
    ).toBeDisabled()
  })
})
