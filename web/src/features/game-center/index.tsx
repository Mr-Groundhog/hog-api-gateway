/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CalendarClock, Gamepad2, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { LoadingState } from '@/components/loading-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  GAME_STATUS_QUERY_KEY,
  getGameStatus,
  startGame,
} from '@/features/games/api'
import { gameRoute, getGameCardState } from '@/features/games/availability'
import { DailyGameStartDialog } from '@/features/games/components/daily-game-start-dialog'
import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameStatus,
} from '@/features/games/types'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { GameCard } from './game-card'

export function GameCenter() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedGame, setSelectedGame] = useState<GameKey | null>(null)
  const status = useQuery<GameStatus>({
    queryKey: GAME_STATUS_QUERY_KEY,
    queryFn: ({ signal }) => getGameStatus(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
    meta: { errorToast: false },
  })
  const start = useMutation({
    mutationFn: (gameKey: GameKey) => startGame(gameKey),
    onSuccess: (view) => client.setQueryData(GAME_STATUS_QUERY_KEY, view),
    meta: { errorToast: false },
  })

  function openGame(gameKey: GameKey): void {
    if (!status.data) return
    if (getGameCardState(status.data, gameKey) === 'available') {
      setSelectedGame(gameKey)
      setDialogOpen(true)
      return
    }
    void navigate({ to: gameRoute(gameKey) })
  }

  function confirmStart(): void {
    if (!selectedGame) return
    const gameKey = selectedGame
    setDialogOpen(false)
    start.mutate(gameKey, {
      onSuccess: () => {
        void navigate({ to: gameRoute(gameKey) })
      },
    })
  }

  const round = status.data?.round
  const pendingGame = start.isPending ? start.variables : null

  return (
    <>
      <SectionPageLayout stackActionsOnMobile>
        <SectionPageLayout.Title>
          <span className='inline-flex items-center gap-2'>
            <Gamepad2 className='size-5' aria-hidden='true' />
            {t('Game Center')}
          </span>
        </SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <Badge variant='outline' className='gap-1.5'>
            <CalendarClock className='size-3.5' aria-hidden='true' />
            {t('One attempt per day')}
          </Badge>
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div className='mx-auto flex w-full max-w-6xl flex-col gap-5 pb-4'>
            <section className='relative overflow-hidden rounded-2xl border bg-[radial-gradient(circle_at_top_right,rgba(240,200,93,.18),transparent_38%),linear-gradient(125deg,#101d1d,#17171a_56%,#25171a)] px-5 py-6 text-white sm:px-8 sm:py-8'>
              <div
                className='absolute -top-16 right-12 size-52 rounded-full border border-amber-200/10'
                aria-hidden='true'
              />
              <div
                className='absolute -top-8 right-20 size-36 rounded-full border border-amber-200/15'
                aria-hidden='true'
              />
              <div className='relative max-w-2xl'>
                <div className='mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-amber-200/80 uppercase'>
                  <Sparkles className='size-4' aria-hidden='true' />
                  {t('Daily challenge')}
                </div>
                <h3 className='text-2xl font-black tracking-tight sm:text-4xl'>
                  {t('One run. Two vaults. Choose wisely.')}
                </h3>
                <p className='mt-3 max-w-xl text-sm leading-relaxed text-white/65'>
                  {t(
                    'Every day gives you one attempt across all games. Start or abandon a run and the attempt is used. Scores convert into account quota after server verification.'
                  )}
                </p>
                <div className='mt-5 flex flex-wrap gap-2 text-xs text-white/70'>
                  <span className='inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1'>
                    <ShieldCheck
                      className='size-3.5 text-emerald-300'
                      aria-hidden='true'
                    />
                    {t('Server verified')}
                  </span>
                  <span className='inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1'>
                    <CalendarClock
                      className='size-3.5 text-amber-200'
                      aria-hidden='true'
                    />
                    {t('Resets at midnight · UTC+8')}
                  </span>
                </div>
              </div>
            </section>

            {status.isPending && (
              <LoadingState message={t('Loading games...')} />
            )}
            {status.isError && (
              <ErrorState
                title={t('Failed to load Game Center')}
                description={getServerErrorMessage(status.error)}
                onRetry={() => {
                  void status.refetch()
                }}
              />
            )}
            {status.isSuccess && (
              <>
                {start.isError && (
                  <Alert variant='destructive'>
                    <AlertTitle>{t('Failed to start the game')}</AlertTitle>
                    <AlertDescription>
                      {getServerErrorMessage(start.error)}
                    </AlertDescription>
                  </Alert>
                )}
                <div className='grid gap-4 md:grid-cols-2'>
                  <GameCard
                    gameKey={GAME_KEY_COIN_CAPTURE}
                    title={t('Coin Capture Operation')}
                    tagline={t(
                      'Weave through patrol lights, chain coin pickups and cash out before the clock runs dry.'
                    )}
                    duration={t('50 seconds')}
                    mechanic={t('Combos and power-ups')}
                    state={getGameCardState(status.data, GAME_KEY_COIN_CAPTURE)}
                    score={
                      round?.game_key === GAME_KEY_COIN_CAPTURE
                        ? round.score
                        : undefined
                    }
                    rewardAmount={
                      round?.game_key === GAME_KEY_COIN_CAPTURE
                        ? status.data.reward_amount
                        : undefined
                    }
                    pending={pendingGame === GAME_KEY_COIN_CAPTURE}
                    onAction={() => openGame(GAME_KEY_COIN_CAPTURE)}
                  />
                  <GameCard
                    gameKey={GAME_KEY_VAULT_DIVE}
                    title={t('Vault Dive')}
                    tagline={t(
                      'Drop through three security layers, collect marked treasure and escape through the timed elevator.'
                    )}
                    duration={t('60 seconds')}
                    mechanic={t('Stealth and route planning')}
                    state={getGameCardState(status.data, GAME_KEY_VAULT_DIVE)}
                    score={
                      round?.game_key === GAME_KEY_VAULT_DIVE
                        ? round.score
                        : undefined
                    }
                    rewardAmount={
                      round?.game_key === GAME_KEY_VAULT_DIVE
                        ? status.data.reward_amount
                        : undefined
                    }
                    pending={pendingGame === GAME_KEY_VAULT_DIVE}
                    onAction={() => openGame(GAME_KEY_VAULT_DIVE)}
                  />
                </div>
              </>
            )}
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <DailyGameStartDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        loading={start.isPending}
        onConfirm={confirmStart}
      />
    </>
  )
}
