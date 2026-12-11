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
<body style="margin:0;padding:0;background-color:#ece8df;color:#171a1f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei',Arial,sans-serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;">{{APPROVED}}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#ece8df;">
    <tr>
      <td align="center" style="padding:44px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:620px;">
          <tr>
            <td style="padding:0 2px 12px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="color:#6f685f;font-size:11px;font-weight:700;letter-spacing:0.16em;line-height:1.4;text-transform:uppercase;">{{SYSTEM_NAME}}</td>
                  <td align="right">
                    <span style="display:inline-block;padding:6px 10px;border:1px solid #c7bfb2;color:#6f685f;font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-size:11px;font-weight:700;letter-spacing:0.12em;line-height:1.2;">NO. {{CODE_SUFFIX}}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 34px 36px;background-color:#171a1f;border-top:5px solid #df6a37;">
              <div style="color:#f0a06d;font-size:11px;font-weight:700;letter-spacing:0.18em;line-height:1.4;text-transform:uppercase;">{{CODE_LABEL}}</div>
              <div style="margin-top:14px;color:#fffaf2;font-family:'Iowan Old Style',Georgia,'Noto Serif SC','Songti SC',SimSun,serif;font-size:30px;font-weight:600;line-height:1.45;">{{APPROVED}}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 34px 32px;background-color:#fffdf8;border-right:1px solid #d8d0c4;border-left:1px solid #d8d0c4;">
              <div style="color:#8a8175;font-size:11px;font-weight:700;letter-spacing:0.16em;line-height:1.4;text-transform:uppercase;">{{CODE_LABEL}}</div>
              <div style="margin-top:10px;color:#171a1f;font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-size:38px;font-weight:700;letter-spacing:0.12em;line-height:1.3;word-break:break-word;">{{CODE}}</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-top:26px;border-top:1px dashed #c8bfb2;">
                <tr>
                  <td style="height:26px;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="4" style="width:4px;background-color:#df6a37;font-size:0;line-height:0;">&nbsp;</td>
                  <td style="padding-left:14px;color:#514b43;font-size:14px;line-height:1.7;">{{EXPIRY}}</td>
                </tr>
              </table>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;">
                <tr>
                  <td style="background-color:#171a1f;">
                    <a href="{{SIGN_UP_URL}}" style="display:inline-block;padding:14px 24px;color:#fffaf2;font-size:14px;font-weight:700;line-height:1.2;text-decoration:none;">{{SIGN_UP}}&nbsp;&nbsp;<span style="color:#f0a06d;">&#8594;</span></a>
                  </td>
                </tr>
              </table>
              <p style="margin:16px 0 0;color:#8a8175;font-size:11px;line-height:1.6;word-break:break-all;">
                <a href="{{SIGN_UP_URL}}" style="color:#8a8175;text-decoration:underline;">{{SIGN_UP_URL}}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 34px;background-color:#f4efe6;border:1px solid #d8d0c4;border-top:0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="color:#7a7267;font-size:11px;font-weight:700;letter-spacing:0.12em;line-height:1.4;text-transform:uppercase;">{{SYSTEM_NAME}}</td>
                  <td align="right" style="color:#9a9185;font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-size:11px;line-height:1.4;">NO. {{CODE_SUFFIX}}</td>
                </tr>
              </table>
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
	codeSuffix := code.Key
	if len(codeSuffix) > 4 {
		codeSuffix = codeSuffix[len(codeSuffix)-4:]
	}
	expiryLocation := time.FixedZone("UTC+8", 8*60*60)
	content := strings.NewReplacer(
		"{{LANG}}", html.EscapeString(lang),
		"{{SYSTEM_NAME}}", html.EscapeString(common.SystemName),
		"{{APPROVED}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeApproved),
		"{{CODE_LABEL}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeLabel),
		"{{CODE}}", html.EscapeString(code.Key),
		"{{CODE_SUFFIX}}", html.EscapeString(codeSuffix),
		"{{EXPIRY}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeExpiry, map[string]any{
			"Expiry": time.Unix(code.ExpiredTime, 0).In(expiryLocation).Format("2006-01-02 15:04:05 MST"),
		}),
		"{{SIGN_UP_URL}}", html.EscapeString(link),
		"{{SIGN_UP}}", i18n.Translate(lang, i18n.MsgEmailRegistrationCodeSignUp),
	).Replace(registrationCodeEmailTemplate)
	return common.SendEmail(subject, application.Email, content)
}
