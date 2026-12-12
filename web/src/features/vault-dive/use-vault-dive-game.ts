/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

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
import { GAME_KEY_VAULT_DIVE, type GameStatus } from '@/features/games/types'
import { getSelf } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore } from '@/stores/auth-store'

import {
  VAULT_DURATION,
  VAULT_HEIGHT,
  VAULT_STARTING_HEARTS,
  VAULT_WIDTH,
  VaultDiveGame,
  type VaultGameView,
  type VaultServerState,
  type VaultSnapshot,
} from './game'
import { VaultRenderer } from './renderer'

export function useVaultDiveGame() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const query = useQuery<GameStatus<VaultServerState>>({
    queryKey: GAME_STATUS_QUERY_KEY,
    queryFn: ({ signal }) => getGameStatus<VaultServerState>(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    meta: { errorToast: false },
  })
  const startMutation = useMutation({
    mutationFn: () => startGame<VaultServerState>(GAME_KEY_VAULT_DIVE),
    onSuccess: (view) => client.setQueryData(GAME_STATUS_QUERY_KEY, view),
    onError: () => {
      void client.invalidateQueries({ queryKey: GAME_STATUS_QUERY_KEY })
    },
    meta: { errorToast: false },
  })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const translateRef = useRef(t)
  const controlsRef = useRef<{
    receive: (view: VaultGameView) => void
    draw: () => void
    finish: () => Promise<void>
  } | null>(null)
  const targetRef = useRef({ x: 70, y: 270 })
  const [available, setAvailable] = useState(false)
  const [settlementError, setSettlementError] = useState<unknown>(null)
  const [rewardAmount, setRewardAmount] = useState('0.00')
  const [snapshot, setSnapshot] = useState<VaultSnapshot>({
    mode: 'ready',
    score: 0,
    seconds: VAULT_DURATION,
    hearts: VAULT_STARTING_HEARTS,
    layer: 1,
    elevatorOpen: false,
    outcome: '',
  })

  useEffect(() => {
    translateRef.current = t
    controlsRef.current?.draw()
  }, [t])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!ctx) return
    const game = new VaultDiveGame()
    const renderer = new VaultRenderer(ctx)
    const abort = new AbortController()
    let current: VaultGameView | null = null
    let raf: number | null = null
    let disposed = false
    let settling = false
    let previous = game.snapshot()

    function draw(): void {
      const t = translateRef.current
      let notice = ''
      switch (game.notice) {
        case 'loot':
          notice = `+${game.noticePoints}`
          break
        case 'hit':
          notice = t('Hit! {{hearts}} hearts left', {
            hearts: game.hearts,
          })
          break
        case 'layer':
          notice = t('Layer {{layer}}', { layer: game.noticePoints })
          break
        case 'escaped':
          notice = t('Vault cleared!')
          break
        case 'time':
          notice = t('Time’s up')
          break
        case 'caught':
          notice = t('Security caught you! Score halved')
          break
      }
      renderer.draw(game, notice)
    }

    function publish(): void {
      const next = game.snapshot()
      if (
        next.mode !== previous.mode ||
        next.score !== previous.score ||
        next.seconds !== previous.seconds ||
        next.hearts !== previous.hearts ||
        next.layer !== previous.layer ||
        next.elevatorOpen !== previous.elevatorOpen ||
        next.outcome !== previous.outcome
      ) {
        previous = next
        setSnapshot(next)
      }
    }

    async function finish(): Promise<void> {
      if (disposed || settling || game.mode !== 'settling' || !current?.round) {
        return
      }
      settling = true
      setSettlementError(null)
      try {
        const view = await settleGame<VaultServerState>(
          current.round.round_id,
          game.movements,
          abort.signal
        )
        if (disposed) return
        controlsRef.current?.receive(view)
        client.setQueryData(GAME_STATUS_QUERY_KEY, view)
        void client.invalidateQueries({
          queryKey: gameLeaderboardQueryKey(GAME_KEY_VAULT_DIVE),
        })
        void getSelf()
          .then((response) => {
            if (response.success && response.data) {
              useAuthStore.getState().auth.setUser(response.data)
            }
          })
          .catch((error: unknown) => handleServerError(error))
      } catch (error) {
        if (!disposed) setSettlementError(error)
      } finally {
        settling = false
      }
    }

    function frame(now: number): void {
      raf = null
      game.predict(now, targetRef.current)
      publish()
      draw()
      if (game.mode === 'playing') raf = requestAnimationFrame(frame)
      else if (game.mode === 'settling') void finish()
    }

    controlsRef.current = {
      draw,
      finish,
      receive: (view) => {
        if (
          current?.round?.round_id === view.round?.round_id &&
          view.round?.status === 1 &&
          game.mode !== 'ready'
        ) {
          return
        }
        current = view
        game.apply(view, performance.now())
        if (view.round?.status === 2) setRewardAmount(view.reward_amount)
        if (view.game && game.mode === 'playing') {
          targetRef.current = { x: view.game.player.tx, y: view.game.player.ty }
          canvas?.focus({ preventScroll: true })
        }
        publish()
        draw()
        if (game.mode === 'playing' && raf === null) {
          raf = requestAnimationFrame(frame)
        } else if (game.mode === 'settling') void finish()
        else if (game.mode === 'over' && raf !== null) {
          cancelAnimationFrame(raf)
          raf = null
        }
      },
    }
    setAvailable(true)
    draw()
    return () => {
      disposed = true
      abort.abort()
      if (raf !== null) cancelAnimationFrame(raf)
      controlsRef.current = null
    }
  }, [client])

  useEffect(() => {
    if (query.data) controlsRef.current?.receive(query.data)
  }, [query.data])

  function moveTo(x: number, y: number): void {
    targetRef.current = {
      x: Math.max(27, Math.min(VAULT_WIDTH - 27, x)),
      y: Math.max(27, Math.min(VAULT_HEIGHT - 27, y)),
    }
  }

  return {
    canvasRef,
    available,
    snapshot,
    rewardAmount,
    moveTo,
    moveBy: (dx: number, dy: number) =>
      moveTo(targetRef.current.x + dx, targetRef.current.y + dy),
    start: () => startMutation.mutate(),
    starting: startMutation.isPending,
    loading: query.isPending,
    error: settlementError ?? query.error ?? startMutation.error,
    retry: () => {
      if (snapshot.mode === 'settling') {
        void controlsRef.current?.finish()
        return
      }
      startMutation.reset()
      void query.refetch()
    },
  }
}
