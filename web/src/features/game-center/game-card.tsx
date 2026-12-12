/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import {
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Coins,
  Gem,
  LockKeyhole,
  Orbit,
  Play,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import type { GameCardState } from '../games/availability'
import type { GameKey } from '../games/types'

type GameCardProps = {
  gameKey: GameKey
  title: string
  tagline: string
  duration: string
  mechanic: string
  state: GameCardState
  onAction: () => void
  onShowGuide: () => void
}

const theme = {
  coin_capture: {
    art: CoinArt,
    icon: Coins,
    action: 'bg-[#1d6658] text-white hover:bg-[#25796a]',
    edge: 'border-emerald-400/25',
    wash: 'from-[#102c29] via-[#14251f] to-[#191812]',
    glow: 'bg-emerald-300/20',
    accent: 'text-[#f2ce79]',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
  },
  vault_dive: {
    art: VaultArt,
    icon: Gem,
    action: 'bg-[#8a5d18] text-white hover:bg-[#a36e1e]',
    edge: 'border-amber-400/25',
    wash: 'from-[#2a1810] via-[#211516] to-[#17121c]',
    glow: 'bg-rose-300/20',
    accent: 'text-[#ffd47d]',
    badge: 'border-rose-400/30 bg-rose-400/10 text-rose-200',
  },
  star_pinball: {
    art: StarArt,
    icon: Orbit,
    action: 'bg-[#5841b2] text-white hover:bg-[#6a50ca]',
    edge: 'border-violet-400/30',
    wash: 'from-[#101535] via-[#1b1643] to-[#372163]',
    badge: 'border-cyan-300/30 bg-cyan-300/10 text-cyan-100',
  },
} as const

function StarArt() {
  return (
    <svg
      className='absolute inset-0 size-full'
      viewBox='0 0 360 166'
      preserveAspectRatio='xMidYMid slice'
      aria-hidden='true'
    >
      <defs>
        <radialGradient id='star-core'>
          <stop stopColor='#ffffff' />
          <stop offset='.15' stopColor='#a3faff' />
          <stop offset='.44' stopColor='#448afa' stopOpacity='.65' />
          <stop offset='1' stopColor='#7944f8' stopOpacity='0' />
        </radialGradient>
        <linearGradient id='star-streak'>
          <stop stopColor='#6c5cee' stopOpacity='0' />
          <stop offset='1' stopColor='#b7feff' />
        </linearGradient>
      </defs>
      <g transform='rotate(-24 185 45)'>
        <ellipse
          cx='180'
          cy='44'
          rx='152'
          ry='41'
          stroke='#a0adff'
          strokeOpacity='.26'
          fill='none'
        />
        <ellipse
          cx='180'
          cy='44'
          rx='202'
          ry='55'
          stroke='#cf88ff'
          strokeOpacity='.18'
          fill='none'
        />
        <path d='M35 56 L189 34 L189 52Z' fill='url(#star-streak)' />
        <circle cx='190' cy='43' r='65' fill='url(#star-core)' />
        <circle cx='190' cy='43' r='22' stroke='#86f7ff' fill='none' />
        <circle cx='190' cy='43' r='10' fill='white' />
      </g>
      <path
        d='M78 3 103 40 154 23 M243 74 296 54 342 83'
        fill='none'
        stroke='#b9b0ff'
        strokeOpacity='.6'
      />
      {[
        [78, 3],
        [103, 40],
        [154, 23],
        [243, 74],
        [296, 54],
        [342, 83],
        [203, 92],
        [58, 67],
      ].map(([left, top]) => (
        <path
          key={left}
          transform={`translate(${left} ${top})`}
          fill='#e4eaff'
          d='M0 -8 Q0 0 7 0 Q0 0 0 8 Q0 0 -7 0 Q0 0 0 -8'
        />
      ))}
      <rect y='70' width='360' height='96' fill='#0f0e27' opacity='.47' />
    </svg>
  )
}

function CoinArt() {
  const coins = [
    [18, 24, 12],
    [38, 64, 8],
    [67, 30, 10],
    [80, 72, 14],
    [50, 45, 17],
  ] as const
  return (
    <div className='absolute inset-0 overflow-hidden' aria-hidden='true'>
      <div className='absolute -top-14 -right-8 size-44 rounded-full bg-emerald-300/15 blur-2xl' />
      <div className='absolute top-8 left-3 h-44 w-12 -rotate-12 rounded-full bg-[#f1cf79]/16 blur-xl' />
      {coins.map(([left, top, size]) => (
        <span
          key={`${left}-${top}`}
          className='absolute rounded-full border border-[#f7df9a]/70 bg-[#d5a943] shadow-[0_0_18px_rgba(242,206,121,.35)]'
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: size,
            height: size,
          }}
        >
          <span className='absolute inset-[26%] rounded-full border border-[#fff1bd]/80 bg-[#f4d781]' />
        </span>
      ))}
      <span className='absolute top-[8%] left-[43%] h-36 w-28 origin-top rotate-[18deg] rounded-b-full bg-gradient-to-b from-amber-200/28 to-transparent' />
      <Coins className='absolute right-4 bottom-4 size-16 text-emerald-100/15' />
    </div>
  )
}

function VaultArt() {
  return (
    <div className='absolute inset-0 overflow-hidden' aria-hidden='true'>
      <div className='absolute -top-10 -left-8 size-44 rounded-full bg-amber-300/15 blur-2xl' />
      <div className='absolute -right-8 -bottom-12 size-48 rounded-full bg-rose-400/15 blur-2xl' />
      <span className='absolute top-6 left-[15%] size-3 rotate-45 bg-[#ffcf73] shadow-[0_0_16px_rgba(255,207,115,.8)]' />
      <span className='absolute top-[42%] left-[63%] size-4 rotate-45 bg-[#f18dca] shadow-[0_0_18px_rgba(241,141,202,.75)]' />
      <span className='absolute top-[62%] left-[27%] size-3 rotate-45 bg-[#7ce1cc] shadow-[0_0_16px_rgba(124,225,204,.7)]' />
      <span className='absolute top-[20%] left-[73%] size-2 rotate-45 bg-white/80' />
      <div className='absolute right-6 bottom-0 h-28 w-20 rounded-t-md border border-amber-200/25 bg-gradient-to-b from-amber-200/18 to-transparent'>
        <span className='absolute top-5 left-1/2 h-12 w-px -translate-x-1/2 bg-amber-100/35' />
        <span className='absolute inset-x-5 top-1/2 h-px bg-amber-100/35' />
      </div>
      <div className='absolute bottom-6 left-4 flex gap-1.5'>
        <span className='h-1.5 w-14 rounded-full bg-[#ff7068]/40' />
        <span className='h-1.5 w-7 rounded-full bg-[#ff7068]/20' />
      </div>
      <Gem className='absolute top-4 left-4 size-14 text-amber-100/10' />
    </div>
  )
}

export function GameCover(props: {
  gameKey: GameKey
  className?: string
  children: ReactNode
}) {
  const colors = theme[props.gameKey]
  return (
    <div
      className={cn(
        'relative isolate overflow-hidden bg-linear-to-br text-white',
        colors.edge,
        colors.wash,
        props.className
      )}
    >
      <colors.art />
      {props.children}
    </div>
  )
}

export function GameIcon(props: { gameKey: GameKey }) {
  const Icon = theme[props.gameKey].icon
  return (
    <span className='grid size-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-black/20 text-white backdrop-blur-sm'>
      <Icon className='size-5' aria-hidden />
    </span>
  )
}

export function GameCard(props: GameCardProps) {
  const { t } = useTranslation()
  const colors = theme[props.gameKey]
  let actionLabel = t('Choose game')
  let actionIcon = <Play className='size-4' aria-hidden='true' />
  if (props.state === 'playing') {
    actionLabel = t('Continue run')
    actionIcon = <ChevronRight className='size-4' aria-hidden='true' />
  } else if (props.state === 'completed') {
    actionLabel = t('View result')
    actionIcon = <CheckCircle2 className='size-4' aria-hidden='true' />
  } else if (props.state === 'locked') {
    actionLabel = t('Locked until tomorrow')
    actionIcon = <LockKeyhole className='size-4' aria-hidden='true' />
  }

  return (
    <Card
      className={cn(
        '@container w-full min-w-0 gap-0 overflow-hidden border py-0 shadow-none',
        colors.edge,
        props.state === 'locked' && 'opacity-70'
      )}
    >
      <GameCover
        gameKey={props.gameKey}
        className='min-h-38 border-b @xs:min-h-44'
      >
        <div className='relative flex h-full flex-col justify-between p-3 @xs:p-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <GameIcon gameKey={props.gameKey} />
            <div className='flex flex-wrap items-center justify-end gap-2'>
              <Badge className={colors.badge}>
                {props.state === 'available' && t('Ready')}
                {props.state === 'playing' && t('In progress')}
                {props.state === 'completed' && t('Completed')}
                {props.state === 'locked' && t('Locked')}
              </Badge>
              <Button
                type='button'
                variant='ghost'
                size='xs'
                className='relative rounded-full border-0 bg-black/25 px-1.5 text-white/90 backdrop-blur-sm hover:bg-black/40 hover:text-white dark:hover:bg-black/40 any-pointer-coarse:after:absolute any-pointer-coarse:after:inset-x-0 any-pointer-coarse:after:-inset-y-2.5'
                onClick={props.onShowGuide}
                aria-label={`${t('How to play')}: ${props.title}`}
              >
                <CircleHelp className='size-3' aria-hidden='true' />
                {t('How to play')}
              </Button>
            </div>
          </div>
          <div className='mt-4'>
            <h3 className='text-xl font-black tracking-tight text-white'>
              {props.title}
            </h3>
            <p className='mt-1 max-w-[28rem] text-xs leading-relaxed text-white/85'>
              {props.tagline}
            </p>
          </div>
        </div>
      </GameCover>
      <div className='flex flex-1 flex-col gap-3 p-3 @xs:gap-4 @xs:p-4'>
        <dl className='grid grid-cols-2 gap-3 text-xs'>
          <div className='bg-muted/30 rounded-lg border px-3 py-2'>
            <dt className='text-muted-foreground'>{t('Run length')}</dt>
            <dd className='mt-1 font-semibold'>{props.duration}</dd>
          </div>
          <div className='bg-muted/30 rounded-lg border px-3 py-2'>
            <dt className='text-muted-foreground'>{t('Core mechanic')}</dt>
            <dd className='mt-1 font-semibold'>{props.mechanic}</dd>
          </div>
        </dl>
        {props.state !== 'completed' && (
          <p className='text-muted-foreground text-xs'>
            {props.state === 'locked'
              ? t('Another game was selected for today’s attempt.')
              : t(
                  'Choose carefully: starting a game uses today’s only attempt.'
                )}
          </p>
        )}
        <Button
          type='button'
          size='lg'
          variant={props.state === 'locked' ? 'outline' : 'default'}
          className={cn(
            'mt-auto h-auto min-h-11 w-full py-2 font-bold whitespace-normal',
            props.state === 'available' && colors.action
          )}
          disabled={props.state === 'locked'}
          onClick={props.onAction}
          aria-label={`${actionLabel}: ${props.title}`}
        >
          {actionLabel}
          {actionIcon}
        </Button>
      </div>
    </Card>
  )
}
