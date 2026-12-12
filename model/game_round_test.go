package model

import (
	"math"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/QuantumNous/new-api/pkg/starpinball"
	"github.com/QuantumNous/new-api/pkg/vaultdive"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func createGameTestUser(t *testing.T) User {
	t.Helper()
	user := User{
		Username:    "game-user-" + common.GetRandomString(6),
		Password:    "unused-password-hash",
		Role:        common.RoleCommonUser,
		Status:      common.UserStatusEnabled,
		Group:       "default",
		AuthVersion: 1,
		Quota:       1000,
		AffCode:     "game-aff-" + common.GetRandomString(8),
	}
	require.NoError(t, DB.Create(&user).Error)
	return user
}

func nearestVaultLootMovement(game *vaultdive.Game) gamecore.Movement {
	nearest := game.Layers[0].Loots[0]
	nearestDistance := math.Hypot(
		nearest.X-game.Player.X,
		nearest.Y-game.Player.Y,
	)
	for _, loot := range game.Layers[0].Loots[1:] {
		distance := math.Hypot(loot.X-game.Player.X, loot.Y-game.Player.Y)
		if distance < nearestDistance {
			nearest = loot
			nearestDistance = distance
		}
	}
	return gamecore.Movement{ElapsedMS: 0, X: nearest.X, Y: nearest.Y}
}

func TestGameRoundUsesOneDailyAttemptAcrossGames(t *testing.T) {
	truncateTables(t)
	user := createGameTestUser(t)
	now := time.Date(2026, 12, 12, 10, 0, 0, 0, shanghaiLocation)

	view, err := StartGameRound(user.Id, GameKeyCoinCapture, now)
	require.NoError(t, err)
	require.NotNil(t, view.Round)
	assert.Equal(t, GameKeyCoinCapture, view.Round.GameKey)
	assert.ElementsMatch(t, []string{GameKeyCoinCapture, GameKeyVaultDive, GameKeyStarPinball}, view.Games)
	roundID := view.Round.RoundId

	duplicate, err := StartGameRound(user.Id, GameKeyCoinCapture, now.Add(time.Minute))
	require.NoError(t, err)
	require.NotNil(t, duplicate.Round)
	assert.Equal(t, roundID, duplicate.Round.RoundId)

	_, err = StartGameRound(user.Id, GameKeyVaultDive, now.Add(2*time.Minute))
	assert.ErrorIs(t, err, ErrGameAlreadySelected)
	_, err = StartGameRound(user.Id, GameKeyStarPinball, now.Add(3*time.Minute))
	assert.ErrorIs(t, err, ErrGameAlreadySelected)

	var count int64
	require.NoError(t, DB.Model(&GameRound{}).Where("user_id = ?", user.Id).Count(&count).Error)
	assert.Equal(t, int64(1), count)
}

func TestStarPinballSettlesDailyMapOnce(t *testing.T) {
	truncateTables(t)
	user := createGameTestUser(t)
	now := time.Date(2026, 12, 11, 16, 0, 0, 0, time.UTC)
	view, err := StartGameRound(user.Id, GameKeyStarPinball, now)
	require.NoError(t, err)
	require.NotNil(t, view.Round)
	game, ok := view.Game.(*starpinball.Game)
	require.True(t, ok)
	assert.Equal(t, starpinball.NewGame("2026-12-12"), game)
	resumed, err := GetGameToday(user.Id, now.Add(time.Second))
	require.NoError(t, err)
	assert.Equal(t, game, resumed.Game)
	_, err = StartGameRound(user.Id, GameKeyCoinCapture, now.Add(time.Second))
	assert.ErrorIs(t, err, ErrGameAlreadySelected)

	star := game.Stages[0].Groups[0].Stars[0]
	distance := math.Hypot(float64(star.X-360), float64(star.Y-846))
	aim := math.Round(float64(star.X-360) * 1000 / distance)
	trace := []gamecore.Movement{{X: aim, Y: -math.Round(math.Sqrt(1_000_000 - aim*aim))}}
	_, err = SettleGameRound(user.Id, view.Round.RoundId, trace, now.Add(49*time.Second))
	assert.ErrorIs(t, err, ErrGameNotFinished)
	_, err = SettleGameRound(user.Id, view.Round.RoundId, []gamecore.Movement{{X: 8000}}, now.Add(time.Minute))
	assert.ErrorIs(t, err, ErrGameInput)
	settled, err := SettleGameRound(user.Id, view.Round.RoundId, trace, now.Add(time.Minute))
	require.NoError(t, err)
	require.NotNil(t, settled.Round)
	assert.Positive(t, settled.Round.Score)
	assert.LessOrEqual(t, settled.Round.Score, 8000)
	assert.Equal(t, settled.Round.Score/10, settled.Round.RewardCents)
	assert.Empty(t, settled.Round.State)
	duplicate, err := SettleGameRound(user.Id, view.Round.RoundId, nil, now.Add(2*time.Minute))
	require.NoError(t, err)
	require.NotNil(t, duplicate.Round)
	assert.Equal(t, settled.Round.Score, duplicate.Round.Score)
	var credited User
	require.NoError(t, DB.First(&credited, user.Id).Error)
	assert.Equal(t, user.Quota+settled.Round.Quota, credited.Quota)
	ranks, err := GetGameLeaderboard(GameKeyStarPinball, now)
	require.NoError(t, err)
	require.Len(t, ranks, 1)
	assert.Equal(t, settled.Round.Score, ranks[0].Score)
}

func TestSettleGameRoundRequiresTimeAndCreditsExactlyOnce(t *testing.T) {
	truncateTables(t)
	user := createGameTestUser(t)
	now := time.Date(2026, 12, 12, 10, 0, 0, 0, shanghaiLocation)
	view, err := StartGameRound(user.Id, GameKeyVaultDive, now)
	require.NoError(t, err)
	require.NotNil(t, view.Round)
	game, ok := view.Game.(*vaultdive.Game)
	require.True(t, ok)
	movements := []gamecore.Movement{nearestVaultLootMovement(game)}

	_, err = SettleGameRound(user.Id, view.Round.RoundId, movements, now.Add(30*time.Second))
	assert.ErrorIs(t, err, ErrGameNotFinished)

	settled, err := SettleGameRound(user.Id, view.Round.RoundId, movements, now.Add(61*time.Second))
	require.NoError(t, err)
	require.NotNil(t, settled.Round)
	assert.Equal(t, GameSettled, settled.Round.Status)
	assert.Positive(t, settled.Round.Score)
	assert.Positive(t, settled.Round.RewardCents)
	assert.Equal(t, "", settled.Round.State)

	var creditedUser User
	require.NoError(t, DB.First(&creditedUser, user.Id).Error)
	creditedQuota := creditedUser.Quota
	assert.Greater(t, creditedQuota, user.Quota)

	repeated, err := SettleGameRound(user.Id, view.Round.RoundId, nil, now.Add(62*time.Second))
	require.NoError(t, err)
	require.NotNil(t, repeated.Round)
	assert.Equal(t, settled.Round.Score, repeated.Round.Score)
	assert.Equal(t, settled.Round.Quota, repeated.Round.Quota)

	require.NoError(t, DB.First(&creditedUser, user.Id).Error)
	assert.Equal(t, creditedQuota, creditedUser.Quota)
	var logCount int64
	require.NoError(t, DB.Model(&Log{}).
		Where("user_id = ? AND type = ?", user.Id, LogTypeSystem).
		Count(&logCount).Error)
	assert.Equal(t, int64(1), logCount)
}

func TestGameLeaderboardFiltersGameAndDay(t *testing.T) {
	truncateTables(t)
	now := time.Date(2026, 12, 12, 10, 0, 0, 0, shanghaiLocation)
	today := now.Format("2006-01-02")
	yesterday := now.AddDate(0, 0, -1).Format("2006-01-02")
	fixtures := []GameRound{
		{RoundId: "coin-low", UserId: 101, GameDay: today, GameKey: GameKeyCoinCapture, DisplayName: "Low", Status: GameSettled, Score: 500},
		{RoundId: "coin-high", UserId: 102, GameDay: today, GameKey: GameKeyCoinCapture, DisplayName: "High", Status: GameSettled, Score: 600},
		{RoundId: "vault-only", UserId: 103, GameDay: today, GameKey: GameKeyVaultDive, DisplayName: "Vault", Status: GameSettled, Score: 700},
		{RoundId: "coin-yesterday", UserId: 104, GameDay: yesterday, GameKey: GameKeyCoinCapture, DisplayName: "Old", Status: GameSettled, Score: 900},
		{RoundId: "coin-playing", UserId: 105, GameDay: today, GameKey: GameKeyCoinCapture, DisplayName: "Playing", Status: GamePlaying, Score: 0},
	}
	require.NoError(t, DB.Create(&fixtures).Error)

	coinRanks, err := GetGameLeaderboard(GameKeyCoinCapture, now)
	require.NoError(t, err)
	require.Len(t, coinRanks, 2)
	assert.Equal(t, "High", coinRanks[0].DisplayName)
	assert.Equal(t, "Low", coinRanks[1].DisplayName)

	vaultRanks, err := GetGameLeaderboard(GameKeyVaultDive, now)
	require.NoError(t, err)
	require.Len(t, vaultRanks, 1)
	assert.Equal(t, "Vault", vaultRanks[0].DisplayName)
}

func TestInitializeGameRoundsBackfillsLegacyRows(t *testing.T) {
	truncateTables(t)
	round := GameRound{
		RoundId: "legacy-round", UserId: 201, GameDay: "2026-12-12",
		GameKey: GameKeyCoinCapture, DisplayName: "Legacy", Status: GameSettled,
	}
	require.NoError(t, DB.Create(&round).Error)
	require.NoError(t, DB.Model(&GameRound{}).
		Where("round_id = ?", round.RoundId).
		Update("game_key", "").Error)

	require.NoError(t, InitializeGameRounds())
	var migrated GameRound
	require.NoError(t, DB.Where("round_id = ?", round.RoundId).First(&migrated).Error)
	assert.Equal(t, GameKeyCoinCapture, migrated.GameKey)
}
