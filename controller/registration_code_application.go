package controller

import (
	"context"
	"encoding/hex"
	"errors"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const registrationApplicationPurposeLimit = 500

func SubmitRegistrationCodeApplication(c *gin.Context) {
	if !common.RegistrationCodeEnabled {
		common.ApiErrorStatus(c, http.StatusForbidden, common.NewMessage("Registration code applications are closed"))
		return
	}
	var body struct {
		Email   string `json:"email"`
		Purpose string `json:"purpose"`
	}
	if c.ContentType() != gin.MIMEJSON || common.DecodeJson(c.Request.Body, &body) != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	email := model.NormalizeEmail(body.Email)
	// The shared SMTP sender also accepts semicolon-separated recipient lists.
	// An application must identify exactly one address.
	if len(email) > 254 || strings.ContainsAny(body.Email, "\r\n;") || common.Validate.Var(email, "required,email") != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Enter a valid email address"))
		return
	}
	purpose := strings.TrimSpace(strings.ReplaceAll(strings.ReplaceAll(body.Purpose, "\r\n", "\n"), "\r", "\n"))
	if purpose == "" {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Enter a reason for applying"))
		return
	}
	if utf8.RuneCountInString(purpose) > registrationApplicationPurposeLimit {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Application reason must be {{max}} characters or fewer", map[string]any{"max": registrationApplicationPurposeLimit}))
		return
	}
	if strings.ContainsFunc(purpose, func(r rune) bool { return unicode.IsControl(r) && r != '\n' && r != '\t' }) {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	ip, err := netip.ParseAddr(c.ClientIP())
	if err != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	language := i18n.StatedLang(c)
	if !i18n.IsSupported(language) {
		language = common.DefaultLanguage
	}
	lookupCode, retryAfter, err := model.SubmitRegistrationCodeApplication(c.Request.Context(), email, purpose, language, ip.WithZone("").Unmap().String(), time.Now())
	if err != nil {
		common.ApiErrorStatus(c, http.StatusInternalServerError, common.NewMessage("Failed to submit the application"))
		return
	}
	if retryAfter > 0 {
		c.Header("Retry-After", strconv.FormatInt(retryAfter, 10))
		common.ApiErrorStatus(c, http.StatusTooManyRequests, common.NewMessage("You can submit up to two requests in 24 hours. Please try again later."))
		return
	}
	common.ApiSuccess(c, gin.H{"lookup_code": lookupCode})
}

func LookupRegistrationCodeApplication(c *gin.Context) {
	const notFound = "We couldn't find an application for this lookup code."
	var body struct {
		LookupCode string `json:"lookup_code"`
	}
	if c.ContentType() != gin.MIMEJSON || common.DecodeJson(c.Request.Body, &body) != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	lookupCode := strings.ToUpper(strings.TrimSpace(body.LookupCode))
	if len(lookupCode) < 26 || len(lookupCode) > 64 || strings.ContainsFunc(lookupCode, func(r rune) bool {
		return (r < 'A' || r > 'Z') && (r < '2' || r > '7')
	}) {
		common.ApiErrorStatus(c, http.StatusNotFound, common.NewMessage(notFound))
		return
	}
	status, err := model.LookupRegistrationCodeApplication(c.Request.Context(), lookupCode, time.Now())
	if errors.Is(err, gorm.ErrRecordNotFound) {
		common.ApiErrorStatus(c, http.StatusNotFound, common.NewMessage(notFound))
		return
	}
	if err != nil {
		common.ApiErrorStatus(c, http.StatusInternalServerError, common.NewMessage("Failed to check application status"))
		return
	}
	common.ApiSuccess(c, gin.H{"status": status})
}

func ListRegistrationCodeApplications(c *gin.Context) {
	page := common.GetPageQuery(c)
	items, total, err := model.ListRegistrationCodeApplications(c.Request.Context(), c.Query("keyword"), c.Query("status"), page.GetStartIdx(), page.GetPageSize())
	if err != nil {
		common.ApiErrorStatus(c, http.StatusInternalServerError, common.NewMessage("Failed to load applications"))
		return
	}
	page.SetTotal(int(total))
	page.SetItems(items)
	common.ApiSuccess(c, page)
}

func DeleteRegistrationCodeApplication(c *gin.Context) {
	id := c.Param("id")
	if len(id) != 64 {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	if _, err := hex.DecodeString(id); err != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	application, err := model.DeleteRegistrationCodeApplication(c.Request.Context(), id)
	if err != nil {
		switch {
		case errors.Is(err, model.ErrRegistrationApplicationState):
			common.ApiErrorStatus(c, http.StatusConflict, common.NewMessage("The application is currently being sent and cannot be deleted"))
		case errors.Is(err, gorm.ErrRecordNotFound):
			common.ApiErrorStatus(c, http.StatusNotFound, common.NewMessage("Registration code application not found"))
		default:
			common.ApiErrorStatus(c, http.StatusInternalServerError, common.NewMessage("Failed to delete the application"))
		}
		return
	}
	recordManageAudit(c, "registration_code_application.delete", map[string]any{
		"application_id": id,
		"status":         application.Status,
	})
	common.ApiSuccess(c, gin.H{})
}

func ReviewRegistrationCodeApplication(c *gin.Context) {
	id, action := c.Param("id"), c.Param("action")
	if len(id) != 64 {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	if _, err := hex.DecodeString(id); err != nil || (action != "approve" && action != "reject" && action != "resend") {
		common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Invalid parameters"))
		return
	}
	ctx := c.Request.Context()
	status := model.RegistrationApplicationRejected
	var err error
	if action == "reject" {
		err = model.RejectRegistrationCodeApplication(ctx, id, c.GetInt("id"), time.Now())
	} else {
		var application model.RegistrationCodeApplication
		var code model.RegistrationCode
		application, code, err = model.BeginRegistrationCodeApplicationDelivery(ctx, id, c.GetInt("id"), action == "resend", time.Now())
		if err == nil {
			mailErr := service.SendRegistrationCodeApplicationMail(application, code)
			finishCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
			status, err = model.FinishRegistrationCodeApplicationDelivery(finishCtx, id, application.DeliveryStartedAt, mailErr == nil, time.Now())
			cancel()
		}
	}
	if err != nil {
		switch {
		case errors.Is(err, model.ErrEmailAlreadyTaken):
			common.ApiErrorStatus(c, http.StatusConflict, common.NewMessage("Email address is already in use"))
		case errors.Is(err, model.ErrRegistrationApplicationState):
			common.ApiErrorStatus(c, http.StatusConflict, common.NewMessage("This application has already been processed"))
		case errors.Is(err, model.ErrRegistrationApplicationCodeUnavailable):
			common.ApiErrorStatus(c, http.StatusConflict, common.NewMessage("This registration code can no longer be sent"))
		case errors.Is(err, gorm.ErrRecordNotFound):
			common.ApiErrorStatus(c, http.StatusNotFound, common.NewMessage("Registration code application not found"))
		default:
			common.ApiErrorStatus(c, http.StatusInternalServerError, common.NewMessage("Failed to update the application"))
		}
		return
	}
	recordManageAudit(c, "registration_code_application."+action, map[string]any{"application_id": id, "status": status})
	common.ApiSuccess(c, gin.H{"status": status})
}
