package starpinball

import (
	"math"
	"testing"

	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestDailyMapIsSharedAndChangesAtMidnight(t *testing.T) {
	game := NewGame("2026-12-12")
	assert.Equal(t, game, NewGame("2026-12-12"))
	assert.NotEqual(t, game, NewGame("2026-12-13"))
	for index, stage := range game.Stages {
		assert.Len(t, stage.Portals, 2*index)
		assert.Len(t, stage.Groups, 4+index)
		for _, group := range stage.Groups {
			for _, star := range group.Stars {
				assert.True(t, star.X > 0 && star.X < 720 && star.Y > 0 && star.Y < 846)
			}
		}
	}
}

func TestPerfectPinballReplayAwardsExactlyEightThousand(t *testing.T) {
	game := NewGame("2026-12-12")
	for stageIndex := range game.Stages {
		for index := range game.Stages[stageIndex].Groups {
			center := int64(746 - 120*index)
			game.Stages[stageIndex].Groups[index] = Constellation{
				Center: Point{360, center},
				Stars:  [5]Point{{360, center + 40}, {320, center}, {400, center}, {332, center - 32}, {388, center - 32}},
			}
		}
	}
	var moves []gamecore.Movement
	var elapsed int64
	for stageIndex := range game.Stages {
		for index := range game.Stages[stageIndex].Groups {
			moves = append(moves, gamecore.Movement{ElapsedMS: elapsed, Y: -1000})
			elapsed += int64(100 + 120*index)
			moves = append(moves, gamecore.Movement{ElapsedMS: elapsed})
			elapsed += 200
		}
	}
	score, finished, err := game.Replay(moves)
	require.NoError(t, err)
	assert.Equal(t, 8000, score)
	assert.Equal(t, elapsed-200, finished)
	_, _, err = game.Replay(append(moves, gamecore.Movement{ElapsedMS: elapsed, Y: -1000}))
	assert.Error(t, err)
}

func TestRepeatedBlastAndChainOnlyAwardOnce(t *testing.T) {
	game := NewGame("2026-12-12")
	game.Stages[0].Groups = []Constellation{
		{Center: Point{395, 646}, Stars: [5]Point{{360, 766}, {360, 706}, {404, 646}, {412, 688}, {406, 599}}},
		{Center: Point{463, 646}, Stars: [5]Point{{462, 646}, {468, 632}, {473, 659}, {462, 682}, {462, 610}}},
		{Center: Point{70, 100}, Stars: [5]Point{{60, 80}, {80, 80}, {90, 100}, {70, 120}, {50, 100}}},
	}
	trace := []gamecore.Movement{{Y: -1000}, {ElapsedMS: 200}, {ElapsedMS: 400, Y: -1000}, {ElapsedMS: 600}}
	score, elapsed, err := game.Replay(trace)
	require.NoError(t, err)
	assert.Equal(t, 800, score)
	assert.Equal(t, int64(50_000), elapsed)
}

func TestPinballPortalExitAndTimedBlast(t *testing.T) {
	game := NewGame("2026-12-12")
	game.Stages[0].Portals = []Point{{360, 746}, {120, 346}}
	game.Stages[0].Groups = []Constellation{{
		Center: Point{120, 316}, Stars: [5]Point{{120, 316}, {159, 316}, {81, 316}, {120, 266}, {120, 366}},
	}}
	score, _, err := game.Replay([]gamecore.Movement{{ElapsedMS: 13_900, Y: -1000}})
	require.NoError(t, err)
	assert.Equal(t, 400, score)
}

func TestPinballRejectsInvalidActions(t *testing.T) {
	game := NewGame("2026-12-12")
	for name, trace := range map[string][]gamecore.Movement{
		"non-finite":         {{X: math.NaN(), Y: -1000}},
		"bad direction":      {{X: 0, Y: 1000}},
		"off tick":           {{ElapsedMS: 25, Y: -1000}},
		"after deadline":     {{ElapsedMS: 50_000, Y: -1000}},
		"burst without ball": {{}},
		"same tick":          {{Y: -1000}, {}},
		"second ball":        {{Y: -1000}, {ElapsedMS: 80, Y: -1000}},
		"cooldown":           {{Y: -1000}, {ElapsedMS: 80}, {ElapsedMS: 260, Y: -1000}},
	} {
		t.Run(name, func(t *testing.T) {
			_, _, err := game.Replay(trace)
			assert.Error(t, err)
		})
	}
}
