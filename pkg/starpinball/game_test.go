package starpinball

import (
	"math"
	"testing"

	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMapSeedReproducesLayoutAndChangesWithAnotherSeed(t *testing.T) {
	game := NewGame("2026-12-12")
	assert.Equal(t, game, NewGame("2026-12-12"))
	assert.NotEqual(t, game, NewGame("2026-12-13"))
	for index, stage := range game.Stages {
		assert.Len(t, stage.Portals, 2*index)
		assert.Len(t, stage.Groups, 4+index)
		require.Len(t, stage.HiddenStars, 1)
		assert.Equal(t, []int{333, 222, 444}[index], stage.HiddenStars[0].Points)
		assert.Equal(t, int64(48), stage.HiddenStars[0].Y)
		assert.Contains(t, []int64{48, 672}, stage.HiddenStars[0].X)
		rotating := 0
		goldCount := 0
		for _, group := range stage.Groups {
			if group.GoldStar != nil {
				goldCount++
				assert.NotZero(t, group.Spin)
				assert.GreaterOrEqual(t, *group.GoldStar, 0)
				assert.Less(t, *group.GoldStar, len(group.Stars))
			}
			if group.Spin != 0 {
				rotating++
			}
			assert.Equal(t, index == 2, group.DriftX != 0)
			for _, star := range group.Stars {
				assert.True(t, star.X > 0 && star.X < 720 && star.Y > 0 && star.Y < 846)
			}
		}
		assert.Equal(t, []int{2, 3, 3}[index], goldCount)
		switch index {
		case 0:
			assert.Equal(t, goldCount, rotating)
		case 1:
			assert.Greater(t, rotating, 0)
			assert.Less(t, rotating, len(stage.Groups))
		case 2:
			assert.Equal(t, len(stage.Groups), rotating)
		}
	}
}

func fullClearTrace(game *Game, directHits, goldHits int) []gamecore.Movement {
	var moves []gamecore.Movement
	var elapsed int64
	for _, stage := range game.Stages {
		for index := range stage.Groups {
			group := &stage.Groups[index]
			group.Spin, group.DriftX = 0, 0
			if group.GoldStar != nil {
				if goldHits > 0 {
					*group.GoldStar = 0
					goldHits--
				} else {
					*group.GoldStar = len(group.Stars) - 1
				}
			}
			group.Center = Point{360, int64(746 - 140*index)}
			for star := range group.Stars {
				column := int64(400)
				if star < directHits {
					column = 360
				}
				group.Stars[star] = Point{column, group.Center.Y + int64(20-10*star)}
			}
			moves = append(moves, gamecore.Movement{ElapsedMS: elapsed, Y: -1000})
			elapsed += int64(100 + 140*index)
			if directHits < 5 || index < len(stage.Groups)-1 {
				moves = append(moves, gamecore.Movement{ElapsedMS: elapsed})
			}
			elapsed += 200
		}
	}
	return moves
}

func TestFullClearRewardsDirectHitsOverBursts(t *testing.T) {
	for _, scenario := range []struct {
		name       string
		directHits int
		goldHits   int
		expected   int
	}{
		{"bursts only", 0, 0, 5000},
		{"two hits per group without gold", 2, 0, 5880},
		{"two hits per group including one gold", 2, 1, 6080},
		{"two hits per group including four gold", 2, 4, 6680},
		{"two hits per group including all gold", 2, 8, 7480},
		{"three hits per group including three gold", 3, 3, 6920},
		{"four hits per group including all gold", 4, 8, 8000},
		{"all direct hits stop at the score limit", 5, 8, 8000},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			game := NewGame("2026-12-12")
			moves := fullClearTrace(game, scenario.directHits, scenario.goldHits)
			score, finished, err := game.Replay(moves)
			require.NoError(t, err)
			assert.Equal(t, scenario.expected, score)
			assert.Less(t, finished, int64(35_000))
			_, _, err = game.Replay(append(moves, gamecore.Movement{ElapsedMS: finished + 200, Y: -1000}))
			assert.Error(t, err)
		})
	}
}

func TestHiddenStarsRandomizeTopCornersWithThePlayerSeed(t *testing.T) {
	seen := map[int64]bool{}
	for _, seedKey := range []string{"alice", "bob", "carol", "dave", "erin", "frank", "grace", "heidi"} {
		for stageIndex, stage := range NewGame(seedKey).Stages {
			require.Len(t, stage.HiddenStars, 1)
			hidden := stage.HiddenStars[0]
			assert.Equal(t, []int{333, 222, 444}[stageIndex], hidden.Points)
			assert.Equal(t, int64(48), hidden.Y)
			assert.Contains(t, []int64{48, 672}, hidden.X)
			seen[hidden.X] = true
		}
	}
	assert.True(t, seen[48])
	assert.True(t, seen[672])
}

func TestHiddenStarsExtendTheVisibleScoreLimit(t *testing.T) {
	game := NewGame("2026-12-12")
	game.Stages[0].HiddenStars = []HiddenStar{{X: 360, Y: 800, Points: 333}}
	game.Stages[1].HiddenStars = []HiddenStar{{X: 360, Y: 800, Points: 222}}
	game.Stages[2].HiddenStars = []HiddenStar{{X: 360, Y: 800, Points: 444}}

	result, err := game.ReplayDetailed(fullClearTrace(game, 5, 6))
	require.NoError(t, err)
	assert.Equal(t, MaxScore, result.Score)
	assert.Equal(t, 8999, result.Score)
	assert.Equal(t, 999, result.HiddenScore)
	assert.Equal(t, []HiddenStarHit{{Stage: 1, Points: 333}, {Stage: 2, Points: 222}, {Stage: 3, Points: 444}}, result.HiddenHits)
	assert.Less(t, result.ElapsedMS, int64(DurationMS))
}

func TestEarlyClearDoesNotExtendLaterMaps(t *testing.T) {
	game := NewGame("2026-12-12")
	game.Stages[0].Groups = game.Stages[0].Groups[:1]
	moves := fullClearTrace(game, 2, 0)[:2]
	score, elapsed, err := game.Replay(moves)
	require.NoError(t, err)
	assert.Equal(t, 400, score)
	assert.Equal(t, int64(25_100), elapsed)
	_, _, err = game.Replay(append(moves, gamecore.Movement{ElapsedMS: 25_100, Y: -1000}))
	assert.Error(t, err)
	score, elapsed, err = game.Replay(append(moves, gamecore.Movement{ElapsedMS: 13_000, Y: -1000}))
	require.NoError(t, err)
	assert.Equal(t, 740, score, "the second map bursts the ball at 13.1s, even after an early clear")
	assert.Equal(t, int64(25_100), elapsed)
}

func TestPinballReplayUsesTheRoundDeadline(t *testing.T) {
	for _, scenario := range []struct {
		name        string
		saved       bool
		stageEnds   [3]int64
		stageLimits [3]int64
	}{
		{name: "new round lasts 10 plus 13 plus 12 seconds", stageEnds: [3]int64{10_000, 23_000, 35_000}},
		{name: "saved 30-second round keeps its deadlines", saved: true, stageEnds: [3]int64{8000, 18_000, 30_000}, stageLimits: [3]int64{8000, 10_000, 12_000}},
		{name: "saved 35-second round keeps its deadlines", saved: true, stageEnds: [3]int64{8000, 18_000, 35_000}, stageLimits: [3]int64{8000, 10_000, 17_000}},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			game := NewGame("2026-12-12")
			if scenario.saved {
				for index := range game.Stages {
					game.Stages[index].EndMS = scenario.stageEnds[index]
					game.Stages[index].LimitMS = scenario.stageLimits[index]
				}
			}
			play := run{game: game}
			for index, endMS := range scenario.stageEnds {
				play.advance(endMS - 20)
				assert.Equal(t, index, play.stage, "map must remain playable before its deadline")
				play.advance(endMS)
				assert.Equal(t, index+1, play.stage, "map must advance at its deadline")
			}
			deadline := scenario.stageEnds[2]
			_, elapsed, err := game.Replay(nil)
			require.NoError(t, err)
			assert.Equal(t, deadline, elapsed)

			_, elapsed, err = game.Replay([]gamecore.Movement{{ElapsedMS: deadline - 20, Y: -1000}})
			require.NoError(t, err)
			assert.Equal(t, deadline, elapsed)

			_, _, err = game.Replay([]gamecore.Movement{{ElapsedMS: deadline, Y: -1000}})
			assert.Error(t, err)
		})
	}
}

func TestMovingGoldStarUsesStageClockAndScoresOnce(t *testing.T) {
	game := NewGame("2026-12-12")
	goldStar := 0
	game.Stages[2].Groups = []Constellation{{
		Center: Point{344, 646}, Stars: [5]Point{{404, 646}, {344, 706}, {284, 646}, {344, 586}, {304, 606}},
		Spin: 30, DriftX: 16, GoldStar: &goldStar,
	}}
	moves := []gamecore.Movement{{ElapsedMS: 25_860, Y: -1000}, {ElapsedMS: 26_000}}
	for range 2 {
		score, _, err := game.Replay(moves)
		require.NoError(t, err)
		assert.Equal(t, 280, score)
	}
	for index, end := range []int64{14_000, 30_000, 50_000} {
		game.Stages[index].EndMS = end
		game.Stages[index].LimitMS = 0
	}
	game.Stages[2].Value = 60
	game.Stages[2].DirectBonus = 0
	moves = []gamecore.Movement{{ElapsedMS: 32_860, Y: -1000}, {ElapsedMS: 33_000}}
	score, _, err := game.Replay(moves)
	require.NoError(t, err)
	assert.Equal(t, 260, score, "already started rounds keep the old scoring")
}

func TestRepeatedBlastAndChainOnlyAwardOnce(t *testing.T) {
	game := NewGame("2026-12-12")
	goldStar := 0
	game.Stages[0].Groups = []Constellation{
		{Center: Point{395, 646}, Stars: [5]Point{{360, 766}, {360, 706}, {404, 646}, {412, 688}, {406, 599}}},
		{Center: Point{463, 646}, Stars: [5]Point{{462, 646}, {468, 632}, {473, 659}, {462, 682}, {462, 610}}, GoldStar: &goldStar},
		{Center: Point{70, 100}, Stars: [5]Point{{60, 80}, {80, 80}, {90, 100}, {70, 120}, {50, 100}}},
	}
	trace := []gamecore.Movement{{Y: -1000}, {ElapsedMS: 200}, {ElapsedMS: 400, Y: -1000}, {ElapsedMS: 600}}
	score, elapsed, err := game.Replay(trace)
	require.NoError(t, err)
	assert.Equal(t, 800, score)
	assert.Equal(t, int64(35_000), elapsed)
}

func TestPinballPortalExitAndTimedBlast(t *testing.T) {
	game := NewGame("2026-12-12")
	game.Stages[0].Portals = []Point{{360, 746}, {120, 346}}
	game.Stages[0].Groups = []Constellation{{
		Center: Point{120, 316}, Stars: [5]Point{{120, 316}, {159, 316}, {81, 316}, {120, 266}, {120, 366}},
	}}
	score, _, err := game.Replay([]gamecore.Movement{{ElapsedMS: 9900, Y: -1000}})
	require.NoError(t, err)
	assert.Equal(t, 400, score)
}

func TestPinballRejectsInvalidActions(t *testing.T) {
	game := NewGame("2026-12-12")
	for name, trace := range map[string][]gamecore.Movement{
		"non-finite":         {{X: math.NaN(), Y: -1000}},
		"bad direction":      {{X: 0, Y: 1000}},
		"off tick":           {{ElapsedMS: 25, Y: -1000}},
		"after deadline":     {{ElapsedMS: 35_020, Y: -1000}},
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
