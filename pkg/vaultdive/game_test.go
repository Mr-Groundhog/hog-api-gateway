package vaultdive

import (
	"math"
	"testing"

	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewGameWithSeedBuildsDeterministicMirroredLayers(t *testing.T) {
	base := NewGameWithSeed(0)
	mirrored := NewGameWithSeed(1)

	require.Len(t, base.Layers, LayerCount)
	require.Len(t, mirrored.Layers, LayerCount)
	require.Len(t, base.Layers[0].Loots, LootsPerLayer)
	assert.Equal(t, 70.0, base.Layers[0].StartX)
	assert.Equal(t, 794.0, base.Layers[0].Elevator.X)
	assert.Equal(t, 830.0, mirrored.Layers[0].StartX)
	assert.Equal(t, 38.0, mirrored.Layers[0].Elevator.X)
	assert.Equal(t, 2, base.Hearts)

	baseAgain := NewGameWithSeed(0)
	assert.Equal(t, base.Layers, baseAgain.Layers)
}

func TestLootScoresVaryAndIncreaseAcrossLayers(t *testing.T) {
	totals := make(map[int]struct{})
	for _, seed := range []uint32{0, 1, 2} {
		game := NewGameWithSeed(seed)
		total := 0
		previousMax := 0
		for index, layer := range game.Layers {
			lowest, highest := MaxScore, 0
			for _, loot := range layer.Loots {
				points := loot.points(index + 1)
				lowest = min(lowest, points)
				highest = max(highest, points)
				total += points
			}
			require.Greater(t, lowest, previousMax)
			require.Greater(t, highest, lowest)
			previousMax = highest
		}
		require.LessOrEqual(t, total, 8_000)
		totals[total] = struct{}{}
	}
	assert.Greater(t, len(totals), 1)
}

func TestHighestLootRollsTotalEightThousandPoints(t *testing.T) {
	game := NewGameWithSeed(0)
	maxRoll := func(choices int) int { return choices - 1 }
	for index, expected := range []int{1_000, 2_400, 4_600} {
		layer := &game.Layers[index]
		randomizeLootValues(layer, index+1, maxRoll)
		total := 0
		for _, loot := range layer.Loots {
			total += loot.points(index + 1)
		}
		assert.Equal(t, expected, total)
	}
}

func TestLootSpawnsLeaveTimeBetweenPickupsAndBeforeEachElevatorDeadline(t *testing.T) {
	game := NewGameWithSeed(0)
	for index, layer := range game.Layers {
		start, end := layerBounds(index + 1)
		require.Len(t, layer.Loots, 24)
		previous := start
		for position, loot := range layer.Loots {
			if position < 6 {
				assert.Equal(t, start, loot.SpawnAtMS)
				continue
			}
			interval := loot.SpawnAtMS - previous
			assert.GreaterOrEqual(t, interval, int64(800))
			assert.LessOrEqual(t, interval, int64(900))
			assert.Zero(t, loot.SpawnAtMS%StepMS)
			previous = loot.SpawnAtMS
		}
		assert.GreaterOrEqual(t, end-previous, int64(1_200))
	}
}

func TestLastPickupInOlderRoundStopsAtEightThousandPoints(t *testing.T) {
	game := NewGameWithSeed(0)
	game.Layer = LayerCount
	game.ElapsedMS = DurationMS - 2*StepMS
	game.Score = 7_990
	game.Layers[LayerCount-1] = Layer{Loots: []Loot{{
		X: game.Player.X, Y: game.Player.Y, R: 12, Value: 300,
	}}}

	game.Advance(DurationMS - StepMS)
	assert.Equal(t, 10, game.NoticePoints)

	game.Advance(DurationMS)
	require.True(t, game.Finished)
	assert.Equal(t, 8_000, game.FinalScore())
}

func TestItemsApplyEffects(t *testing.T) {
	t.Run("shield absorbs one hit", func(t *testing.T) {
		game := NewGameWithSeed(0)
		game.Layers[0].Items = []Item{{
			X: game.Player.X, Y: game.Player.Y, R: 11, Type: "shield",
		}}

		game.Advance(StepMS)
		require.Positive(t, game.ShieldT)
		game.takeHit()

		assert.Equal(t, StartingHearts, game.Hearts)
		assert.Zero(t, game.ShieldT)
		assert.Positive(t, game.Player.Inv)
	})

	t.Run("magnet pulls nearby loot", func(t *testing.T) {
		game := NewGameWithSeed(0)
		game.Layers[0].Loots = []Loot{{
			X: game.Player.X + 100, Y: game.Player.Y, R: 12, Value: 40,
		}}
		game.Layers[0].Items = []Item{{
			X: game.Player.X, Y: game.Player.Y, R: 11, Type: "magnet",
		}}

		game.Advance(StepMS)
		require.Positive(t, game.MagnetT)
		game.Advance(1000)

		assert.True(t, game.Layers[0].Loots[0].Collected)
	})

	t.Run("speed boosts movement", func(t *testing.T) {
		base := NewGameWithSeed(0)
		boosted := NewGameWithSeed(0)
		boosted.Layers[0].Items = []Item{{
			X: boosted.Player.X, Y: boosted.Player.Y, R: 11, Type: "speed",
		}}
		base.SetTarget(base.Player.X+200, base.Player.Y)
		boosted.Advance(StepMS)
		boosted.SetTarget(boosted.Player.X+200, boosted.Player.Y)

		base.Advance(2 * StepMS)
		boosted.Advance(3 * StepMS)

		assert.Greater(t, boosted.Player.X, base.Player.X)
	})
}

func TestReplayFinishesAndScoresDeterministically(t *testing.T) {
	first := NewGameWithSeed(0)
	second := NewGameWithSeed(0)

	require.NoError(t, first.Replay(nil))
	require.NoError(t, second.Replay(nil))
	assert.True(t, first.Finished)
	assert.Equal(t, "missed", first.Outcome)
	assert.Zero(t, first.Hearts)
	assert.Zero(t, first.Score)
	assert.Zero(t, first.FinalScore())
	assert.Equal(t, first.Score, second.Score)
	assert.Equal(t, first.ElapsedMS, second.ElapsedMS)
	assert.Equal(t, int64(Layer3StartMS), first.ElapsedMS)
}

func TestEnteringElevatorAdvancesWithoutLosingLife(t *testing.T) {
	game := NewGameWithSeed(0)
	for index := range game.Layers {
		game.Layers[index].Patrols = nil
		game.Layers[index].Lasers = nil
	}
	elevator := game.Layers[0].Elevator
	game.SetTarget(elevator.X+elevator.W/2, elevator.Y+elevator.H/2)

	game.Advance(Layer2StartMS)
	assert.False(t, game.Finished)
	assert.Equal(t, 2, game.Layer)
	assert.Equal(t, StartingHearts, game.Hearts)
	assert.Equal(t, int64(Layer2StartMS), game.ElapsedMS)
}

func TestMissingElevatorCostsLifeAndAdvances(t *testing.T) {
	game := NewGameWithSeed(0)
	for index := range game.Layers {
		game.Layers[index].Patrols = nil
		game.Layers[index].Lasers = nil
	}

	game.Advance(Layer2StartMS)
	assert.False(t, game.Finished)
	assert.Equal(t, 2, game.Layer)
	assert.Equal(t, 1, game.Hearts)

	game.Advance(Layer3StartMS)
	assert.True(t, game.Finished)
	assert.Equal(t, "missed", game.Outcome)
	assert.Zero(t, game.Hearts)
	assert.Equal(t, 2, game.Layer)
	assert.Equal(t, int64(Layer3StartMS), game.ElapsedMS)
}

func TestElevatorAdvanceSpawnsAtCurrentTarget(t *testing.T) {
	game := NewGameWithSeed(0)
	for index := range game.Layers {
		game.Layers[index].Patrols = nil
		game.Layers[index].Lasers = nil
	}
	game.SetTarget(700, 100)
	game.Advance(Layer2StartMS - StepMS)
	elevator := game.Layers[0].Elevator
	game.Player = Player{
		X:  elevator.X + elevator.W/2,
		Y:  elevator.Y + elevator.H/2,
		TX: 700,
		TY: 100,
		R:  PlayerRadius,
	}

	game.Advance(StepMS)

	assert.Equal(t, 2, game.Layer)
	assert.Equal(t, 700.0, game.Player.X)
	assert.Equal(t, 100.0, game.Player.Y)
}

func TestLootAppearsOnItsSpawnTimeline(t *testing.T) {
	game := NewGameWithSeed(0)
	game.Layers[0].Patrols = nil
	game.Layers[0].Lasers = nil
	game.Layers[0].Items = nil
	game.Layers[0].Loots = []Loot{{
		X: game.Player.X, Y: game.Player.Y, R: 12, Value: 20, SpawnAtMS: 1_000,
	}}

	game.Advance(500)
	assert.False(t, game.Layers[0].Loots[0].Collected)

	game.Advance(1_000)
	assert.True(t, game.Layers[0].Loots[0].Collected)
	assert.Equal(t, 20, game.Score)
}

func TestHeartsInvulnerabilityAndCaughtEndsRun(t *testing.T) {
	game := NewGameWithSeed(0)
	game.Score = 200

	game.takeHit()
	assert.Equal(t, 1, game.Hearts)
	assert.Positive(t, game.Player.Inv)
	game.takeHit()
	assert.Equal(t, 1, game.Hearts)

	game.Player.Inv = 0
	game.takeHit()

	assert.Zero(t, game.Hearts)
	assert.True(t, game.Finished)
	assert.Equal(t, "caught", game.Outcome)
	assert.Equal(t, 200, game.FinalScore())
}

func TestReplayRejectsInvalidMovementHistory(t *testing.T) {
	tests := map[string][]gamecore.Movement{
		"NaN coordinate": {
			{ElapsedMS: 20, X: math.NaN(), Y: 100},
		},
		"outside arena": {
			{ElapsedMS: 20, X: 20, Y: 100},
		},
		"unsorted ticks": {
			{ElapsedMS: 40, X: 100, Y: 100},
			{ElapsedMS: 20, X: 120, Y: 120},
		},
		"off simulation tick": {
			{ElapsedMS: 25, X: 100, Y: 100},
		},
	}
	for name, movements := range tests {
		t.Run(name, func(t *testing.T) {
			game := NewGameWithSeed(0)
			require.Error(t, game.Replay(movements))
		})
	}

	game := NewGameWithSeed(0)
	require.Error(t, game.Replay(make([]gamecore.Movement, MaxMovements+1)))
}
