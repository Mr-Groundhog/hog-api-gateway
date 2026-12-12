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
import {
  GAME_KEY_VAULT_DIVE,
  type GameMovement,
  type GameStatus,
} from '@/features/games/types'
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
    elevatorSeconds: 0,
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
    let lastSavedCount = 0
    let lastSavedAt = 0

    function traceKey(roundId: string): string {
      return `vault-dive-trace:${roundId}`
    }

    function readTrace(roundId: string): GameMovement[] {
      try {
        const stored = window.sessionStorage.getItem(traceKey(roundId))
        const parsed: unknown = stored ? JSON.parse(stored) : []
        return Array.isArray(parsed) ? (parsed as GameMovement[]) : []
      } catch {
        return []
      }
    }

    function writeTrace(roundId: string, movements: GameMovement[]): void {
      try {
        window.sessionStorage.setItem(
          traceKey(roundId),
          JSON.stringify(movements)
        )
      } catch {
        return
      }
    }

    function clearTrace(roundId: string): void {
      try {
        window.sessionStorage.removeItem(traceKey(roundId))
      } catch {
        return
      }
    }

    function persistTrace(force = false): void {
      const round = current?.round
      if (!round || round.status !== 1) return
      if (game.movements.length === lastSavedCount) return
      const now = performance.now()
      if (!force && now - lastSavedAt < 500) return
      writeTrace(round.round_id, game.movements)
      lastSavedCount = game.movements.length
      lastSavedAt = now
    }

    function draw(): void {
      const t = translateRef.current
      let notice = ''
      switch (game.notice) {
        case 'loot':
          notice = `+${game.noticePoints}`
          break
        case 'shield':
          notice = t('Shield')
          break
        case 'magnet':
          notice = t('Magnet')
          break
        case 'speed':
          notice = t('Speed')
          break
        case 'shielded':
          notice = t('Shield absorbed the hit')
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
          notice = t('Security caught you!')
          break
        case 'missed':
          notice = t('Elevator missed · 1 heart lost')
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
      const activeRound = current?.round
      if (disposed || settling || game.mode !== 'settling' || !activeRound) {
        return
      }
      settling = true
      persistTrace(true)
      setSettlementError(null)
      const roundId = activeRound.round_id
      try {
        const view = await settleGame<VaultServerState>(
          roundId,
          game.movements,
          abort.signal
        )
        if (disposed) return
        clearTrace(roundId)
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
      persistTrace()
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
        const roundId = view.round?.round_id
        const resumedMovements =
          roundId && view.round?.status === 1 ? readTrace(roundId) : []
        current = view
        game.apply(view, performance.now(), resumedMovements)
        lastSavedCount = game.movements.length
        lastSavedAt = performance.now()
        if (view.round?.status === 2) {
          if (roundId) clearTrace(roundId)
          setRewardAmount(view.reward_amount)
        }
        if (view.game && game.mode === 'playing') {
          targetRef.current = { x: game.player.tx, y: game.player.ty }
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
    function persistBeforePageHide(): void {
      persistTrace(true)
    }
    function persistWhenHidden(): void {
      if (document.visibilityState === 'hidden') persistTrace(true)
    }
    window.addEventListener('pagehide', persistBeforePageHide)
    document.addEventListener('visibilitychange', persistWhenHidden)
    return () => {
      disposed = true
      persistTrace(true)
      abort.abort()
      if (raf !== null) cancelAnimationFrame(raf)
      window.removeEventListener('pagehide', persistBeforePageHide)
      document.removeEventListener('visibilitychange', persistWhenHidden)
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
