package middleware

import (
	"mime"
	"net/http"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting"
	"github.com/gin-gonic/gin"
)

// gameBrowserWrite requires a console session and protects reward writes even
// in HTTP development mode. Fetch Metadata handles same-origin requests
// through proxies; older browsers fall back to Origin/Referer verification.
func gameBrowserWrite(headerName string, codePrefix string) gin.HandlerFunc {
	protection := http.NewCrossOriginProtection()
	for _, origin := range common.SessionCookieTrustedURLs {
		if err := protection.AddTrustedOrigin(origin); err != nil {
			common.SysError(common.LogText("game trusted origin rejected: %s", err.Error()))
		}
	}
	return func(c *gin.Context) {
		if c.GetBool("use_access_token") {
			abortWithWebMessage(c, http.StatusForbidden, codePrefix+"_SESSION_REQUIRED", common.NewMessage("A browser login session is required to play"))
			return
		}
		request := c.Request
		if request.Header.Get("Sec-Fetch-Site") != "same-origin" {
			origin, ok := requestBrowserOrigin(request)
			if !ok {
				abortWithWebMessage(c, http.StatusForbidden, codePrefix+"_ORIGIN_FORBIDDEN", common.NewMessage("Game request origin is not allowed"))
				return
			}
			if request.Header.Get("Origin") == "" {
				request = request.Clone(request.Context())
				request.Header.Set("Origin", origin)
			}
		}
		if err := protection.Check(request); err != nil {
			abortWithWebMessage(c, http.StatusForbidden, codePrefix+"_ORIGIN_FORBIDDEN", common.NewMessage("Game request origin is not allowed"))
			return
		}
		mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
		if err != nil || mediaType != "application/json" || c.GetHeader(headerName) != "1" {
			abortWithWebMessage(c, http.StatusBadRequest, codePrefix+"_INVALID_REQUEST", common.NewMessage("Invalid game request"))
			return
		}
		// At most 2500 fixed-tick target changes for a 50-second game.
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 512*1024)
		c.Next()
	}
}

func CoinCaptureBrowserWrite() gin.HandlerFunc {
	return gameBrowserWrite("X-Coin-Capture", "COIN_CAPTURE")
}

func GameCenterBrowserWrite() gin.HandlerFunc {
	return gameBrowserWrite("X-Game-Center", "GAME_CENTER")
}

func CoinCaptureStartEnabled() gin.HandlerFunc {
	return gameStartEnabled("COIN_CAPTURE_DISABLED", "Coin Capture Operation is currently unavailable")
}

func GameCenterStartEnabled() gin.HandlerFunc {
	return gameStartEnabled("GAME_CENTER_DISABLED", "Game Center is currently unavailable")
}

func gameStartEnabled(disabledCode string, disabledMessage string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !setting.IsSidebarModuleEnabled("personal", "welfareAirdrop") {
			abortWithWebMessage(c, http.StatusForbidden, disabledCode, common.NewMessage(disabledMessage))
			return
		}
		c.Next()
	}
}

func CoinCaptureRateLimit() gin.HandlerFunc {
	return userRateLimitFactory(10, 60, "coin-capture-settlement")
}

func CoinCaptureStartRateLimit() gin.HandlerFunc {
	return userRateLimitFactory(5, 60, "coin-capture-start")
}

func GameCenterRateLimit() gin.HandlerFunc {
	return userRateLimitFactory(10, 60, "game-center-settlement")
}

func GameCenterStartRateLimit() gin.HandlerFunc {
	return userRateLimitFactory(5, 60, "game-center-start")
}
