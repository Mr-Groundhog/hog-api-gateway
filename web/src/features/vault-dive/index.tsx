/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { Expand, Gem, Heart } from 'lucide-react'
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { Button } from '@/components/ui/button'
import { DailyGameStartDialog } from '@/features/games/components/daily-game-start-dialog'
import { GameBreadcrumb } from '@/features/games/components/game-breadcrumb'
import { GameLeaderboard } from '@/features/games/components/game-leaderboard'
import { fitGameBoard } from '@/features/games/layout'
import { GAME_KEY_VAULT_DIVE } from '@/features/games/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import {
  VAULT_DURATION,
  VAULT_HEIGHT,
  VAULT_LAYER_COUNT,
  VAULT_MAX_SCORE,
  VAULT_WIDTH,
} from './game'
import { useVaultDiveGame } from './use-vault-dive-game'
import { VaultGameOverlay } from './vault-game-overlay'

export function VaultDive() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const game = useVaultDiveGame()
  const viewportRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 900, height: 600 })
  const [confirmOpen, setConfirmOpen] = useState(false)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    function measure(): void {
      if (!viewport) return
      const bounds = viewport.getBoundingClientRect()
      setSize((previous) =>
        previous.width === bounds.width && previous.height === bounds.height
          ? previous
          : { width: bounds.width, height: bounds.height }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const layout = fitGameBoard(size.width, size.height)
  const snapshot = game.snapshot
  const compact = layout.gameWidth < 480
  const elevatorLabel = snapshot.elevatorOpen ? t('Open') : t('Sealed')

  function movePointer(event: PointerEvent<HTMLCanvasElement>): void {
    if (snapshot.mode !== 'playing') return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    game.moveTo(
      ((event.clientX - bounds.left) * VAULT_WIDTH) / bounds.width,
      ((event.clientY - bounds.top) * VAULT_HEIGHT) / bounds.height
    )
  }

  function moveKeyboard(event: KeyboardEvent<HTMLCanvasElement>): void {
    if (snapshot.mode !== 'playing') return
    let dx = 0
    let dy = 0
    switch (event.key.toLowerCase()) {
      case 'arrowleft':
      case 'a':
        dx = -60
        break
      case 'arrowright':
      case 'd':
        dx = 60
        break
      case 'arrowup':
      case 'w':
        dy = -60
        break
      case 'arrowdown':
      case 's':
        dy = 60
        break
      default:
        return
    }
    event.preventDefault()
    game.moveBy(dx, dy)
  }

  return (
    <>
      <SectionPageLayout fixedContent>
        <SectionPageLayout.Breadcrumb>
          <GameBreadcrumb current={t('Vault Dive')} />
        </SectionPageLayout.Breadcrumb>
        <SectionPageLayout.Title>
          <span className='inline-flex items-center gap-2'>
            <Gem className='size-5' aria-hidden='true' />
            {t('Vault Dive')}
          </span>
        </SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => {
              const viewport = viewportRef.current
              if (!viewport) return
              if (document.fullscreenElement) {
                void document
                  .exitFullscreen()
                  .catch((error: unknown) => handleServerError(error))
                return
              }
              void viewport
                .requestFullscreen()
                .catch((error: unknown) => handleServerError(error))
            }}
          >
            <Expand className='size-4' aria-hidden='true' />
            {t('Fullscreen')}
          </Button>
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div
            ref={viewportRef}
            className='bg-background flex h-full min-h-0 w-full items-center justify-center overflow-hidden'
          >
            <div
              className='grid max-h-full min-h-0 max-w-full items-stretch'
              style={{
                gridTemplateColumns: `${layout.gameWidth}px ${layout.rankingWidth}px`,
                gap: layout.gap,
                height: layout.height,
              }}
            >
              <section
                aria-label={t('Vault arena')}
                className='flex min-h-0 min-w-0 flex-col gap-2 overflow-hidden rounded-xl border border-[#63542d] bg-[#0d191a] p-2 text-[#edf5ec]'
              >
                <dl className='grid shrink-0 grid-cols-5 gap-1.5'>
                  <div className='min-w-0 rounded-md bg-[#172625] px-1.5 py-1'>
                    <dt className='truncate text-[9px] text-[#91aaa2]'>
                      {t('Score')}
                    </dt>
                    <dd className='truncate text-lg font-black text-[#ffd66e] tabular-nums'>
                      {formatNumber(snapshot.score, locale)}
                    </dd>
                  </div>
                  <div className='min-w-0 rounded-md bg-[#172625] px-1.5 py-1'>
                    <dt className='truncate text-[9px] text-[#91aaa2]'>
                      {t('Hearts')}
                    </dt>
                    <dd
                      className='flex items-center gap-0.5 text-lg font-black text-[#ff8c82] tabular-nums'
                      aria-label={t('{{hearts}} hearts remaining', {
                        hearts: snapshot.hearts,
                      })}
                    >
                      <Heart
                        className='size-4 fill-current'
                        aria-hidden='true'
                      />
                      {formatNumber(snapshot.hearts, locale)}
                    </dd>
                  </div>
                  <div className='min-w-0 rounded-md bg-[#172625] px-1.5 py-1'>
                    <dt className='truncate text-[9px] text-[#91aaa2]'>
                      {t('Layer')}
                    </dt>
                    <dd className='truncate text-lg font-black text-[#7de0c1] tabular-nums'>
                      {formatNumber(snapshot.layer, locale)}/
                      {formatNumber(VAULT_LAYER_COUNT, locale)}
                    </dd>
                  </div>
                  <div className='min-w-0 rounded-md bg-[#172625] px-1.5 py-1'>
                    <dt className='truncate text-[9px] text-[#91aaa2]'>
                      {t('Time remaining')}
                    </dt>
                    <dd
                      className={
                        snapshot.seconds <= 10 && snapshot.mode === 'playing'
                          ? 'animate-pulse truncate text-lg font-black text-[#ff8c82] tabular-nums'
                          : 'truncate text-lg font-black tabular-nums'
                      }
                    >
                      {formatNumber(snapshot.seconds, locale)}
                    </dd>
                  </div>
                  <div className='min-w-0 rounded-md bg-[#172625] px-1.5 py-1'>
                    <dt className='truncate text-[9px] text-[#91aaa2]'>
                      {t('Elevator')}
                    </dt>
                    <dd
                      className={
                        snapshot.elevatorOpen
                          ? 'truncate text-sm font-black text-[#ffd66e] sm:text-base'
                          : 'truncate text-sm font-black text-[#91aaa2] sm:text-base'
                      }
                    >
                      {elevatorLabel}
                    </dd>
                  </div>
                </dl>
                <div className='flex min-h-0 flex-1 items-center justify-center'>
                  <div className='relative max-h-full w-full overflow-hidden rounded-lg border border-[#63542d] bg-[#071011]'>
                    <canvas
                      ref={game.canvasRef}
                      width={VAULT_WIDTH}
                      height={VAULT_HEIGHT}
                      tabIndex={snapshot.mode === 'playing' ? 0 : -1}
                      aria-label={t(
                        'Move with the mouse, touch, arrow keys or WASD. Collect vault treasure, avoid security and reach the elevator.'
                      )}
                      className='block aspect-[5/3] h-auto w-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#ffd66e] focus-visible:ring-inset'
                      onPointerMove={movePointer}
                      onPointerEnter={movePointer}
                      onPointerDown={(event) => {
                        if (snapshot.mode !== 'playing') return
                        event.currentTarget.setPointerCapture(event.pointerId)
                        event.currentTarget.focus({ preventScroll: true })
                        movePointer(event)
                      }}
                      onKeyDown={moveKeyboard}
                    />
                    {snapshot.mode !== 'playing' && (
                      <VaultGameOverlay
                        snapshot={snapshot}
                        loading={game.loading}
                        error={game.error}
                        available={game.available}
                        starting={game.starting}
                        rewardAmount={game.rewardAmount}
                        compact={compact}
                        onRequestStart={() => setConfirmOpen(true)}
                        onRetry={game.retry}
                      />
                    )}
                  </div>
                </div>
                <footer className='flex shrink-0 flex-col gap-0.5 overflow-hidden text-[10px] leading-tight text-[#91aaa2]'>
                  <span className='truncate'>
                    {t(
                      '{{seconds}} seconds · {{layers}} layers · Once daily · Max {{score}} points',
                      {
                        seconds: VAULT_DURATION,
                        layers: VAULT_LAYER_COUNT,
                        score: VAULT_MAX_SCORE,
                      }
                    )}
                  </span>
                  <span className='truncate'>
                    {t(
                      'Elevators open for the final 5 seconds of each layer. Escape early or descend automatically.'
                    )}
                  </span>
                  <span className='truncate'>
                    {t('Mouse / touch / arrow keys / WASD')}
                  </span>
                </footer>
              </section>
              <GameLeaderboard gameKey={GAME_KEY_VAULT_DIVE} />
            </div>
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <DailyGameStartDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        loading={game.starting}
        onConfirm={() => {
          setConfirmOpen(false)
          game.start()
        }}
      />
    </>
  )
}
