/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CalendarClock, Gamepad2, Sparkles, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { LoadingState } from '@/components/loading-state'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GAME_STATUS_QUERY_KEY, getGameStatus } from '@/features/games/api'
import { gameRoute, getGameCardState } from '@/features/games/availability'
import {
  GAME_KEY_COIN_CAPTURE,
  GAME_KEY_STAR_PINBALL,
  GAME_KEY_VAULT_DIVE,
  type GameKey,
  type GameStatus,
} from '@/features/games/types'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { GameCard } from './game-card'
import { GameGuideDialog } from './game-guide-dialog'
import { GameRankings } from './game-rankings'

const DAY_MS = 86_400_000
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000

export function GameCenter() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [guideGame, setGuideGame] = useState<GameKey | null>(null)
  const status = useQuery<GameStatus>({
    queryKey: GAME_STATUS_QUERY_KEY,
    queryFn: ({ signal }) => getGameStatus(signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const serverTime = query.state.data?.server_time
      if (serverTime == null || query.state.status === 'error') return false
      return DAY_MS - ((serverTime + SHANGHAI_OFFSET_MS) % DAY_MS)
    },
    meta: { errorToast: false },
  })

  function openGame(gameKey: GameKey): void {
    void navigate({ to: gameRoute(gameKey) })
  }

  const games = [
    {
      key: GAME_KEY_COIN_CAPTURE,
      title: t('Coin Capture Operation'),
      tagline: t(
        'Weave through patrol lights, chain coin pickups and cash out before the clock runs dry.'
      ),
      mechanic: t('Combos and power-ups'),
    },
    {
      key: GAME_KEY_VAULT_DIVE,
      title: t('Vault Dive'),
      tagline: t(
        'Drop through three security layers, collect treasure as it appears and ride the timed elevator deeper.'
      ),
      mechanic: t('Stealth and route planning'),
    },
    {
      key: GAME_KEY_STAR_PINBALL,
      title: t('Star Pinball'),
      tagline: t(
        'Hit white stars to score, then burst the ball to clear nearby stars.'
      ),
      mechanic: t('Ricochets and chain reactions'),
    },
  ] as const
  const availableGames = games.filter(
    (game) => status.data?.games?.includes(game.key) ?? true
  )
  const statusMessage = (
    <>
      {status.isPending && <LoadingState message={t('Loading games...')} />}
      {status.isError && (
        <ErrorState
          title={t('Failed to load Game Center')}
          description={getServerErrorMessage(status.error)}
          onRetry={() => void status.refetch()}
        />
      )}
    </>
  )

  return (
    <Tabs defaultValue='games' className='min-h-0 flex-1 gap-0'>
      <SectionPageLayout fixedContent>
        <SectionPageLayout.Title>
          <TabsList
            render={<span />}
            aria-label={t('Daily challenge')}
            className='max-w-full gap-1 group-data-horizontal/tabs:h-11'
          >
            <TabsTrigger value='games' className='px-2 font-semibold sm:px-4'>
              <Gamepad2 aria-hidden />
              {t('Game Center')}
            </TabsTrigger>
            <TabsTrigger
              value='rankings'
              className='px-2 font-semibold sm:px-4'
            >
              <Trophy
                className='text-amber-600 dark:text-amber-400'
                aria-hidden
              />
              {t('Hall of Fame')}
            </TabsTrigger>
          </TabsList>
        </SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <Badge
            variant='outline'
            className='hidden gap-1.5 @lg/content:inline-flex'
          >
            <CalendarClock className='size-3.5' aria-hidden='true' />
            {t('One attempt per day')}
          </Badge>
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div className='@container mx-auto h-full w-full max-w-6xl'>
            <TabsContent
              value='games'
              className='h-full space-y-3 overflow-y-auto p-0.5 pb-4 sm:space-y-5'
            >
              <section className='relative overflow-hidden rounded-2xl border bg-[radial-gradient(circle_at_top_right,rgba(240,200,93,.18),transparent_38%),linear-gradient(125deg,#101d1d,#17171a_56%,#25171a)] p-4 text-white @2xl:p-7'>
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
                  <h3 className='text-xl font-black tracking-tight text-balance @sm:text-2xl @2xl:text-4xl'>
                    {t('Pick your game. Make today’s run count.')}
                  </h3>
                  <p className='mt-3 max-w-xl text-sm leading-relaxed text-white/65'>
                    {t(
                      'Every day gives you one attempt across all games. Start or abandon a run and the attempt is used. Scores convert into account quota after server verification.'
                    )}
                  </p>
                </div>
              </section>

              {statusMessage}
              {status.isSuccess && (
                <ul
                  aria-label={t('Game Center')}
                  className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3 @2xl:gap-4'
                >
                  {availableGames.map((game) => (
                    <li key={game.key} className='flex min-w-0'>
                      <GameCard
                        gameKey={game.key}
                        title={game.title}
                        tagline={game.tagline}
                        duration={
                          game.key === GAME_KEY_STAR_PINBALL
                            ? t('Up to 35 seconds')
                            : t('50 seconds')
                        }
                        mechanic={game.mechanic}
                        state={getGameCardState(status.data, game.key)}
                        onAction={() => openGame(game.key)}
                        onShowGuide={() => setGuideGame(game.key)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
            <TabsContent value='rankings' className='h-full overflow-y-auto'>
              {statusMessage}
              {status.isSuccess && (
                <GameRankings
                  games={availableGames}
                  round={status.data.round}
                  gameDay={Math.floor(
                    (status.data.server_time + SHANGHAI_OFFSET_MS) / DAY_MS
                  )}
                />
              )}
            </TabsContent>
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <GameGuideDialog
        gameKey={guideGame}
        onOpenChange={(open) => {
          if (!open) setGuideGame(null)
        }}
      />
    </Tabs>
  )
}
