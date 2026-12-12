package controller

import (
	"errors"
	"net/http"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/pkg/gamecore"
	"github.com/gin-gonic/gin"
)

func GetGameStatus(c *gin.Context) {
	view, err := model.GetGameToday(c.GetInt("id"), time.Now())
	if err != nil {
		common.SysError(common.LogText("game center status failed: %s", err.Error()))
		common.ApiErrorStatus(c, http.StatusServiceUnavailable, common.NewMessage("Failed to load the game"))
		return
	}
	common.ApiSuccess(c, view)
}

func GetGameLeaderboard(c *gin.Context) {
	gameKey := c.Query("game")
	rounds, err := model.GetGameLeaderboard(gameKey, time.Now())
	if err != nil {
		if errors.Is(err, model.ErrGameNotFound) {
			common.ApiError(c, model.ErrGameNotFound)
			return
		}
		common.SysError(common.LogText("game center leaderboard failed: %s", err.Error()))
		common.ApiErrorStatus(c, http.StatusServiceUnavailable, common.NewMessage("Failed to load player rankings"))
		return
	}
	common.ApiSuccess(c, rounds)
}

func StartGame(c *gin.Context) {
	var body struct {
		GameKey string `json:"game_key"`
	}
	if err := common.DecodeJson(c.Request.Body, &body); err != nil || body.GameKey == "" {
		common.ApiError(c, common.NewMessage("Invalid game request"))
		return
	}
	view, err := model.StartGameRound(c.GetInt("id"), body.GameKey, time.Now())
	if err != nil {
		if errors.Is(err, model.ErrGameAlreadySelected) {
			common.ApiErrorStatus(c, http.StatusConflict, err)
			return
		}
		if errors.Is(err, model.ErrGameNotFound) {
			common.ApiErrorStatus(c, http.StatusNotFound, err)
			return
		}
		common.SysError(common.LogText("game center start failed: %s", err.Error()))
		common.ApiError(c, common.NewMessage("Failed to start the game"))
		return
	}
	common.ApiSuccess(c, view)
}

func SettleGame(c *gin.Context) {
	var body struct {
		RoundId   string              `json:"round_id"`
		Movements []gamecore.Movement `json:"movements"`
	}
	if err := common.DecodeJson(c.Request.Body, &body); err != nil {
		common.ApiError(c, common.NewMessage("Invalid game request"))
		return
	}
	view, err := model.SettleGameRound(c.GetInt("id"), body.RoundId, body.Movements, time.Now())
	if err != nil {
		if errors.Is(err, model.ErrGameInput) || errors.Is(err, model.ErrGameNotFound) || errors.Is(err, model.ErrGameNotFinished) {
			common.ApiError(c, err)
			return
		}
		if errors.Is(err, model.ErrGameConflict) {
			common.ApiErrorStatus(c, http.StatusConflict, err)
			return
		}
		common.SysError(common.LogText("game center settlement failed: %s", err.Error()))
		common.ApiError(c, common.NewMessage("Failed to settle the game; please retry"))
		return
	}
	common.ApiSuccess(c, view)
}
