import { Link } from '@tanstack/react-router'
import {
  Clock3,
  Expand,
  Minimize,
  Orbit,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import { GameBreadcrumb } from '@/features/games/components/game-breadcrumb'
import { GameLeaderboard } from '@/features/games/components/game-leaderboard'
import { GAME_KEY_STAR_PINBALL } from '@/features/games/types'
import { useMediaQuery } from '@/hooks/use-media-query'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getServerErrorMessage } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import '@/styles/star-pinball.css'

import { HEIGHT, WIDTH, MAX_SCORE, aimAt } from './game'
import { usePinball } from './use-pinball'

function PinballOverlay({ game }: { game: ReturnType<typeof usePinball> }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  if (game.loading) return <LoadingState message={t('Loading...')} />
  if (game.error) {
    return (
      <ErrorState
        title={
          game.active
            ? t('Failed to settle the game; please retry')
            : t('Failed to load the game')
        }
        description={getServerErrorMessage(game.error)}
        onRetry={game.retry}
      />
    )
  }
  if (game.active && game.supported) {
    return (
      <LoadingState message={t('Your score and quota are being confirmed')} />
    )
  }
  if (game.locked || game.completed) {
    return (
      <>
        <Trophy className='size-10 text-amber-200' aria-hidden />
        {game.locked ? (
          <p>
            {t(
              'You can play only one game per day. Return to the Game Center to continue today’s selected game.'
            )}
          </p>
        ) : (
          <>
            <h3 className='text-lg font-bold'>{t('Run complete')}</h3>
            <p className='text-2xl font-black text-amber-200' role='status'>
              {t('Final score: {{score}}', {
                score: formatNumber(game.score, locale),
              })}
            </p>
            <p>{t('Quota earned: {{amount}}', { amount: game.reward })}</p>
          </>
        )}
        <Link
          className='inline-flex min-h-12 items-center text-cyan-200 underline'
          to='/game-center'
        >
          {t('Back to Game Center')}
        </Link>
      </>
    )
  }
  if (!game.supported) {
    return <p>{t('Canvas is unavailable in this browser.')}</p>
  }
  if (!game.available) return <p>{t('Game Center is currently unavailable')}</p>
  return (
    <>
      <div className='relative grid size-16 place-items-center rounded-full border border-cyan-200/40 bg-blue-500/20 shadow-[0_0_45px_#60a5fa80]'>
        <Orbit className='size-12 text-cyan-100' aria-hidden />
        <Sparkles
          className='absolute -top-1 -right-3 size-6 text-violet-200'
          aria-hidden
        />
      </div>
      <h3 className='text-3xl font-black tracking-tight'>
        {t('Star Pinball')}
      </h3>
      <p className='font-bold text-cyan-200'>
        {t('50 seconds · 3 star maps · Up to {{score}} points', {
          score: formatNumber(MAX_SCORE, locale),
        })}
      </p>
      <p>
        {t(
          'Drag to aim, release to launch and tap again to burst. Or use the left and right arrows and Space.'
        )}
      </p>
      <p>
        {t(
          'Light all five stars in a constellation to trigger a chain reaction.'
        )}
      </p>
      <Button
        type='button'
        className='mt-1 h-12 w-full max-w-60 bg-cyan-200 text-base font-black text-indigo-950 hover:bg-cyan-100'
        disabled={game.starting}
        onClick={game.start}
      >
        <Zap aria-hidden />
        {game.starting ? t('Starting...') : t('Start game')}
      </Button>
      <p className='text-xs text-indigo-200'>
        {t('One attempt per day')} ·{' '}
        {t(
          'The timer starts immediately. Leaving the page does not pause the run.'
        )}
      </p>
    </>
  )
}

export function StarPinball() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const game = usePinball()
  const snapshot = game.snapshot
  const arena = useRef<HTMLElement>(null)
  const pointer = useRef<number | null>(null)
  const [full, setFull] = useState(false)
  const [inline, setInline] = useState(false)
  const [showRankings, setShowRankings] = useState(false)
  const compact = useMediaQuery('(max-width: 767px), (max-height: 500px)')
  const playing =
    game.active && game.supported && !game.error && !game.confirming
  const immersive = full || (playing && compact && !inline)
  const stages = [t('First Light'), t('Space Rift'), t('Supernova')]
  const stage = Math.min(2, snapshot.stage)

  useEffect(() => {
    function change(): void {
      setFull(
        !!document.fullscreenElement &&
          document.fullscreenElement === arena.current
      )
    }
    function escape(event: globalThis.KeyboardEvent): void {
      if (event.key === 'Escape' && !document.fullscreenElement) {
        setFull(false)
        setInline(true)
      }
    }
    document.addEventListener('fullscreenchange', change)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  async function toggleFull(): Promise<void> {
    if (immersive) {
      setInline(true)
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => undefined)
      }
      setFull(false)
    } else {
      setFull(true)
      await arena.current?.requestFullscreen?.().catch(() => undefined)
    }
  }

  function aim(event: PointerEvent<HTMLCanvasElement>): void {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    game.aim(
      aimAt({
        x: ((event.clientX - bounds.left) * WIDTH) / bounds.width,
        y: ((event.clientY - bounds.top) * HEIGHT) / bounds.height,
      })
    )
  }

  function press(event: PointerEvent<HTMLCanvasElement>): void {
    if (!event.isPrimary || event.button !== 0 || !playing) return
    event.currentTarget.focus({ preventScroll: true })
    if (game.input('burst')) return
    pointer.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    aim(event)
  }

  function release(event: PointerEvent<HTMLCanvasElement>): void {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    aim(event)
    game.input('launch')
  }

  function keyboard(event: KeyboardEvent<HTMLCanvasElement>): void {
    if (!playing) return
    switch (event.key) {
      case 'ArrowLeft':
        game.turn(-10)
        break
      case 'ArrowRight':
        game.turn(10)
        break
      case ' ':
        if (!event.repeat) game.input('toggle')
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <>
      <SectionPageLayout fixedContent>
        <SectionPageLayout.Breadcrumb>
          <GameBreadcrumb current={t('Star Pinball')} />
        </SectionPageLayout.Breadcrumb>
        <SectionPageLayout.Title>
          <span className='inline-flex items-center gap-2'>
            <Orbit className='size-5' aria-hidden />
            {t('Star Pinball')}
          </span>
        </SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          {compact && !game.active && (
            <Button
              type='button'
              variant='outline'
              className='min-h-12'
              onClick={() => setShowRankings(true)}
            >
              <Trophy aria-hidden />
              {t('Player rankings')}
            </Button>
          )}
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div className='mx-auto flex h-full min-h-0 max-w-5xl justify-center gap-4'>
            <section
              ref={arena}
              aria-label={t('Star Pinball')}
              className={cn(
                'star-arena',
                immersive && 'star-arena-full',
                playing && 'star-arena-playing'
              )}
            >
              <header className='star-arena-hud'>
                <div className='flex min-w-0 flex-1 flex-wrap items-center justify-evenly gap-2 font-bold tabular-nums'>
                  <span className='flex items-center gap-1 text-amber-200'>
                    <Sparkles className='size-4' aria-hidden />
                    <span className='sr-only'>{t('Score')}</span>
                    {formatNumber(game.score, locale)}
                  </span>
                  <span
                    title={stages[stage]}
                    className='flex items-center gap-1 text-cyan-200'
                  >
                    <Orbit className='size-4' aria-hidden />
                    <span className='hidden sm:inline'>{stages[stage]}</span>
                    <span className='sm:hidden'>
                      {formatNumber(stage + 1, locale)}/3
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex items-center gap-1',
                      snapshot.seconds <= 5 && 'text-rose-300'
                    )}
                  >
                    <Clock3 className='size-4' aria-hidden />
                    <span className='sr-only'>{t('Time remaining')}</span>
                    {t('{{seconds}}s', {
                      seconds: formatNumber(snapshot.seconds, locale),
                    })}
                  </span>
                </div>
                <div className='flex'>
                  <Button
                    size='icon'
                    variant='ghost'
                    type='button'
                    className='size-12'
                    aria-label={
                      game.muted ? t('Enable game sound') : t('Mute game sound')
                    }
                    onClick={game.toggleAudio}
                  >
                    {game.muted ? (
                      <VolumeX aria-hidden />
                    ) : (
                      <Volume2 aria-hidden />
                    )}
                  </Button>
                  <Button
                    size='icon'
                    variant='ghost'
                    type='button'
                    className='size-12'
                    aria-label={
                      immersive ? t('Exit fullscreen') : t('Fullscreen')
                    }
                    onClick={toggleFull}
                  >
                    {immersive ? (
                      <Minimize aria-hidden />
                    ) : (
                      <Expand aria-hidden />
                    )}
                  </Button>
                </div>
              </header>
              <div className='star-arena-field'>
                <canvas
                  ref={game.canvasRef}
                  tabIndex={playing ? 0 : -1}
                  aria-label={t(
                    'Drag to aim, release to launch and tap again to burst. Or use the left and right arrows and Space.'
                  )}
                  className='aspect-[4/5] w-[min(100cqw,80cqh)] cursor-crosshair touch-none rounded-xl border border-indigo-400/40 outline-none select-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-inset'
                  onPointerDown={press}
                  onPointerMove={(event) => {
                    if (
                      pointer.current === event.pointerId ||
                      (event.pointerType === 'mouse' && !snapshot.flying)
                    ) {
                      aim(event)
                    }
                  }}
                  onLostPointerCapture={() => {
                    pointer.current = null
                  }}
                  onPointerUp={release}
                  onPointerCancel={() => {
                    pointer.current = null
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onKeyDown={keyboard}
                />
                {!playing && (
                  <div className='star-arena-overlay absolute inset-0 flex overflow-y-auto rounded-xl p-3 text-center'>
                    <div className='m-auto flex w-full max-w-sm flex-col items-center gap-3 py-3'>
                      <PinballOverlay game={game} />
                    </div>
                  </div>
                )}
              </div>
              {playing && (
                <footer className='star-arena-action'>
                  <Button
                    className='h-12 w-full max-w-sm bg-cyan-200 font-bold text-indigo-950 hover:bg-cyan-100 disabled:bg-indigo-900 disabled:text-indigo-100 disabled:opacity-100'
                    type='button'
                    disabled={!snapshot.flying}
                    onPointerDown={(event) => {
                      if (event.button === 0) {
                        event.preventDefault()
                        game.input('burst')
                      }
                    }}
                    onClick={(event) => {
                      if (event.detail === 0) game.input('burst')
                    }}
                  >
                    <Zap aria-hidden />
                    {snapshot.flying
                      ? t('Burst now')
                      : t('Drag to aim · Release to launch')}
                  </Button>
                </footer>
              )}
            </section>
            {!compact && !full && (
              <div className='h-full w-56 shrink-0'>
                <GameLeaderboard gameKey={GAME_KEY_STAR_PINBALL} />
              </div>
            )}
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <Dialog
        open={showRankings && compact && !game.active}
        onOpenChange={setShowRankings}
        title={t('Player rankings')}
      >
        <div className='h-[60dvh]'>
          <GameLeaderboard gameKey={GAME_KEY_STAR_PINBALL} />
        </div>
      </Dialog>
    </>
  )
}
