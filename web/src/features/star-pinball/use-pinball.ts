import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  GAME_STATUS_QUERY_KEY,
  gameLeaderboardQueryKey,
  getGameStatus,
  settleGame,
  startGame,
} from '@/features/games/api'
import {
  GAME_KEY_STAR_PINBALL,
  type GameMovement,
  type GameStatus,
} from '@/features/games/types'
import { getSelf } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore } from '@/stores/auth-store'

import { StarAudio } from './effects'
import {
  DURATION_MS,
  MAX_AIM,
  PinballGame,
  direction,
  type StarMap,
} from './game'
import { StarRenderer } from './renderer'

type Input = 'launch' | 'burst' | 'toggle'
type Snapshot = {
  seconds: number
  score: number
  stage: number
  flying: boolean
  finished: boolean
}
const initial: Snapshot = {
  seconds: 50,
  score: 0,
  stage: 0,
  flying: false,
  finished: false,
}

function readTrace(key: string): GameMovement[] {
  try {
    const trace: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(trace) ? trace : []
  } catch {
    return []
  }
}

function persistTrace(key: string, trace: GameMovement[] | null): void {
  try {
    if (trace) sessionStorage.setItem(key, JSON.stringify(trace))
    else sessionStorage.removeItem(key)
  } catch {
    return
  }
}

export function usePinball() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const query = useQuery<GameStatus<StarMap>>({
    queryKey: GAME_STATUS_QUERY_KEY,
    queryFn: ({ signal }) => getGameStatus<StarMap>(signal),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    meta: { errorToast: false },
  })
  const start = useMutation({
    mutationFn: () => startGame<StarMap>(GAME_KEY_STAR_PINBALL),
    onSuccess: (view) => client.setQueryData(GAME_STATUS_QUERY_KEY, view),
    onError: () => {
      void client.invalidateQueries({ queryKey: GAME_STATUS_QUERY_KEY })
    },
    meta: { errorToast: false },
  })
  const view = query.isFetchedAfterMount ? query.data : undefined
  const round = view?.round
  const locked = !!round && round.game_key !== GAME_KEY_STAR_PINBALL
  const completed = !locked && round?.status === 2
  const active = !locked && round?.status === 1
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controls = useRef<{
    input: (action: Input) => boolean
    retry: () => void
  } | null>(null)
  const aim = useRef(0)
  const [audio] = useState(() => new StarAudio())
  const [muted, setMuted] = useState(false)
  const [supported, setSupported] = useState(false)
  const [snapshot, setSnapshot] = useState(initial)
  const [confirming, setConfirming] = useState(false)
  const [settlementError, setSettlementError] = useState<unknown>(null)
  const label = useRef(t)
  useEffect(() => {
    label.current = t
  }, [t])

  useEffect(() => {
    setSupported(!!canvasRef.current?.getContext('2d', { alpha: false }))
    return () => audio.dispose()
  }, [audio])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!active || !canvas || !context || !view?.game || !round) return
    const roundId = round.round_id
    const traceKey = `star-pinball-trace:${roundId}`
    setConfirming(false)
    const game = new PinballGame(view.game)
    const renderer = new StarRenderer(context)
    const abort = new AbortController()
    const offset = Math.max(0, view.server_time - round.started_at)
    const epoch = performance.now() - offset
    const chainLabel = (count: number) =>
      label.current('Chain ×{{count}}', { count })
    let raf = 0
    let settling = false
    let previous: Snapshot | undefined
    let finishedAt = 0

    game.resume(readTrace(traceKey), offset)
    renderer.resize()
    const observer = new ResizeObserver(() => renderer.resize())
    observer.observe(canvas)
    canvas.focus({ preventScroll: true })

    async function settle(): Promise<void> {
      if (settling || abort.signal.aborted) return
      settling = true
      setConfirming(true)
      setSettlementError(null)
      try {
        const result = await settleGame<StarMap>(
          roundId,
          game.movements,
          abort.signal
        )
        if (abort.signal.aborted) return
        persistTrace(traceKey, null)
        client.setQueryData(GAME_STATUS_QUERY_KEY, result)
        void client.invalidateQueries({
          queryKey: gameLeaderboardQueryKey(GAME_KEY_STAR_PINBALL),
        })
        void getSelf()
          .then((response) => {
            if (response.success && response.data) {
              useAuthStore.getState().auth.setUser(response.data)
            }
          })
          .catch((error: unknown) => handleServerError(error))
      } catch (error) {
        if (!abort.signal.aborted) setSettlementError(error)
      } finally {
        settling = false
      }
    }

    function frame(): void {
      const now = performance.now()
      const time = now - epoch
      game.advance(time)
      if (game.finished && !finishedAt) finishedAt = now
      const seconds = Math.max(0, Math.ceil((DURATION_MS - time) / 1000))
      const flying = game.explodeAt !== 0
      if (
        !previous ||
        previous.seconds !== seconds ||
        previous.flying !== flying ||
        previous.stage !== game.stageIndex ||
        previous.score !== game.score ||
        previous.finished !== game.finished
      ) {
        previous = {
          seconds,
          flying,
          stage: game.stageIndex,
          score: game.score,
          finished: game.finished,
        }
        setSnapshot(previous)
      }
      renderer.draw(game, aim.current, time, audio, chainLabel)
      if (!game.finished || now - finishedAt < 720) {
        raf = requestAnimationFrame(frame)
      } else {
        void settle()
      }
    }

    controls.current = {
      input: (action) => {
        game.advance(performance.now() - epoch)
        const flying = game.explodeAt !== 0
        if (
          (action === 'launch' && flying) ||
          (action === 'burst' && !flying)
        ) {
          return false
        }
        if (!game.act(flying ? { x: 0, y: 0 } : direction(aim.current))) {
          return false
        }
        persistTrace(traceKey, game.movements)
        return true
      },
      retry: () => {
        void settle()
      },
    }
    raf = requestAnimationFrame(frame)
    return () => {
      controls.current = null
      observer.disconnect()
      cancelAnimationFrame(raf)
      abort.abort()
    }
  }, [view, round, active, client, audio])

  return {
    canvasRef,
    muted,
    supported,
    locked,
    active,
    completed,
    snapshot,
    confirming,
    loading: query.isPending || (!view && query.isFetching),
    starting: start.isPending,
    error: settlementError ?? query.error ?? (round ? null : start.error),
    score: completed ? round.score : snapshot.score,
    reward: view?.reward_amount ?? '0.00',
    available: !!view?.games?.includes(GAME_KEY_STAR_PINBALL),
    start: () => {
      audio.enable()
      start.mutate()
    },
    retry: () => {
      if (settlementError) controls.current?.retry()
      else {
        start.reset()
        void query.refetch()
      }
    },
    toggleAudio: () => {
      audio.muted = !audio.muted
      if (audio.muted) audio.dispose()
      else audio.enable()
      setMuted(audio.muted)
    },
    aim: (value: number) => {
      aim.current = value
    },
    turn: (change: number) => {
      aim.current = Math.max(-MAX_AIM, Math.min(MAX_AIM, aim.current + change))
    },
    input: (action: Input) => {
      audio.enable()
      return controls.current?.input(action) ?? false
    },
  }
}
