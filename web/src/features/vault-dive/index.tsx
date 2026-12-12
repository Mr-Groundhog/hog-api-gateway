/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { Gem, Heart } from 'lucide-react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { GamePage } from '@/features/games/components/game-page'
import { GAME_KEY_VAULT_DIVE } from '@/features/games/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'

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
  const snapshot = game.snapshot
  const playing = snapshot.mode === 'playing'
  const elevatorLabel = snapshot.elevatorOpen ? t('Open') : t('Sealed')

  function movePointer(event: PointerEvent<HTMLCanvasElement>): void {
    if (!playing || !event.isPrimary) return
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
    <GamePage
      gameKey={GAME_KEY_VAULT_DIVE}
      title={t('Vault Dive')}
      icon={Gem}
      arenaLabel={t('Vault arena')}
      className='border-[#63542d] bg-[#0d191a] text-[#edf5ec]'
      playing={playing}
      hud={
        <dl className='game-stats grid-cols-5 *:bg-[#172625] [&_dt]:text-[#a9c5bb]'>
          <div>
            <dt>{t('Score')}</dt>
            <dd className='text-[#ffd66e]'>
              {formatNumber(snapshot.score, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Time remaining')}</dt>
            <dd
              className={
                snapshot.seconds <= 10
                  ? 'text-[#ff8c82] motion-safe:animate-pulse'
                  : undefined
              }
            >
              {formatNumber(snapshot.seconds, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Hearts')}</dt>
            <dd
              className='flex items-center justify-center gap-1 text-[#ff8c82]'
              aria-label={t('{{hearts}} hearts remaining', {
                hearts: snapshot.hearts,
              })}
            >
              <Heart className='size-4 fill-current' aria-hidden />
              {formatNumber(snapshot.hearts, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Layer')}</dt>
            <dd className='text-[#7de0c1]'>
              {formatNumber(snapshot.layer, locale)}/
              {formatNumber(VAULT_LAYER_COUNT, locale)}
            </dd>
          </div>
          <div>
            <dt>{t('Elevator')}</dt>
            <dd
              className={
                snapshot.elevatorOpen ? 'text-[#ffd66e]' : 'text-[#a9c5bb]'
              }
            >
              {elevatorLabel}
            </dd>
          </div>
        </dl>
      }
      footer={
        <footer className='game-notes text-[#a9c5bb]'>
          {!playing && (
            <span>
              {t(
                '{{seconds}} seconds · {{layers}} layers · Once daily · Max {{score}} points',
                {
                  seconds: VAULT_DURATION,
                  layers: VAULT_LAYER_COUNT,
                  score: VAULT_MAX_SCORE,
                }
              )}
            </span>
          )}
          {playing ? (
            <span>
              {t(
                'Treasure keeps appearing. Elevators open for the final 5 seconds of each layer; be inside when the countdown ends to descend. Missing it costs one heart.'
              )}
            </span>
          ) : (
            <span>{t('Mouse / touch / arrow keys / WASD')}</span>
          )}
        </footer>
      }
    >
      <canvas
        ref={game.canvasRef}
        width={VAULT_WIDTH}
        height={VAULT_HEIGHT}
        tabIndex={playing ? 0 : -1}
        aria-label={t(
          'Move with the mouse, touch, arrow keys or WASD. Collect vault treasure, avoid security and reach the elevator.'
        )}
        className='touch-none rounded-lg ring-1 ring-[#63542d] outline-none select-none focus-visible:ring-2 focus-visible:ring-[#ffd66e] focus-visible:ring-inset'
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
        <VaultGameOverlay
          snapshot={snapshot}
          loading={game.loading}
          error={game.error}
          available={game.available}
          starting={game.starting}
          rewardAmount={game.rewardAmount}
          onRequestStart={game.start}
          onRetry={game.retry}
        />
      )}
    </GamePage>
  )
}
