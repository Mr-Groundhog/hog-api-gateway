import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GameLeaderboard } from '@/features/games/components/game-leaderboard'
import type { GameKey, GameRound } from '@/features/games/types'
import { useMediaQuery } from '@/hooks/use-media-query'

import { GameCover, GameIcon } from './game-card'

type GameRankingsProps = {
  games: readonly { key: GameKey; title: string }[]
  round: GameRound | null
  gameDay: number
}

export function GameRankings(props: GameRankingsProps) {
  const { t } = useTranslation()
  const compact = useMediaQuery('(max-width: 1023px)')
  const first = props.games[0]
  if (!first) {
    return <EmptyState title={t('Game Center is currently unavailable')} />
  }

  const switchGames = compact && props.games.length > 1
  const boards = props.games.map((game) => {
    const board = (
      <Card
        key={game.key}
        role='region'
        aria-label={game.title}
        className='h-full min-h-0 min-w-0 gap-0 py-0'
      >
        <GameCover gameKey={game.key} className='shrink-0'>
          <header className='relative flex items-center gap-3 bg-linear-to-r from-black/65 via-black/50 to-transparent p-4'>
            <GameIcon gameKey={game.key} />
            <div>
              <h3 className='text-base leading-tight font-bold text-balance'>
                {game.title}
              </h3>
              <p className='mt-1 text-xs font-medium text-white/85'>
                {t('Today’s top 20')}
              </p>
            </div>
          </header>
        </GameCover>
        <ScrollArea
          role='group'
          aria-label={t('Player rankings')}
          className='min-h-0 flex-1'
        >
          <GameLeaderboard
            gameKey={game.key}
            gameDay={props.gameDay}
            currentRoundId={props.round?.round_id}
          />
        </ScrollArea>
      </Card>
    )
    if (!switchGames) return board
    return (
      <TabsContent
        key={game.key}
        value={game.key}
        className='min-h-0 overflow-hidden p-0.5'
      >
        {board}
      </TabsContent>
    )
  })

  if (!switchGames) {
    return (
      <div className='grid h-full min-h-0 auto-cols-fr grid-flow-col grid-rows-1 gap-3 p-0.5 @4xl:gap-4'>
        {boards}
      </div>
    )
  }

  const selected = props.games.find(
    (game) => game.key === props.round?.game_key
  )
  return (
    <Tabs defaultValue={selected?.key ?? first.key} className='h-full gap-3'>
      <TabsList
        variant='line'
        aria-label={t('Player rankings')}
        className='mb-1 w-full shrink-0 border-b group-data-horizontal/tabs:h-auto'
      >
        {props.games.map((game) => (
          <TabsTrigger
            key={game.key}
            value={game.key}
            className='h-auto min-h-11 min-w-0 px-1 text-xs text-balance whitespace-normal sm:text-sm'
          >
            {game.title}
          </TabsTrigger>
        ))}
      </TabsList>
      {boards}
    </Tabs>
  )
}
