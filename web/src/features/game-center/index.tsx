/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CalendarClock, Gamepad2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { LoadingState } from '@/components/loading-state'
import { Badge } from '@/components/ui/badge'
import { GAME_STATUS_QUERY_KEY, getGameStatus } from '@/features/games/api'
import { gameRoute, getGameCardState } from '@/features/games/availability'
import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameStatus,
} from '@/features/games/types'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { GameCard } from './game-card'
import { GameGuideDialog } from './game-guide-dialog'

export function GameCenter() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [guideGame, setGuideGame] = useState<GameKey | null>(null)
  const status = useQuery<GameStatus>({
    queryKey: GAME_STATUS_QUERY_KEY,
    queryFn: ({ signal }) => getGameStatus(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
    meta: { errorToast: false },
  })

  function openGame(gameKey: GameKey): void {
    void navigate({ to: gameRoute(gameKey) })
  }

  const round = status.data?.round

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
                  onAction={() => openGame(GAME_KEY_COIN_CAPTURE)}
                  onShowGuide={() => setGuideGame(GAME_KEY_COIN_CAPTURE)}
                />
                <GameCard
                  gameKey={GAME_KEY_VAULT_DIVE}
                  title={t('Vault Dive')}
                  tagline={t(
                    'Drop through three security layers, collect treasure as it appears and ride the timed elevator deeper.'
                  )}
                  duration={t('50 seconds')}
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
                  onAction={() => openGame(GAME_KEY_VAULT_DIVE)}
                  onShowGuide={() => setGuideGame(GAME_KEY_VAULT_DIVE)}
                />
              </div>
            )}
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <GameGuideDialog
        gameKey={guideGame}
        onOpenChange={(open) => {
          if (!open) setGuideGame(null)
        }}
      />
    </>
  )
}
