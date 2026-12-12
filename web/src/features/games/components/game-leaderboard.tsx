/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useQuery } from '@tanstack/react-query'
import { Trophy } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { Badge } from '@/components/ui/badge'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getServerErrorMessage } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import '@/styles/game-leaderboard.css'

import { gameLeaderboardQueryKey, getGameLeaderboard } from '../api'
import type { GameKey } from '../types'

type GameLeaderboardProps = {
  gameKey: GameKey
  gameDay: number
  currentRoundId?: string
}

export const GameLeaderboard = memo(function GameLeaderboard(
  props: GameLeaderboardProps
) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const query = useQuery({
    queryKey: [...gameLeaderboardQueryKey(props.gameKey), props.gameDay],
    queryFn: ({ signal }) => getGameLeaderboard(props.gameKey, signal),
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    meta: { errorToast: false },
  })

  if (query.isPending) return <LoadingState size='sm' className='min-h-full' />
  if (query.isError) {
    return (
      <div className='grid min-h-full place-items-center'>
        <ErrorState
          title={t('Failed to load player rankings')}
          description={getServerErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
          className='min-h-0 px-3 py-5'
        />
      </div>
    )
  }
  if (query.data.length === 0) {
    return (
      <EmptyState
        fill
        icon={Trophy}
        title={t('No scores yet')}
        className='min-h-min px-3 py-5'
      />
    )
  }

  const medals = [
    { metal: 'gold', label: t('Gold medal') },
    { metal: 'silver', label: t('Silver medal') },
    { metal: 'bronze', label: t('Bronze medal') },
  ]

  return (
    <ol className='divide-y'>
      {query.data.slice(0, 20).map((player, index) => {
        const medal = medals[index]
        const current = player.round_id === props.currentRoundId
        const rank = formatNumber(index + 1, locale)
        return (
          <li
            key={player.round_id}
            aria-current={current || undefined}
            data-medal={medal?.metal}
            className={cn(
              'flex min-h-10 items-center gap-2 px-3 py-2 text-sm',
              medal && 'game-podium min-h-13 font-semibold',
              current && 'bg-primary/10 ring-primary/40 ring-1 ring-inset'
            )}
          >
            {medal ? (
              <span className='game-medal' role='img' aria-label={medal.label}>
                <span>{rank}</span>
              </span>
            ) : (
              <span className='text-muted-foreground w-8 shrink-0 text-center text-xs font-medium tabular-nums'>
                {rank}
              </span>
            )}
            <bdi className='truncate' title={player.display_name}>
              {player.display_name}
            </bdi>
            {current && <Badge className='px-1.5'>{t('You')}</Badge>}
            <span className='ms-auto shrink-0 text-right font-semibold tabular-nums'>
              {t('{{score}} points', {
                score: formatNumber(player.score, locale),
              })}
            </span>
          </li>
        )
      })}
    </ol>
  )
})
