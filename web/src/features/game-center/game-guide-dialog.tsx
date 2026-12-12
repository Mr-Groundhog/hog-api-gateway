/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { Crosshair, Gamepad2, Gem, Lightbulb } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'

import { GAME_KEY_VAULT_DIVE, type GameKey } from '../games/types'

type GameGuideDialogProps = {
  gameKey: GameKey | null
  onOpenChange: (open: boolean) => void
}

export function GameGuideDialog(props: GameGuideDialogProps) {
  const { t } = useTranslation()
  const isVaultDive = props.gameKey === GAME_KEY_VAULT_DIVE
  const title = isVaultDive ? t('Vault Dive') : t('Coin Capture Operation')
  const objective = isVaultDive
    ? t(
        'Descend through three vault layers, collect the treasure that keeps appearing and be inside the elevator when its countdown ends.'
      )
    : t(
        'Collect coins, build combos and avoid patrol lights. Magnets, smoke and multiplier gems activate automatically.'
      )
  const tip = isVaultDive
    ? t(
        'Treasure keeps appearing on every layer. The elevator opens for the final 5 seconds; be inside when the countdown ends to descend. Missing it costs one heart; with no hearts left, the run ends.'
      )
    : t('Chain coin pickups to build a combo multiplier.')

  return (
    <Dialog
      open={props.gameKey !== null}
      onOpenChange={props.onOpenChange}
      title={t('How to play')}
      description={title}
      contentClassName='sm:max-w-lg'
    >
      <dl className='grid gap-3'>
        <div className='bg-muted/30 flex gap-3 rounded-xl border p-4'>
          <Crosshair
            className='text-muted-foreground mt-0.5 size-4 shrink-0'
            aria-hidden='true'
          />
          <div>
            <dt className='text-sm font-semibold'>{t('Objective')}</dt>
            <dd className='text-muted-foreground mt-1 text-sm leading-relaxed'>
              {objective}
            </dd>
          </div>
        </div>
        <div className='bg-muted/30 flex gap-3 rounded-xl border p-4'>
          <Lightbulb
            className='text-muted-foreground mt-0.5 size-4 shrink-0'
            aria-hidden='true'
          />
          <div>
            <dt className='text-sm font-semibold'>{t('Tip')}</dt>
            <dd className='text-muted-foreground mt-1 text-sm leading-relaxed'>
              {tip}
            </dd>
          </div>
        </div>
        {isVaultDive && (
          <div className='bg-muted/30 flex gap-3 rounded-xl border p-4'>
            <Gem
              className='text-muted-foreground mt-0.5 size-4 shrink-0'
              aria-hidden='true'
            />
            <div>
              <dt className='text-sm font-semibold'>{t('Power-ups')}</dt>
              <dd className='text-muted-foreground mt-1 text-sm leading-relaxed'>
                {t(
                  'Shield absorbs one hit · Magnet pulls treasure · Speed boosts movement'
                )}
              </dd>
            </div>
          </div>
        )}
        <div className='bg-muted/30 flex gap-3 rounded-xl border p-4'>
          <Gamepad2
            className='text-muted-foreground mt-0.5 size-4 shrink-0'
            aria-hidden='true'
          />
          <div>
            <dt className='text-sm font-semibold'>{t('Controls')}</dt>
            <dd className='text-muted-foreground mt-1 text-sm leading-relaxed'>
              {t('Mouse / touch / arrow keys / WASD')}
            </dd>
          </div>
        </div>
      </dl>
    </Dialog>
  )
}
