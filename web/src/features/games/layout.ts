/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useEffect, useRef, useState } from 'react'

import { useMediaQuery } from '@/hooks/use-media-query'

export function useGameLayout(playing: boolean) {
  const arena = useRef<HTMLElement>(null)
  const [display, setDisplay] = useState<'auto' | 'full' | 'inline'>('auto')
  const compact = useMediaQuery(
    '(max-width: 767px), (max-height: 540px), (pointer: coarse) and (max-width: 1024px)'
  )
  const immersive =
    display === 'full' || (display === 'auto' && compact && playing)

  useEffect(() => {
    if (!immersive) return
    function change(): void {
      if (!document.fullscreenElement) setDisplay('inline')
    }
    function escape(event: KeyboardEvent): void {
      if (event.key === 'Escape') change()
    }
    document.addEventListener('fullscreenchange', change)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      document.removeEventListener('keydown', escape)
    }
  }, [immersive])

  function toggleFullscreen(): void {
    const panel = arena.current
    if (!panel) return
    if (immersive) {
      setDisplay('inline')
      if (document.fullscreenElement === panel) {
        void document.exitFullscreen().catch(() => undefined)
      }
    } else {
      setDisplay('full')
      void panel.requestFullscreen?.().catch(() => undefined)
    }
    if (playing) panel.querySelector('canvas')?.focus({ preventScroll: true })
  }

  return {
    arena,
    immersive,
    toggleFullscreen,
  }
}
