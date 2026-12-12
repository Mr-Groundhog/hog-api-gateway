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
	assert.Equal(t, 70.0, base.Layers[0].StartX)
	assert.Equal(t, 794.0, base.Layers[0].Elevator.X)
	assert.Equal(t, 830.0, mirrored.Layers[0].StartX)
	assert.Equal(t, 38.0, mirrored.Layers[0].Elevator.X)

	baseAgain := NewGameWithSeed(0)
	assert.Equal(t, base.Layers, baseAgain.Layers)
}

func TestReplayFinishesAndScoresDeterministically(t *testing.T) {
	first := NewGameWithSeed(0)
	second := NewGameWithSeed(0)

	require.NoError(t, first.Replay(nil))
	require.NoError(t, second.Replay(nil))
	assert.True(t, first.Finished)
	assert.Equal(t, "time", first.Outcome)
	assert.Equal(t, first.Score, second.Score)
	assert.Equal(t, first.ElapsedMS, second.ElapsedMS)
	assert.Equal(t, int64(DurationMS), first.ElapsedMS)
}

func TestElevatorEscapeFinishesBeforeAutomaticDescent(t *testing.T) {
	game := NewGameWithSeed(0)
	elevator := game.Layers[0].Elevator
	movements := []gamecore.Movement{{
		ElapsedMS: 15_000,
		X:         elevator.X + elevator.W/2,
		Y:         elevator.Y + elevator.H/2,
	}}

	require.NoError(t, game.Replay(movements))
	assert.True(t, game.Finished)
	assert.Equal(t, "escaped", game.Outcome)
	assert.Equal(t, 1, game.Layer)
	assert.Less(t, game.ElapsedMS, int64(LayerDurationMS))
}

func TestLayerAdvanceIsTimeAuthoritative(t *testing.T) {
	game := NewGameWithSeed(0)

	game.Advance(20_000)
	assert.Equal(t, 2, game.Layer)
	game.Advance(40_000)
	assert.Equal(t, 3, game.Layer)
}

func TestHeartsInvulnerabilityAndCaughtPenalty(t *testing.T) {
	game := NewGameWithSeed(0)
	game.Score = 200

	game.takeHit()
	assert.Equal(t, 2, game.Hearts)
	assert.Positive(t, game.Player.Inv)
	game.takeHit()
	assert.Equal(t, 2, game.Hearts)

	game.Player.Inv = 0
	game.takeHit()
	assert.Equal(t, 1, game.Hearts)
	game.Player.Inv = 0
	game.takeHit()

	assert.Zero(t, game.Hearts)
	assert.True(t, game.Finished)
	assert.Equal(t, "caught", game.Outcome)
	assert.Equal(t, 100, game.FinalScore())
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
