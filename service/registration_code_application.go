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

const registrationCodeEmailTemplate = `<!doctype html>
<html lang="{{LANG}}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{SYSTEM_NAME}}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f6fb;color:#172033;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei',Arial,sans-serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;">{{APPROVED}}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#f3f6fb;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:24px;overflow:hidden;">
          <tr>
            <td style="height:6px;background-color:#2f80ed;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:32px 40px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="44" valign="middle" style="width:44px;">
                    <div style="width:44px;height:44px;background-color:#eaf2ff;border-radius:14px;color:#2563eb;font-size:21px;font-weight:700;line-height:44px;text-align:center;" aria-hidden="true">&#10003;</div>
                  </td>
                  <td valign="middle" style="padding-left:14px;">
                    <div style="font-size:18px;font-weight:700;line-height:1.4;color:#172033;">{{SYSTEM_NAME}}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 40px 0;">
              <p style="margin:0;color:#172033;font-size:26px;font-weight:700;line-height:1.45;letter-spacing:-0.01em;">{{APPROVED}}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 40px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#f7faff;border:1px solid #dbe8ff;border-radius:16px;">
                <tr>
                  <td style="padding:22px 24px;color:#173b73;font-size:20px;font-weight:700;line-height:1.6;word-break:break-word;">{{CODE_VALUE}}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 40px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#fff8e8;border:1px solid #f2dca9;border-radius:14px;">
                <tr>
                  <td style="padding:14px 16px;color:#6c4f12;font-size:14px;line-height:1.7;">{{EXPIRY}}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 34px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="background-color:#2563eb;border-radius:12px;">
                    <a href="{{SIGN_UP_URL}}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:15px;font-weight:700;line-height:1.2;text-decoration:none;">{{SIGN_UP}}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;color:#7b8798;font-size:12px;line-height:1.6;word-break:break-all;">
                <a href="{{SIGN_UP_URL}}" style="color:#7b8798;text-decoration:underline;">{{SIGN_UP_URL}}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 40px 26px;background-color:#f8fafc;border-top:1px solid #edf1f6;">
              <div style="color:#7b8798;font-size:12px;line-height:1.6;">{{SYSTEM_NAME}}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

// SendRegistrationCodeApplicationMail uses the site's configured mail provider.
func SendRegistrationCodeApplicationMail(application model.RegistrationCodeApplication, code model.RegistrationCode) error {
	base, err := url.Parse(strings.TrimSpace(system_setting.ServerAddress))
	if err != nil || base.Host == "" || base.User != nil || (base.Scheme != "http" && base.Scheme != "https") {
		return fmt.Errorf("invalid site address for the registration email")
	}
	base.RawQuery, base.Fragment = "", ""
	link := base.JoinPath("sign-up").String()
	lang := application.Language
	subject := i18n.Translate(lang, i18n.MsgEmailRegistrationCodeSubject, map[string]any{"SystemName": common.SystemName})
	content := strings.NewReplacer(
		"{{LANG}}", html.EscapeString(lang),
		"{{SYSTEM_NAME}}", html.EscapeString(common.SystemName),
		"{{APPROVED}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeApproved),
		"{{CODE_VALUE}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeValue, map[string]any{"Code": html.EscapeString(code.Key)}),
		"{{EXPIRY}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeExpiry, map[string]any{
			"Expiry": time.Unix(code.ExpiredTime, 0).UTC().Format("2006-01-02 15:04:05 MST"),
		}),
		"{{SIGN_UP_URL}}", html.EscapeString(link),
		"{{SIGN_UP}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeSignUp),
	).Replace(registrationCodeEmailTemplate)
	return common.SendEmail(subject, application.Email, content)
}
