import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CoinCaptureOperation } from '@/features/midnight-heist'
import { StarPinball } from '@/features/star-pinball'
import { VaultDive } from '@/features/vault-dive'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

vi.mock('../api', async (original) => ({
  ...(await original<typeof import('../api')>()),
  getGameStatus: async () => ({
    games: ['coin_capture', 'vault_dive', 'star_pinball'],
    round: null,
    reward_amount: '0.00',
    server_time: 0,
  }),
  getGameLeaderboard: vi.fn(),
}))

const pages = [
  { page: CoinCaptureOperation, name: 'Game arena' },
  { page: VaultDive, name: 'Vault arena' },
  { page: StarPinball, name: 'Star Pinball' },
]

describe.each(pages)('$name layout', ({ page: Page, name }) => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reserves the available width for the arena without a rankings sidebar or dialog trigger', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Page />
      </QueryClientProvider>
    )
    const arena = screen.getByRole('region', { name })
    expect(arena.querySelector('canvas')).toBeInTheDocument()
    expect(arena).toHaveClass('w-full', 'h-full')
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Player rankings' })).toBeNull()
  })

  it('supports fullscreen and Escape without a native fullscreen API', async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Page />
      </QueryClientProvider>
    )
    await user.click(screen.getByRole('button', { name: 'Fullscreen' }))
    const arena = screen.getByRole('region', { name })
    expect(
      within(arena).getByRole('button', { name: 'Exit fullscreen' })
    ).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Fullscreen' })).toBeVisible()
  })
})
