/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getServerErrorMessage } from '@/lib/server-error-message'

import type { VaultSnapshot } from './game'

type VaultGameOverlayProps = {
  snapshot: VaultSnapshot
  loading: boolean
  error: unknown
  available: boolean
  starting: boolean
  rewardAmount: string
  compact: boolean
  onRequestStart: () => void
  onRetry: () => void
}

export function VaultGameOverlay(props: VaultGameOverlayProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  let title = t('Vault Dive')
  let message = t(
    'Descend through three vault layers, collect the treasure that keeps appearing and be inside the elevator when its countdown ends.'
  )
  if (props.snapshot.mode === 'locked') {
    title = t('Another game is selected today')
    message = t(
      'You can play only one game per day. Return to the Game Center to continue today’s selected game.'
    )
  } else if (props.snapshot.mode === 'settling') {
    title = t('Verifying the vault run')
    message = t('Your score and quota are being confirmed')
  } else if (props.snapshot.mode === 'over') {
    title = t('Run complete')
    message = t('Quota has been added to your account')
    if (props.snapshot.outcome === 'escaped') {
      title = t('Vault cleared')
    } else if (props.snapshot.outcome === 'caught') {
      title = t('Run ended')
    } else if (props.snapshot.outcome === 'missed') {
      title = t('Elevator missed')
      message = t('The elevator left without you. The run has ended.')
    }
  }

  return (
    <div className='absolute inset-0 grid place-items-center overflow-y-auto bg-[#081112ea] p-2 text-center backdrop-blur-sm'>
      <div className='flex max-h-full w-full max-w-md flex-col items-center gap-2 overflow-y-auto py-1'>
        {props.loading ? (
          <LoadingState inline size='sm' message={t('Loading...')} />
        ) : (
          <>
            <h3
              className={
                props.compact ? 'text-sm font-black' : 'text-2xl font-black'
              }
            >
              {title}
            </h3>
            {(props.snapshot.mode === 'over' ||
              props.snapshot.mode === 'settling') && (
              <p role='status' className='text-lg font-black text-[#ffd66e]'>
                {t('Final score: {{score}}', {
                  score: formatNumber(props.snapshot.score, locale),
                })}
              </p>
            )}
            {props.error ? (
              <ErrorState
                title={
                  props.snapshot.mode === 'settling'
                    ? t('Failed to settle the game; please retry')
                    : t('Failed to load the game')
                }
                description={getServerErrorMessage(props.error)}
                onRetry={props.onRetry}
                className='min-h-0 p-2'
              />
            ) : (
              <>
                {!props.compact && (
                  <p className='text-sm leading-relaxed text-[#c4d1cc]'>
                    {message}
                  </p>
                )}
                {props.snapshot.mode === 'ready' && (
                  <>
                    <p className='text-xs text-[#8fa9a0]'>
                      {t(
                        'The timer starts immediately. Leaving the page does not pause the run.'
                      )}
                    </p>
                    <Button
                      type='button'
                      size={props.compact ? 'sm' : 'lg'}
                      className='bg-[#f0c85d] px-4 font-bold text-[#231d0e] hover:bg-[#ffdb7c]'
                      disabled={!props.available || props.starting}
                      onClick={props.onRequestStart}
                    >
                      {props.starting ? t('Starting...') : t('Enter the vault')}
                    </Button>
                  </>
                )}
                {props.snapshot.mode === 'locked' && (
                  <Link
                    to='/game-center'
                    className='text-sm font-semibold text-[#ffd66e] underline underline-offset-4'
                  >
                    {t('Back to Game Center')}
                  </Link>
                )}
                {props.snapshot.mode === 'over' && (
                  <>
                    <p className='text-sm text-[#7de0c1]'>
                      {t('Quota earned: {{amount}}', {
                        amount: props.rewardAmount,
                      })}
                    </p>
                    <p className='text-xs text-[#c4d1cc]'>
                      {t('Today’s game is complete. Come back tomorrow.')}
                    </p>
                    <Link
                      to='/game-center'
                      className='text-sm font-semibold text-[#ffd66e] underline underline-offset-4'
                    >
                      {t('Back to Game Center')}
                    </Link>
                  </>
                )}
                {props.snapshot.mode === 'settling' && (
                  <LoadingState inline size='sm' />
                )}
                {!props.available && (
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
  )
}
