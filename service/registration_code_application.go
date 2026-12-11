package service

import (
	"fmt"
	"html"
	"net/url"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
)

// SendRegistrationCodeApplicationMail uses the site's configured mail provider
// and the same HTML paragraph format as the existing account emails.
func SendRegistrationCodeApplicationMail(application model.RegistrationCodeApplication, code model.RegistrationCode) error {
	base, err := url.Parse(strings.TrimSpace(system_setting.ServerAddress))
	if err != nil || base.Host == "" || base.User != nil || (base.Scheme != "http" && base.Scheme != "https") {
		return fmt.Errorf("invalid site address for the registration email")
	}
	base.RawQuery, base.Fragment = "", ""
	link := base.JoinPath("sign-up").String()
	lang := application.Language
	subject := i18n.Translate(lang, i18n.MsgEmailRegistrationCodeSubject, map[string]any{"SystemName": common.SystemName})
	content := fmt.Sprintf("<p>%s</p><p>%s</p><p>%s</p><p><a href=\"%s\">%s</a></p>",
		i18n.Translate(lang, i18n.MsgEmailRegistrationCodeApproved),
		i18n.Translate(lang, i18n.MsgEmailRegistrationCodeValue, map[string]any{"Code": html.EscapeString(code.Key)}),
		i18n.Translate(lang, i18n.MsgEmailRegistrationCodeExpiry, map[string]any{
			"Expiry": time.Unix(code.ExpiredTime, 0).UTC().Format("2006-01-02 15:04:05 MST"),
		}),
		html.EscapeString(link),
		i18n.Translate(lang, i18n.MsgEmailRegistrationCodeSignUp),
	)
	return common.SendEmail(subject, application.Email, content)
}
