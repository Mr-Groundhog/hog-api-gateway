import { Expand, Minimize, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import '@/styles/game-layout.css'

import { useGameLayout } from '../layout'
import { GAME_KEY_STAR_PINBALL, type GameKey } from '../types'
import { GameBreadcrumb } from './game-breadcrumb'

type GamePageProps = {
  gameKey: GameKey
  title: string
  icon: LucideIcon
  arenaLabel?: string
  className: string
  playing: boolean
  hud: ReactNode
  tools?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

export function GamePage(props: GamePageProps) {
  const { t } = useTranslation()
  const layout = useGameLayout(props.playing)
  const pinball = props.gameKey === GAME_KEY_STAR_PINBALL

  return (
    <SectionPageLayout fixedContent>
      <SectionPageLayout.Breadcrumb>
        <GameBreadcrumb current={props.title} />
      </SectionPageLayout.Breadcrumb>
      <SectionPageLayout.Title>
        <span className='inline-flex items-center gap-2'>
          <props.icon className='size-5' aria-hidden />
          {props.title}
        </span>
      </SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <section
          ref={layout.arena}
          aria-label={props.arenaLabel ?? props.title}
          className={cn(
            'game-arena mx-auto h-full min-h-0 w-full min-w-0 overflow-hidden rounded-2xl border p-1.5',
            props.className,
            !layout.immersive && (pinball ? 'max-w-5xl' : 'max-w-[86rem]'),
            layout.immersive && 'game-immersive'
          )}
        >
          <div
            className={cn(
              'game-panel',
              pinball ? 'star-panel' : 'landscape-panel',
              props.playing && 'game-playing'
            )}
          >
            <header className='game-hud'>
              {props.playing && props.hud}
              <div className='game-tools'>
                {props.tools}
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-11'
                  aria-label={
                    layout.immersive ? t('Exit fullscreen') : t('Fullscreen')
                  }
                  onClick={layout.toggleFullscreen}
                >
                  {layout.immersive ? (
                    <Minimize aria-hidden />
                  ) : (
                    <Expand aria-hidden />
                  )}
                </Button>
              </div>
            </header>
            <div className='game-field'>{props.children}</div>
            {props.footer}
          </div>
        </section>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
