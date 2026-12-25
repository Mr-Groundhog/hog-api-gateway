import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getGameStatus, settleGame, startGame } from '@/features/games/api'
import { GAME_KEY_STAR_PINBALL, type GameStatus } from '@/features/games/types'

import { StarPinball } from '..'
import type { StarMap } from '../game'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

vi.mock('@/features/games/api', () => ({
  GAME_STATUS_QUERY_KEY: ['games', 'status'],
  getGameStatus: vi.fn(),
  startGame: vi.fn(),
  settleGame: vi.fn(),
  gameLeaderboardQueryKey: () => ['games', 'ranks'],
  getGameLeaderboard: async () => [],
}))

vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  getSelf: async () => ({ success: false }),
}))

function activeRound(): GameStatus<StarMap> {
  return {
    games: [GAME_KEY_STAR_PINBALL],
    reward_amount: '0.00',
    server_time: 1000,
    round: {
      round_id: 'pinball-1',
      game_day: '2026-12-12',
      game_key: GAME_KEY_STAR_PINBALL,
      status: 1,
      display_name: 'Player',
      started_at: 1000,
      settled_at: 0,
      score: 0,
      reward_cents: 0,
      quota: 0,
      sequence: 0,
      top_up_id: 0,
    },
    game: {
      stages: [
        {
          endMs: 10_000,
          limitMs: 10_000,
          value: 60,
          bonus: 100,
          portals: [],
          groups: [
            {
              center: { x: 360, y: 646 },
              stars: [
                { x: 360, y: 766 },
                { x: 360, y: 706 },
                { x: 404, y: 646 },
                { x: 412, y: 688 },
                { x: 206, y: 599 },
              ],
            },
          ],
        },
      ],
    },
  }
}

function renderGame() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <StarPinball />
    </QueryClientProvider>
  )
}

let clock = 0
let frames = new Map<number, FrameRequestCallback>()
function frame(time: number): void {
  clock = time
  const callbacks = [...frames.values()]
  frames.clear()
  act(() => {
    for (const callback of callbacks) callback(time)
  })
}

describe('Star Pinball controls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clock = 0
    frames = new Map()
    let sequence = 0
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++sequence, callback)
      return sequence
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
    vi.stubGlobal(
      'PointerEvent',
      class extends MouseEvent {
        pointerId = 1
        isPrimary = true
        pointerType = 'touch'
      }
    )
    const media = window.matchMedia
    vi.stubGlobal('matchMedia', (query: string) => ({
      ...media(query),
      matches: true,
    }))
    const noop = () => undefined
    const gradient = () => ({ addColorStop: noop })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      function (this: HTMLCanvasElement) {
        return {
          canvas: this,
          setTransform: noop,
          fillRect: noop,
          drawImage: noop,
          rotate: noop,
          save: noop,
          restore: noop,
          createRadialGradient: gradient,
          createLinearGradient: gradient,
          beginPath: noop,
          closePath: noop,
          moveTo: noop,
          lineTo: noop,
          quadraticCurveTo: noop,
          stroke: noop,
          fill: noop,
          setLineDash: noop,
          ellipse: noop,
          arc: noop,
          translate: noop,
          fillText: noop,
          strokeText: noop,
          strokeRect: noop,
        } as unknown as CanvasRenderingContext2D
      }
    )
    vi.mocked(getGameStatus).mockResolvedValue(activeRound())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('starts on demand, aims on a phone, bursts on tap and settles the same trace after retry', async () => {
    vi.mocked(getGameStatus).mockResolvedValue({
      ...activeRound(),
      round: null,
      game: undefined,
    })
    vi.mocked(startGame).mockResolvedValue(activeRound())
    const round = activeRound().round
    if (!round) throw new Error('Missing round')
    vi.mocked(settleGame)
      .mockRejectedValueOnce(new Error('Disconnected'))
      .mockResolvedValue({
        ...activeRound(),
        round: { ...round, status: 2, score: 240, reward_cents: 24 },
        reward_amount: '0.24',
      })
    renderGame()
    const start = await screen.findByRole('button', { name: 'Start game' })
    expect(screen.queryByText(/Map timers:/)).not.toBeInTheDocument()
    expect(screen.getByText(/Dim stars are already cleared/)).toBeVisible()
    expect(screen.getByText(/direct hits also add 40 points/)).toBeVisible()
    expect(startGame).not.toHaveBeenCalled()
    fireEvent.click(start)
    await screen.findByRole('button', {
      name: 'Drag to aim · Release to launch',
    })
    expect(screen.getByText('10s')).toBeVisible()
    expect(
      screen.queryByRole('complementary', { name: 'Player rankings' })
    ).not.toBeInTheDocument()
    const board = screen.getByLabelText(/Drag to aim, release to launch/)
    vi.spyOn(board, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 320, 400)
    )
    Object.defineProperty(board, 'setPointerCapture', { value: vi.fn() })
    fireEvent.pointerDown(board, { clientX: 120, clientY: 180 })
    fireEvent.pointerMove(board, { clientX: 160, clientY: 100 })
    fireEvent.pointerUp(board, { clientX: 160, clientY: 100 })
    frame(200)
    expect(screen.getByText('10s')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Burst now' })).toBeEnabled()
    fireEvent.pointerDown(board, { clientX: 20, clientY: 320 })
    fireEvent.pointerUp(board, { clientX: 20, clientY: 320 })
    frame(240)
    expect(screen.getByText('240')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Exit fullscreen' })
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Exit fullscreen' }))
    expect(screen.getByRole('button', { name: 'Fullscreen' })).toBeVisible()
    frame(10_000)
    frame(10_800)
    const trace = [
      { elapsed_ms: 0, x: 0, y: -1000 },
      { elapsed_ms: 200, x: 0, y: 0 },
    ]
    expect(settleGame).toHaveBeenCalledWith(
      'pinball-1',
      trace,
      expect.any(AbortSignal)
    )
    fireEvent.click(await screen.findByRole('button', { name: /retry/i }))
    expect(await screen.findByText('Quota earned: 0.24')).toBeVisible()
    expect(screen.getByText('Total score: 240')).toBeVisible()
    expect(settleGame).toHaveBeenLastCalledWith(
      'pinball-1',
      trace,
      expect.any(AbortSignal)
    )
    expect(sessionStorage.getItem('star-pinball-trace:pinball-1')).toBeNull()
  })

  it('resumes from the server clock and uses the arrow keys and Space without repeating shots', async () => {
    const view = activeRound()
    if (!view.game) throw new Error('Missing star map')
    view.game.stages.push({
      ...view.game.stages[0],
      endMs: 23_000,
      limitMs: 13_000,
    })
    vi.mocked(getGameStatus).mockResolvedValue({ ...view, server_time: 11_000 })
    renderGame()
    await screen.findByRole('button', {
      name: 'Drag to aim · Release to launch',
    })
    const board = screen.getByLabelText(/Drag to aim, release to launch/)
    await waitFor(() => expect(board).toHaveFocus())
    fireEvent.keyDown(board, { key: 'ArrowRight' })
    fireEvent.keyDown(board, { key: ' ' })
    frame(80)
    expect(screen.getByText('13s')).toBeVisible()
    expect(screen.getByTitle('Space Rift')).toBeVisible()
    fireEvent.keyDown(board, { key: ' ', repeat: true })
    expect(screen.getByRole('button', { name: 'Burst now' })).toBeEnabled()
    fireEvent.keyDown(board, { key: ' ' })
    frame(120)
    expect(
      screen.getByRole('button', { name: 'Drag to aim · Release to launch' })
    ).toBeDisabled()
    expect(
      JSON.parse(sessionStorage.getItem('star-pinball-trace:pinball-1') ?? '[]')
    ).toEqual([
      { elapsed_ms: 10_000, x: 10, y: -1000 },
      { elapsed_ms: 10_080, x: 0, y: 0 },
    ])
  })

  it('adds the hidden score total to the final score', async () => {
    const view = activeRound()
    const round = view.round
    if (!round) throw new Error('Missing round')
    vi.mocked(getGameStatus).mockResolvedValue({
      ...view,
      round: { ...round, status: 2, score: 8999, reward_cents: 899 },
      game: undefined,
      reward_amount: '8.99',
      settlement: {
        hidden_score: 999,
        hidden_hits: [
          { stage: 1, points: 333 },
          { stage: 2, points: 222 },
          { stage: 3, points: 444 },
        ],
      },
    })
    renderGame()
    expect(
      await screen.findByText('Total score: 8,999 (Hidden: 999)')
    ).toBeVisible()
    expect(screen.queryByText(/Hidden score/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Stage 1/)).not.toBeInTheDocument()
    expect(screen.getByText('Quota earned: 8.99')).toBeVisible()
  })
})
