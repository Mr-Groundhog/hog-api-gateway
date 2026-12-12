package model

import (
	"crypto/rand"
	"errors"
	"fmt"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/pkg/coincapture"
	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/QuantumNous/new-api/pkg/starpinball"
	"github.com/QuantumNous/new-api/pkg/vaultdive"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	GamePlaying = 1
	GameSettled = 2

	GameKeyCoinCapture = "coin_capture"
	GameKeyVaultDive   = "vault_dive"
	GameKeyStarPinball = "star_pinball"

	CoinCapturePlaying = GamePlaying
	CoinCaptureSettled = GameSettled

	maxGameMovements = vaultdive.MaxMovements
)

var (
	ErrGameNotFound        = common.NewMessage("Game round was not found")
	ErrGameConflict        = common.NewMessage("Game state changed; please retry")
	ErrGameInput           = common.NewMessage("Invalid game movement")
	ErrGameNotFinished     = common.NewMessage("The game has not finished yet")
	ErrGameAlreadySelected = common.NewMessage("You already chose a game today. Come back tomorrow.")

	ErrCoinCaptureNotFound    = ErrGameNotFound
	ErrCoinCaptureConflict    = ErrGameConflict
	ErrCoinCaptureInput       = ErrGameInput
	ErrCoinCaptureNotFinished = ErrGameNotFinished
)

// GameRound reserves one shared daily attempt and stores the authoritative
// state, immutable score and quota reward for whichever game was selected.
type GameRound struct {
	Id          int    `json:"-" gorm:"primaryKey;autoIncrement"`                                                                                       // Database-generated primary key.
	RoundId     string `json:"round_id" gorm:"type:varchar(32);not null;uniqueIndex"`                                                                   // Random public round identifier; never authenticates a request by itself.
	UserId      int    `json:"-" gorm:"not null;uniqueIndex:ux_coin_capture_user_day"`                                                                  // Authenticated player, unique together with GameDay so one game is allowed per day.
	GameDay     string `json:"game_day" gorm:"type:varchar(10);not null;uniqueIndex:ux_coin_capture_user_day;index:idx_game_round_game_day,priority:2"` // Date of the attempt in Asia/Shanghai, YYYY-MM-DD; reserved at start.
	GameKey     string `json:"game_key" gorm:"type:varchar(32);not null;default:coin_capture;index:idx_game_round_game_day,priority:1"`                 // Selected game identifier; legacy rows without a value are treated as coin_capture.
	DisplayName string `json:"display_name" gorm:"type:varchar(128);not null"`                                                                          // Public display name snapshot; fallback usernames are masked.
	Status      int    `json:"status" gorm:"not null;index:idx_coin_capture_pending,priority:1;index:idx_coin_capture_ranking,priority:1"`              // 1 while playing, 2 after an atomic and idempotent settlement.
	State       string `json:"-" gorm:"type:text;not null"`                                                                                             // Server-generated initial state for the selected game; cleared after settlement.
	Score       int    `json:"score" gorm:"not null;index:idx_coin_capture_ranking,priority:2"`                                                         // Server-calculated final score, bounded by the selected game's maximum.
	RewardCents int    `json:"reward_cents" gorm:"not null"`                                                                                            // floor(Score/10), the base quota value credited for the daily attempt.
	Quota       int    `json:"quota" gorm:"type:bigint;not null"`                                                                                       // Actual internal quota credited, converted with the top-up quota helper.
	TopUpId     int    `json:"top_up_id" gorm:"not null"`                                                                                               // Legacy payment-order reference; new rewards use system type usage logs and leave this zero.
	StartedAt   int64  `json:"started_at" gorm:"bigint;not null;index:idx_coin_capture_pending,priority:2"`                                             // Server Unix milliseconds when the selected game's timer starts.
	SettledAt   int64  `json:"settled_at" gorm:"bigint;not null"`                                                                                       // Server Unix milliseconds when score and quota are committed; zero until settled.
	Sequence    int64  `json:"sequence" gorm:"bigint;not null"`                                                                                         // Number of replayed target changes after settlement.
	Revision    int64  `json:"-" gorm:"bigint;not null"`                                                                                                // Compare-and-swap revision that also protects SQLite, which has no SELECT FOR UPDATE.
	LastInputAt int64  `json:"-" gorm:"bigint;not null"`                                                                                                // Legacy last-sync timestamp; retained for existing rows, new rounds set it to StartedAt.
}

func (GameRound) TableName() string { return "coin_capture_rounds" }

type GameView struct {
	Round        *GameRound `json:"round"`
	Game         any        `json:"game,omitempty"`
	ServerTime   int64      `json:"server_time"`
	RewardAmount string     `json:"reward_amount"`
	Games        []string   `json:"games"`
}

type GameRanking struct {
	RoundId     string `json:"round_id"`
	DisplayName string `json:"display_name"`
	Score       int    `json:"score"`
}

type CoinCaptureRound = GameRound
type CoinCaptureView = GameView
type CoinCaptureRanking = GameRanking

func AvailableGameKeys() []string {
	return []string{GameKeyCoinCapture, GameKeyVaultDive, GameKeyStarPinball}
}

func InitializeGameRounds() error {
	return DB.Model(&GameRound{}).
		Where("game_key = ? OR game_key IS NULL", "").
		Update("game_key", GameKeyCoinCapture).Error
}

func normalizedGameKey(gameKey string) string {
	if gameKey == "" {
		return GameKeyCoinCapture
	}
	return gameKey
}

func isAvailableGame(gameKey string) bool {
	switch normalizedGameKey(gameKey) {
	case GameKeyCoinCapture, GameKeyVaultDive, GameKeyStarPinball:
		return true
	default:
		return false
	}
}

func newGameState(gameKey, gameDay string) (any, error) {
	switch normalizedGameKey(gameKey) {
	case GameKeyCoinCapture:
		return coincapture.NewGame(), nil
	case GameKeyVaultDive:
		return vaultdive.NewGame(), nil
	case GameKeyStarPinball:
		return starpinball.NewGame(gameDay), nil
	default:
		return nil, ErrGameNotFound
	}
}

func replayGame(gameKey string, state string, movements []gamecore.Movement) (int, int64, error) {
	switch normalizedGameKey(gameKey) {
	case GameKeyCoinCapture:
		game := &coincapture.Game{}
		if err := common.UnmarshalJsonStr(state, game); err != nil {
			return 0, 0, err
		}
		if err := game.Replay(movements); err != nil {
			return 0, 0, ErrGameInput
		}
		return game.Score, game.ElapsedMS, nil
	case GameKeyVaultDive:
		game := &vaultdive.Game{}
		if err := common.UnmarshalJsonStr(state, game); err != nil {
			return 0, 0, err
		}
		if err := game.Replay(movements); err != nil {
			return 0, 0, ErrGameInput
		}
		if !game.Finished {
			return 0, game.ElapsedMS, ErrGameNotFinished
		}
		return game.FinalScore(), game.ElapsedMS, nil
	case GameKeyStarPinball:
		var game starpinball.Game
		if err := common.UnmarshalJsonStr(state, &game); err != nil {
			return 0, 0, err
		}
		score, elapsed, err := game.Replay(movements)
		if err != nil {
			return 0, 0, ErrGameInput
		}
		return score, elapsed, nil
	default:
		return 0, 0, ErrGameNotFound
	}
}

func GetGameToday(userId int, now time.Time) (*GameView, error) {
	var round GameRound
	err := DB.Where("user_id = ? AND game_day = ?", userId, now.In(shanghaiLocation).Format("2006-01-02")).First(&round).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return &GameView{ServerTime: now.UnixMilli(), RewardAmount: "0.00", Games: AvailableGameKeys()}, nil
	}
	if err != nil {
		return nil, err
	}
	round.GameKey = normalizedGameKey(round.GameKey)
	view := &GameView{
		Round:        &round,
		ServerTime:   now.UnixMilli(),
		RewardAmount: fmt.Sprintf("%d.%02d", round.RewardCents/100, round.RewardCents%100),
		Games:        AvailableGameKeys(),
	}
	if round.Status == GamePlaying {
		state, err := decodeGameState(round.GameKey, round.State)
		if err != nil {
			return nil, err
		}
		view.Game = state
	}
	return view, nil
}

func decodeGameState(gameKey string, state string) (any, error) {
	switch normalizedGameKey(gameKey) {
	case GameKeyCoinCapture:
		game := &coincapture.Game{}
		if err := common.UnmarshalJsonStr(state, game); err != nil {
			return nil, err
		}
		return game, nil
	case GameKeyVaultDive:
		game := &vaultdive.Game{}
		if err := common.UnmarshalJsonStr(state, game); err != nil {
			return nil, err
		}
		return game, nil
	case GameKeyStarPinball:
		var game starpinball.Game
		if err := common.UnmarshalJsonStr(state, &game); err != nil {
			return nil, err
		}
		return &game, nil
	default:
		return nil, ErrGameNotFound
	}
}

func GetCoinCaptureToday(userId int, now time.Time) (*GameView, error) {
	return GetGameTodayForGame(userId, GameKeyCoinCapture, now)
}

func GetGameTodayForGame(userId int, gameKey string, now time.Time) (*GameView, error) {
	view, err := GetGameToday(userId, now)
	if err != nil {
		return nil, err
	}
	if view.Round != nil && normalizedGameKey(view.Round.GameKey) != normalizedGameKey(gameKey) {
		return &GameView{
			ServerTime:   view.ServerTime,
			RewardAmount: "0.00",
			Games:        view.Games,
		}, nil
	}
	return view, nil
}

func StartGameRound(userId int, gameKey string, now time.Time) (*GameView, error) {
	gameKey = normalizedGameKey(gameKey)
	if !isAvailableGame(gameKey) {
		return nil, ErrGameNotFound
	}
	var user User
	if err := DB.Select("id", "username", "display_name", "status").First(&user, "id = ?", userId).Error; err != nil {
		return nil, err
	}
	if user.Status != common.UserStatusEnabled {
		return nil, gorm.ErrRecordNotFound
	}
	name := user.DisplayName
	if name == "" {
		name = user.Username
		_, size := utf8.DecodeRuneInString(name)
		if size > 0 {
			name = name[:size] + "***"
		}
	}
	gameDay := now.In(shanghaiLocation).Format("2006-01-02")
	state, err := newGameState(gameKey, gameDay)
	if err != nil {
		return nil, err
	}
	encodedState, err := common.Marshal(state)
	if err != nil {
		return nil, err
	}
	round := GameRound{
		RoundId: rand.Text(), UserId: userId, GameDay: gameDay,
		GameKey: gameKey, DisplayName: name, Status: GamePlaying, State: string(encodedState),
		StartedAt: now.UnixMilli(), LastInputAt: now.UnixMilli(),
	}
	// The unique user/day reservation is shared across processes and survives
	// refreshes, restarts, duplicate POSTs and midnight boundaries.
	if err := DB.Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_id"}, {Name: "game_day"}}, DoNothing: true,
	}).Create(&round).Error; err != nil {
		return nil, err
	}
	view, err := GetGameToday(userId, now)
	if err != nil {
		return nil, err
	}
	if view.Round == nil || normalizedGameKey(view.Round.GameKey) != gameKey {
		return nil, ErrGameAlreadySelected
	}
	return view, nil
}

func StartCoinCaptureRound(userId int, now time.Time) (*GameView, error) {
	return StartGameRound(userId, GameKeyCoinCapture, now)
}

// SettleGameRound replays the submitted movement history against the stored
// initial state, then atomically commits the result and credits the wallet.
func SettleGameRound(userId int, roundId string, movements []gamecore.Movement, now time.Time) (*GameView, error) {
	if roundId == "" || len(roundId) > 32 || userId <= 0 {
		return nil, ErrGameNotFound
	}
	if len(movements) > maxGameMovements {
		return nil, ErrGameInput
	}
	var view GameView
	var credited int
	err := DB.Transaction(func(tx *gorm.DB) error {
		var round GameRound
		if err := lockForUpdate(tx).Where("round_id = ? AND user_id = ?", roundId, userId).First(&round).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrGameNotFound
			}
			return err
		}
		round.GameKey = normalizedGameKey(round.GameKey)
		view.Round, view.ServerTime = &round, now.UnixMilli()
		view.RewardAmount = fmt.Sprintf("%d.%02d", round.RewardCents/100, round.RewardCents%100)
		if round.Status == GameSettled {
			return nil
		}
		score, elapsedMS, err := replayGame(round.GameKey, round.State, movements)
		if err != nil {
			return err
		}
		if elapsedMS <= 0 || now.UnixMilli()-round.StartedAt < elapsedMS {
			return ErrGameNotFinished
		}
		maxScore := coincapture.MaxScore
		switch round.GameKey {
		case GameKeyVaultDive:
			maxScore = vaultdive.MaxScore
		case GameKeyStarPinball:
			maxScore = starpinball.MaxScore
		}
		if score < 0 || score > maxScore {
			return ErrGameInput
		}
		round.Score = score
		round.RewardCents = score / 10
		view.RewardAmount = fmt.Sprintf("%d.%02d", round.RewardCents/100, round.RewardCents%100)
		round.Status = GameSettled
		round.SettledAt = now.UnixMilli()
		round.State = ""
		round.Sequence = int64(len(movements))
		if round.RewardCents > 0 {
			value := decimal.NewFromInt(int64(round.RewardCents)).Div(decimal.NewFromInt(100))
			quota, err := common.WalletQuotaFromDecimalStrict(value.Mul(decimal.NewFromFloat(common.QuotaPerUnit)))
			if err != nil || quota <= 0 {
				return ErrInvalidTopUpQuota
			}
			round.Quota = quota
		}
		update := tx.Model(&GameRound{}).Where("id = ? AND revision = ? AND status = ?", round.Id, round.Revision, GamePlaying).
			Updates(map[string]any{
				"state": round.State, "score": round.Score, "reward_cents": round.RewardCents,
				"quota": round.Quota, "status": round.Status, "settled_at": round.SettledAt,
				"sequence": round.Sequence, "last_input_at": round.LastInputAt, "revision": round.Revision + 1,
			})
		if update.Error != nil {
			return update.Error
		}
		if update.RowsAffected != 1 {
			return ErrGameConflict
		}
		if round.Status != GameSettled || round.Quota == 0 {
			return nil
		}
		// Grant the reward atomically with settlement and enforce the wallet
		// ceiling. Like lottery awards, this does not create a payment order.
		if err := creditTopUpQuota(tx.Where("status = ?", common.UserStatusEnabled), userId, round.Quota, nil); err != nil {
			return err
		}
		credited = round.Quota
		return nil
	})
	if err != nil {
		return nil, err
	}
	if credited > 0 {
		syncCreditUserQuotaCache(userId, credited, view.Round.GameKey)
		RecordLog(userId, LogTypeSystem, gameRewardMessage(view.Round.GameKey, view.Round.Score, credited))
	}
	return &view, nil
}

func gameRewardMessage(gameKey string, score int, quota int) *common.Message {
	formattedQuota := logger.FormatQuota(quota)
	switch normalizedGameKey(gameKey) {
	case GameKeyVaultDive:
		return common.NewMessage("Vault Dive: score {{score}}, quota added {{quota}}", map[string]any{
			"score": score, "quota": formattedQuota,
		})
	case GameKeyStarPinball:
		return common.NewMessage("Star Pinball: score {{score}}, quota added {{quota}}", map[string]any{
			"score": score, "quota": formattedQuota,
		})
	default:
		return common.NewMessage("Coin Capture Operation: score {{score}}, quota added {{quota}}", map[string]any{
			"score": score, "quota": formattedQuota,
		})
	}
}

func SettleCoinCaptureRound(userId int, roundId string, movements []gamecore.Movement, now time.Time) (*GameView, error) {
	return SettleGameRound(userId, roundId, movements, now)
}

func GetGameLeaderboard(gameKey string, now time.Time) ([]GameRanking, error) {
	gameKey = normalizedGameKey(gameKey)
	if !isAvailableGame(gameKey) {
		return nil, ErrGameNotFound
	}
	var rounds []GameRound
	query := DB.Model(&GameRound{}).
		Select("round_id", "display_name", "score").
		Where("status = ? AND game_day = ? AND game_key = ?", GameSettled, now.In(shanghaiLocation).Format("2006-01-02"), gameKey).
		Order("score DESC, settled_at ASC, id ASC").Limit(50)
	if err := query.Find(&rounds).Error; err != nil {
		return nil, err
	}
	rankings := make([]GameRanking, 0, len(rounds))
	for _, round := range rounds {
		rankings = append(rankings, GameRanking{
			RoundId: round.RoundId, DisplayName: round.DisplayName, Score: round.Score,
		})
	}
	return rankings, nil
}

func GetCoinCaptureLeaderboard(now time.Time) ([]GameRanking, error) {
	return GetGameLeaderboard(GameKeyCoinCapture, now)
}
