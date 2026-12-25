import { describe, expect, it } from 'vitest'

import { PinballGame, aimAt, direction, type Stage } from '../game'

function groups(
  count: number,
  goldCount: number,
  directHits: number
): Stage['groups'] {
  return Array.from({ length: count }, (_, index) => {
    const center = { x: 360, y: 746 - 140 * index }
    return {
      center,
      goldStar: index < goldCount ? 0 : undefined,
      stars: Array.from({ length: 5 }, (_, star) => ({
        x: star < directHits ? 360 : 400,
        y: center.y + 20 - 10 * star,
      })),
    }
  })
}

function game(directHits = 2): PinballGame {
  return new PinballGame({
    stages: [
      {
        endMs: 10_000,
        limitMs: 10_000,
        value: 60,
        bonus: 100,
        groups: groups(4, 0, directHits),
        portals: [],
      },
      {
        endMs: 23_000,
        limitMs: 13_000,
        value: 30,
        bonus: 110,
        directBonus: 40,
        groups: groups(5, 3, directHits),
        portals: [],
      },
      {
        endMs: 35_000,
        limitMs: 12_000,
        value: 40,
        bonus: 150,
        directBonus: 40,
        groups: groups(6, 3, directHits),
        portals: [],
      },
    ],
  })
}

function clearMap(run: PinballGame): void {
  for (const count of [4, 5, 6]) {
    for (let index = 0; index < count; index++) {
      expect(run.act(direction(0))).toBe(true)
      run.advance(run.elapsed + 100 + 140 * index)
      if (run.explodeAt) expect(run.act({ x: 0, y: 0 })).toBe(true)
      run.advance(run.elapsed + 200)
    }
  }
}

describe('Star Pinball', () => {
  it.each([
    [0, 5000],
    [2, 7080],
    [3, 7520],
    [4, 7960],
    [5, 8000],
  ])('scores %i hits per group at %i on a full clear', (hits, score) => {
    const run = game(hits)
    clearMap(run)
    expect(run.finished).toBe(true)
    expect(run.score).toBe(score)
    expect(run.effects.reduce((sum, event) => sum + event.points, 0)).toBe(
      score
    )
    expect(run.act(direction(0))).toBe(false)
    const restored = game(hits)
    restored.resume(run.movements, 35_000)
    expect(restored.score).toBe(score)
    expect(restored.elapsed).toBe(run.elapsed)
    expect(restored.finished).toBe(true)
  })

  it('adds hidden scores beyond the visible limit without emitting effects', () => {
    const map = game(5).map
    map.stages[0].hiddenStars = [{ x: 360, y: 800, points: 333 }]
    map.stages[1].hiddenStars = [{ x: 360, y: 800, points: 222 }]
    map.stages[2].hiddenStars = [{ x: 360, y: 800, points: 444 }]

    const run = new PinballGame(map)
    clearMap(run)

    expect(run.finished).toBe(true)
    expect(run.score).toBe(8999)
    expect(run.effects.reduce((sum, event) => sum + event.points, 0)).toBe(8000)
    expect(
      run.effects.some((effect) => effect.x === 360 && effect.y === 800)
    ).toBe(false)

    const restored = new PinballGame(map)
    restored.resume(run.movements, 35_000)
    expect(restored.score).toBe(8999)
  })

  it('discards spare time on an early clear and bursts at the new deadline after resume', () => {
    const map = game().map
    map.stages[0].groups = groups(1, 0, 2)
    map.stages[1].groups = groups(5, 0, 2)
    const run = new PinballGame(map)
    expect(run.secondsLeft).toBe(10)
    run.act(direction(0))
    run.advance(100)
    run.act({ x: 0, y: 0 })
    expect(run.score).toBe(400)
    expect(run.secondsLeft).toBe(13)
    run.advance(13_000)
    expect(run.secondsLeft).toBe(1)
    run.act(direction(0))
    const restored = new PinballGame(map)
    restored.resume(run.movements, 13_100)
    expect(restored.score).toBe(740)
    expect(restored.explodeAt).toBe(0)
    expect(restored.secondsLeft).toBe(12)
    restored.advance(25_100)
    expect(restored.finished).toBe(true)
    expect(restored.secondsLeft).toBe(0)
    expect(restored.act(direction(0))).toBe(false)
  })

  it.each([
    {
      name: 'new 35-second round',
      stageEnds: [10_000, 23_000, 35_000],
      stageLimits: [10_000, 13_000, 12_000],
    },
    {
      name: 'saved 30-second round',
      stageEnds: [8000, 18_000, 30_000],
      stageLimits: [8000, 10_000, 12_000],
    },
    {
      name: 'saved 35-second round',
      stageEnds: [8000, 18_000, 35_000],
      stageLimits: [8000, 10_000, 17_000],
    },
  ])('ends the $name at its deadline after resuming', (scenario) => {
    const map = game().map
    for (const [index, stage] of map.stages.entries()) {
      stage.endMs = scenario.stageEnds[index]
      stage.limitMs = scenario.stageLimits[index]
    }
    const run = new PinballGame(map)
    for (const [index, endMs] of scenario.stageEnds.entries()) {
      run.advance(endMs - 20)
      expect(run.finished).toBe(false)
      expect(run.stageIndex).toBe(index)
      expect(run.secondsLeft).toBe(1)
      if (index < 2) {
        run.advance(endMs)
        expect(run.stageIndex).toBe(index + 1)
        expect(run.secondsLeft).toBe(scenario.stageLimits[index + 1] / 1000)
      }
    }
    expect(run.finished).toBe(false)
    expect(run.secondsLeft).toBe(1)
    expect(run.act(direction(0))).toBe(true)

    const restored = new PinballGame(map)
    restored.resume(run.movements, scenario.stageEnds[2])
    expect(restored.elapsed).toBe(scenario.stageEnds[2])
    expect(restored.finished).toBe(true)
    expect(restored.secondsLeft).toBe(0)
    expect(restored.act(direction(0))).toBe(false)
  })

  it('keeps the original deadlines and gold bonus for a saved 50-second round', () => {
    const run = new PinballGame({
      stages: [
        {
          endMs: 14_000,
          value: 60,
          bonus: 100,
          groups: groups(1, 0, 2),
          portals: [],
        },
        {
          endMs: 30_000,
          value: 40,
          bonus: 100,
          groups: groups(5, 5, 2),
          portals: [],
        },
        {
          endMs: 50_000,
          value: 60,
          bonus: 150,
          groups: groups(6, 6, 1),
          portals: [],
        },
      ],
    })
    run.resume(
      [
        { elapsed_ms: 0, x: 0, y: -1000 },
        { elapsed_ms: 100, x: 0, y: 0 },
        { elapsed_ms: 32_900, x: 0, y: -1000 },
      ],
      33_000
    )
    expect(run.secondsLeft).toBe(17)
    expect(run.score).toBe(660)
  })

  it('uses the same moving gold target when playing and resuming from the daily map', () => {
    const map = game().map
    map.stages[2].groups = [
      {
        center: { x: 344, y: 646 },
        stars: [
          { x: 404, y: 646 },
          { x: 344, y: 706 },
          { x: 284, y: 646 },
          { x: 344, y: 586 },
          { x: 304, y: 606 },
        ],
        spin: 30,
        driftX: 16,
        goldStar: 0,
      },
    ]
    const run = new PinballGame(map)
    run.advance(25_860)
    expect(run.act(direction(0))).toBe(true)
    run.advance(26_000)
    expect(run.stage.groups[0].stars[0]).toEqual({ x: 360, y: 706 })
    expect(run.act({ x: 0, y: 0 })).toBe(true)
    expect(run.score).toBe(280)
    expect(run.effects.filter((effect) => effect.kind === 'gold')).toHaveLength(
      1
    )
    const resumed = new PinballGame(map)
    resumed.resume(run.movements, 26_000)
    expect(resumed.score).toBe(280)
    expect(resumed.stage.groups).toEqual(run.stage.groups)
  })

  it('clears a gold star by shockwave without a direct bonus or repeat points', () => {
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
        goldStar: 0,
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
    run.advance(9900)
    run.act(direction(0))
    run.advance(9980)
    expect(run.ball()).toEqual({ x: 120, y: 341 })
    run.advance(10_000)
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
    expect(run.elapsed).toBe(35_000)
  })

  it('aims symmetrically with the same upward speed on either side', () => {
    expect(direction(aimAt({ x: 60, y: 446 }))).toEqual({ x: -600, y: -800 })
    expect(direction(aimAt({ x: 660, y: 446 }))).toEqual({ x: 600, y: -800 })
  })
})
