/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { Link } from '@tanstack/react-router'
import { Gamepad2 } from 'lucide-react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import { GamePage } from '@/features/games/components/game-page'
import { GAME_KEY_COIN_CAPTURE } from '@/features/games/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { GAME_DURATION, GAME_HEIGHT, GAME_WIDTH, MAX_SCORE } from './game'
import { useHeistGame } from './use-heist-game'

export function CoinCaptureOperation() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const game = useHeistGame()
  const snapshot = game.snapshot
  const playing = snapshot.mode === 'playing'
  let alertStatus = t('Safe')
  if (snapshot.status === 'caught') alertStatus = t('Caught')
  else if (snapshot.status === 'smoke') alertStatus = t('Smoke active')
  else if (snapshot.status === 'magnet') alertStatus = t('Magnet active')
  let overlayTitle = t('Coin Capture Operation')
  let overlayMessage = t(
    'Collect coins, build combos and avoid patrol lights. Magnets, smoke and multiplier gems activate automatically.'
  )
  if (snapshot.mode === 'over') {
    overlayTitle = t('Action complete')
    overlayMessage = t('Quota has been added to your account')
  } else if (snapshot.mode === 'settling') {
    overlayTitle = t('Settling reward')
    overlayMessage = t('Your score and quota are being confirmed')
  } else if (snapshot.mode === 'locked') {
    overlayTitle = t('Another game is selected today')
    overlayMessage = t(
      'You can play only one game per day. Return to the Game Center to continue today’s selected game.'
    )
  }

  function movePointer(event: PointerEvent<HTMLCanvasElement>): void {
    if (!playing || !event.isPrimary) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    game.moveTo(
      ((event.clientX - bounds.left) * GAME_WIDTH) / bounds.width,
      ((event.clientY - bounds.top) * GAME_HEIGHT) / bounds.height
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
    <GamePage
      gameKey={GAME_KEY_COIN_CAPTURE}
      title={t('Coin Capture Operation')}
      icon={Gamepad2}
      arenaLabel={t('Game arena')}
      className='border-[#58614a] bg-[#17211e] text-[#eaf2ea]'
      playing={playing}
      hud={
        <dl className='game-stats grid-cols-4 *:bg-[#222820] [&_dt]:text-[#aebdb2]'>
          <div>
            <dt>{t('Round score')}</dt>
            <dd className='text-[#f1cb73]'>
              {formatNumber(snapshot.score, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Time remaining')}</dt>
            <dd
              className={
                snapshot.seconds <= 10
                  ? 'text-[#ee8283] motion-safe:animate-pulse'
                  : undefined
              }
            >
              {formatNumber(snapshot.seconds, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Combo multiplier')}</dt>
            <dd className='text-[#8ce0bb]'>
              ×{formatNumber(snapshot.multiplier, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Alert status')}</dt>
            <dd className='text-[#f1cb73]'>{alertStatus}</dd>
          </div>
        </dl>
      }
      footer={
        <footer className='game-notes text-[#aebdb2]'>
          <span>
            {t('{{seconds}} seconds · Once daily · Max {{score}} points', {
              seconds: GAME_DURATION,
              score: MAX_SCORE,
            })}
          </span>
          <span>{t('Mouse / touch / arrow keys / WASD')}</span>
        </footer>
      }
    >
      {/* A spatial canvas control preserves the server's 900×540 coordinates at every display size. */}
      <canvas
        ref={game.canvasRef}
        width={GAME_WIDTH}
        height={GAME_HEIGHT}
        tabIndex={playing ? 0 : -1}
        aria-label={t(
          'Move with the mouse, touch, arrow keys or WASD. Collect coins and avoid patrols.'
        )}
        className='touch-none rounded-lg ring-1 ring-[#58614a] outline-none select-none focus-visible:ring-2 focus-visible:ring-[#f1cb73] focus-visible:ring-inset'
        onPointerMove={movePointer}
        onPointerEnter={movePointer}
        onPointerDown={(event) => {
          if (!playing || !event.isPrimary) return
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.focus({ preventScroll: true })
          movePointer(event)
        }}
        onKeyDown={moveKeyboard}
      />
      {!playing && (
        <div className='absolute inset-0 flex overflow-y-auto overscroll-contain rounded-lg bg-[#111813e6] p-3 text-center backdrop-blur-sm'>
          <div className='m-auto flex w-full max-w-md flex-col items-center gap-3'>
            {game.loading ? (
              <LoadingState inline size='sm' message={t('Loading...')} />
            ) : (
              <>
                <h3 className='text-xl font-black text-balance @sm:text-2xl'>
                  {overlayTitle}
                </h3>
                {(snapshot.mode === 'over' || snapshot.mode === 'settling') && (
                  <p
                    role='status'
                    className='text-lg font-black text-[#f1cb73]'
                  >
                    {t('Final score: {{score}}', {
                      score: formatNumber(snapshot.score, locale),
                    })}
                  </p>
                )}
                {game.error ? (
                  <ErrorState
                    title={
                      snapshot.mode === 'settling'
                        ? t('Failed to settle the game; please retry')
                        : t('Failed to load the game')
                    }
                    description={getServerErrorMessage(game.error)}
                    onRetry={game.retry}
                    className='min-h-0 p-2'
                  />
                ) : (
                  <>
                    <p className='text-sm leading-relaxed text-[#c8d2c8]'>
                      {overlayMessage}
                    </p>
                    {snapshot.mode === 'over' && (
                      <p className='text-sm text-[#8ce0bb]'>
                        {t('Quota earned: {{amount}}', {
                          amount: game.rewardAmount,
                        })}
                      </p>
                    )}
                    {snapshot.mode === 'ready' && (
                      <Button
                        type='button'
                        size='lg'
                        className='min-h-12 bg-[#e8cd82] px-5 font-bold text-[#2a281a] hover:bg-[#f1db9b]'
                        disabled={!game.available || game.starting}
                        onClick={game.start}
                      >
                        {game.starting ? t('Starting...') : t('Start action')}
                      </Button>
                    )}
                    {(snapshot.mode === 'locked' ||
                      snapshot.mode === 'over') && (
                      <Link
                        to='/game-center'
                        className='inline-flex min-h-11 items-center text-sm font-semibold text-[#f1cb73] underline underline-offset-4'
                      >
                        {t('Back to Game Center')}
                      </Link>
                    )}
                    {snapshot.mode === 'over' && (
                      <p className='text-xs text-[#c8d2c8]'>
                        {t('Today’s game is complete. Come back tomorrow.')}
                      </p>
                    )}
                    {snapshot.mode === 'settling' && (
                      <LoadingState inline size='sm' />
                    )}
                    {!game.available && (
                      <p className='text-xs'>
                        {t('Canvas is unavailable in this browser.')}
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </GamePage>
  )
}
