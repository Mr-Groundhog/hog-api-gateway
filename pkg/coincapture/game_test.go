package coincapture

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMultiplierStacksDoubleGemOverComboTier(t *testing.T) {
	tests := []struct {
		name       string
		combo      int
		multT      float64
		multiplier float64
	}{
		{name: "no combo", combo: 0, multiplier: 1},
		{name: "five combo", combo: 5, multiplier: 1.5},
		{name: "ten combo", combo: 10, multiplier: 2},
		{name: "twenty combo", combo: 20, multiplier: 3},
		{name: "double gem alone", combo: 4, multT: 6, multiplier: 2},
		{name: "double gem with five combo", combo: 5, multT: 6, multiplier: 3},
		{name: "double gem with ten combo", combo: 10, multT: 6, multiplier: 4},
		{name: "double gem caps twenty combo", combo: 20, multT: 6, multiplier: 5},
		{name: "double gem caps longer combo", combo: 30, multT: 6, multiplier: 5},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			game := &Game{Combo: test.combo, MultT: test.multT}
			assert.Equal(t, test.multiplier, game.Multiplier())
		})
	}
}

func TestReplayCoinScoring(t *testing.T) {
	tests := []struct {
		name    string
		combo   int
		magnetT float64
		multT   float64
		score   int
		want    int
	}{
		{name: "base points", want: 60},
		{name: "magnet adds twenty percent", magnetT: 4.5, want: 72},
		{name: "expired magnet gives no bonus", magnetT: .02, want: 60},
		{name: "highest combo stays triple", combo: 20, want: 180},
		{name: "double gem preserves lower combo tier", combo: 10, multT: 6, want: 240},
		{name: "reaching twenty combo caps double gem", combo: 19, multT: 6, want: 300},
		{name: "magnet stacks over capped double gem", combo: 20, magnetT: 4.5, multT: 6, want: 360},
		{name: "expired double gem leaves combo and magnet bonus", combo: 20, magnetT: 4.5, multT: .02, want: 216},
		{name: "round score remains capped", combo: 20, magnetT: 4.5, multT: 6, score: 9990, want: 9999},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			game := &Game{
				RandomState: 0x6d2b79f5,
				Player:      Player{X: 450, Y: 270, TX: 600, TY: 270, R: 12},
				Coins: []Coin{
					{X: 470, Y: 270, Value: 1, R: 9, Alive: true},
					{X: 465, Y: 270, Value: 3, R: 12, Alive: true},
				},
				Combo:      test.combo,
				ComboUntil: 2500,
				MagnetT:    test.magnetT,
				MultT:      test.multT,
				Score:      test.score,
				SpawnAt:    1_000_000,
				ItemAt:     1_000_000,
			}

			require.NoError(t, game.Replay(nil))
			assert.Equal(t, 2, game.CoinsCollected)
			assert.Equal(t, test.want, game.Score)
		})
	}
}

func TestMagnetCollectionRange(t *testing.T) {
	for _, test := range []struct {
		name      string
		distance  float64
		magnetT   float64
		collected int
		score     int
	}{
		{name: "pulls coins inside 80 pixels", distance: 79, magnetT: 4.5, collected: 1, score: 12},
		{name: "does not pull coins at 80 pixels", distance: 80, magnetT: 4.5},
		{name: "expired magnet cannot pull coins", distance: 79, magnetT: .02},
	} {
		t.Run(test.name, func(t *testing.T) {
			game := &Game{
				Player:  Player{X: 450, Y: 270, TX: 450, TY: 270, R: 12},
				Coins:   []Coin{{X: 450 + test.distance, Y: 270, Value: 1, R: 9, Alive: true}},
				MagnetT: test.magnetT,
				SpawnAt: 1_000_000,
				ItemAt:  1_000_000,
			}
			game.Advance(400)
			assert.Equal(t, test.collected, game.CoinsCollected)
			assert.Equal(t, test.score, game.Score)
		})
	}
}

func TestMagnetPickupLastsFourAndHalfSeconds(t *testing.T) {
	game := &Game{
		Player:  Player{X: 450, Y: 270, TX: 450, TY: 270, R: 12},
		Items:   []Item{{X: 450, Y: 270, R: 12, Type: "magnet", Life: 10}},
		SpawnAt: 1_000_000,
		ItemAt:  1_000_000,
	}
	game.Advance(20)
	require.Empty(t, game.Items)
	assert.Equal(t, 4.5, game.MagnetT)
	game.Advance(4500)
	assert.Positive(t, game.MagnetT)
	game.Advance(4560)
	assert.Zero(t, game.MagnetT)
}
