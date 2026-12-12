import { describe, expect, it } from 'vitest'

import { PinballGame, aimAt, direction, type Stage } from '../game'

function stage(
  endMs: number,
  value: number,
  bonus: number,
  count: number
): Stage {
  const groups = Array.from({ length: count }, (_, index) => {
    const center = { x: 360, y: 746 - 120 * index }
    return {
      center,
      stars: [
        { x: 360, y: center.y + 40 },
        { x: 320, y: center.y },
        { x: 400, y: center.y },
        { x: 332, y: center.y - 32 },
        { x: 388, y: center.y - 32 },
      ],
    }
  })
  return { endMs, value, bonus, groups, portals: [] }
}

function game(): PinballGame {
  return new PinballGame({
    stages: [
      stage(14_000, 60, 100, 4),
      stage(30_000, 80, 100, 5),
      stage(50_000, 100, 150, 6),
    ],
  })
}

describe('Star Pinball', () => {
  it('replays a perfect three-map run for exactly 8000 points, including overlapping shockwaves', () => {
    const run = game()
    for (const count of [4, 5, 6]) {
      for (let index = 0; index < count; index++) {
        expect(run.act(direction(0))).toBe(true)
        run.advance(run.elapsed + 100 + 120 * index)
        expect(run.act({ x: 0, y: 0 })).toBe(true)
        run.advance(run.elapsed + 200)
      }
    }
    expect(run.finished).toBe(true)
    expect(run.score).toBe(8000)
    expect(run.act(direction(0))).toBe(false)
    const restored = game()
    restored.resume(run.movements, 50_000)
    expect(restored.score).toBe(8000)
    expect(restored.finished).toBe(true)
  })

  it('lights the next constellation from the first shockwave without counting either twice', () => {
    const run = game()
    run.stage.groups = [
      {
        center: { x: 395, y: 646 },
        stars: [
          { x: 360, y: 766 },
          { x: 360, y: 706 },
          { x: 404, y: 646 },
          { x: 412, y: 688 },
          { x: 406, y: 599 },
        ],
      },
      {
        center: { x: 463, y: 646 },
        stars: [
          { x: 462, y: 646 },
          { x: 468, y: 632 },
          { x: 473, y: 659 },
          { x: 462, y: 682 },
          { x: 462, y: 610 },
        ],
      },
      {
        center: { x: 70, y: 100 },
        stars: [
          { x: 60, y: 80 },
          { x: 80, y: 80 },
          { x: 90, y: 100 },
          { x: 70, y: 120 },
          { x: 50, y: 100 },
        ],
      },
    ]
    run.act(direction(0))
    run.advance(200)
    expect(run.radius).toBe(100)
    run.act({ x: 0, y: 0 })
    expect(run.score).toBe(800)
    expect(run.cleared).toBe(2)
    run.advance(400)
    run.act(direction(0))
    run.advance(600)
    run.act({ x: 0, y: 0 })
    expect(run.score).toBe(800)
  })

  it('teleports once, keeps heading and bursts the active ball at the stage deadline', () => {
    const run = game()
    run.stage.portals = [
      { x: 360, y: 746 },
      { x: 120, y: 346 },
    ]
    run.stage.groups = [
      {
        center: { x: 120, y: 316 },
        stars: [
          { x: 120, y: 316 },
          { x: 159, y: 316 },
          { x: 81, y: 316 },
          { x: 120, y: 266 },
          { x: 120, y: 366 },
        ],
      },
    ]
    run.advance(13_900)
    run.act(direction(0))
    run.advance(13_980)
    expect(run.ball()).toEqual({ x: 120, y: 341 })
    run.advance(14_000)
    expect(run.score).toBe(400)
    expect(run.stageIndex).toBe(1)
    expect(run.explodeAt).toBe(0)
  })

  it('reflects off the top, loses the ball below the bottom and enforces the cooldown', () => {
    const run = game()
    run.act(direction(0))
    run.advance(860)
    expect(run.ball()).toEqual({ x: 360, y: 34 })
    run.advance(1760)
    expect(run.explodeAt).toBe(0)
    expect(run.act(direction(0))).toBe(false)
    run.advance(1940)
    expect(run.act(direction(0))).toBe(true)
  })

  it('truncates an invalid saved trace without granting extra time or free actions', () => {
    const run = game()
    run.resume(
      [
        { elapsed_ms: 0, x: 0, y: -1000 },
        { elapsed_ms: 2, x: 0, y: 0 },
      ],
      50_000
    )
    expect(run.movements).toHaveLength(1)
    expect(run.finished).toBe(true)
    expect(run.elapsed).toBe(50_000)
  })

  it('aims symmetrically with the same upward speed on either side', () => {
    expect(direction(aimAt({ x: 60, y: 446 }))).toEqual({ x: -600, y: -800 })
    expect(direction(aimAt({ x: 660, y: 446 }))).toEqual({ x: 600, y: -800 })
  })
})
