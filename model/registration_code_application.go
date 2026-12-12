package model

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	RegistrationApplicationPending    = "pending"
	RegistrationApplicationRejected   = "rejected"
	RegistrationApplicationSending    = "sending"
	RegistrationApplicationSendFailed = "send_failed"
	RegistrationApplicationSent       = "sent"

	RegistrationApplicationCodeLifetime    = 24 * time.Hour
	RegistrationApplicationDeliveryTimeout = 5 * time.Minute
	registrationApplicationIPWindow        = 24 * time.Hour
	registrationApplicationReceiptLifetime = 30 * 24 * time.Hour
)

var (
	ErrRegistrationApplicationState           = errors.New("registration code application state changed")
	ErrRegistrationApplicationCodeUnavailable = errors.New("registration code unavailable for delivery")
)

// RegistrationCodeApplication is an actual request visible to reviewers.
type RegistrationCodeApplication struct {
	Id                string  `json:"id" gorm:"type:char(64);primaryKey"`            // SHA-256 digest of the private lookup code.
	Email             string  `json:"email" gorm:"type:varchar(254);not null"`       // Normalized address to which the issued code is sent.
	ActiveEmailKey    *string `json:"-" gorm:"type:char(64);uniqueIndex"`            // Digest of the email while the application prevents another submission. NULL releases the slot.
	Purpose           string  `json:"purpose" gorm:"type:text;not null"`             // Applicant's reason, stored as plain text.
	Language          string  `json:"-" gorm:"type:varchar(16);not null"`            // Language selected at submission for the result email.
	Status            string  `json:"status" gorm:"type:varchar(16);not null;index"` // Pending, rejected, sending, send_failed, or sent.
	SubmittedAt       int64   `json:"submitted_at" gorm:"not null;index"`            // Submission time as Unix seconds.
	ReviewedAt        int64   `json:"reviewed_at"`                                   // Approval or rejection time as Unix seconds, or zero when pending.
	ReviewedBy        int     `json:"reviewed_by"`                                   // ID of the administrator who approved or rejected the request.
	CodeId            int     `json:"-"`                                             // ID of the issued registration code, or zero before approval.
	DeliveryStartedAt int64   `json:"delivery_started_at"`                           // Start of the latest delivery attempt as Unix seconds.
	SentAt            int64   `json:"sent_at"`                                       // Time the mail provider accepted the message as Unix seconds, or zero.
}

// RegistrationCodeApplicationReceipt records every acknowledged submission,
// including one suppressed by the email rules, without storing its email.
type RegistrationCodeApplicationReceipt struct {
	Digest    string `gorm:"type:char(64);primaryKey"` // SHA-256 digest of the lookup code, also the application ID when a request was created.
	ExpiresAt int64  `gorm:"not null"`                 // Lookup expiry as Unix seconds.
}

// RegistrationCodeApplicationIPLimit retains the two most recent submissions per IP.
type RegistrationCodeApplicationIPLimit struct {
	IPHash            string `gorm:"type:char(64);primaryKey"` // SHA-256 digest of the canonical client IP.
	LastAttemptAt     int64  `gorm:"not null"`                 // Latest submission time as Unix seconds, or zero.
	PreviousAttemptAt int64  `gorm:"not null"`                 // Previous submission time as Unix seconds, or zero.
}

func registrationApplicationDigest(value string) string {
	digest := sha256.Sum256([]byte(value))
	return hex.EncodeToString(digest[:])
}

// SubmitRegistrationCodeApplication charges the IP quota before inspecting the
// email. A blocked or duplicate email still gets an indistinguishable receipt.
func SubmitRegistrationCodeApplication(ctx context.Context, email, purpose, language, clientIP string, now time.Time) (string, int64, error) {
	lookupCode := rand.Text()
	applicationId := registrationApplicationDigest(lookupCode)
	email = NormalizeEmail(email)
	ipHash := registrationApplicationDigest(clientIP)
	var retryAfter int64
	err := DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		limit := RegistrationCodeApplicationIPLimit{IPHash: ipHash}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&limit).Error; err != nil {
			return err
		}
		if err := lockForUpdate(tx).Take(&limit, "ip_hash = ?", ipHash).Error; err != nil {
			return err
		}
		retryAfter = limit.PreviousAttemptAt + int64(registrationApplicationIPWindow/time.Second) - now.Unix()
		if limit.PreviousAttemptAt > 0 && retryAfter > 0 {
			return nil
		}
		retryAfter = 0
		previousAttempt := limit.LastAttemptAt
		if now.Unix()-previousAttempt >= int64(registrationApplicationIPWindow/time.Second) {
			previousAttempt = 0
		}
		if err := tx.Model(&limit).Updates(map[string]any{
			"previous_attempt_at": previousAttempt,
			"last_attempt_at":     max(now.Unix(), limit.LastAttemptAt),
		}).Error; err != nil {
			return err
		}

		if err := lockNormalizedEmail(tx, email); err != nil {
			return err
		}
		var users int64
		if err := registrationApplicationEmailOwners(tx, email, &users); err != nil {
			return err
		}
		if users == 0 {
			if err := createRegistrationCodeApplication(tx, applicationId, email, purpose, language, now.Unix()); err != nil {
				return err
			}
		}
		return tx.Create(&RegistrationCodeApplicationReceipt{
			Digest: applicationId, ExpiresAt: now.Add(registrationApplicationReceiptLifetime).Unix(),
		}).Error
	})
	return lookupCode, retryAfter, err
}

func createRegistrationCodeApplication(tx *gorm.DB, id, email, purpose, language string, now int64) error {
	activeKey := registrationApplicationDigest(email)
	var previous RegistrationCodeApplication
	err := tx.Select("id", "code_id").Take(&previous, "active_email_key = ?", activeKey).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	if err == nil {
		if previous.CodeId == 0 {
			return nil
		}
		// The linked code can be soft-deleted by the existing code manager.
		// The consumption fields still distinguish a used code after deletion.
		expiredCode := tx.Unscoped().Model(&RegistrationCode{}).Select("id").
			Where("id = ? AND used_time = 0 AND used_user_id = 0 AND status <> ? AND expired_time > 0 AND expired_time < ?",
				previous.CodeId, common.RedemptionCodeStatusUsed, now)
		result := tx.Model(&previous).
			Where("active_email_key = ? AND code_id IN (?)", activeKey, expiredCode).
			Update("active_email_key", nil)
		if result.Error != nil || result.RowsAffected == 0 {
			return result.Error
		}
	}
	return tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&RegistrationCodeApplication{
		Id: id, Email: email, ActiveEmailKey: &activeKey, Purpose: purpose,
		Language: language, Status: RegistrationApplicationPending, SubmittedAt: now,
	}).Error
}

func registrationApplicationEmailOwners(tx *gorm.DB, email string, owners *int64) error {
	// Some older account rows predate email normalization on write.
	return tx.Unscoped().Model(&User{}).Where("LOWER(TRIM(email)) = ?", email).Count(owners).Error
}

// LookupRegistrationCodeApplication exposes only the state of a private receipt.
// Suppressed emails and applications waiting for delivery all report pending.
func LookupRegistrationCodeApplication(ctx context.Context, lookupCode string, now time.Time) (string, error) {
	var result struct{ Status string }
	err := DB.WithContext(ctx).Table("registration_code_application_receipts AS receipt").
		Select("COALESCE(application.status, '') AS status").
		Joins("LEFT JOIN registration_code_applications AS application ON application.id = receipt.digest").
		Where("receipt.digest = ? AND receipt.expires_at > ?", registrationApplicationDigest(lookupCode), now.Unix()).
		Take(&result).Error
	if err != nil {
		return "", err
	}
	switch result.Status {
	case RegistrationApplicationSent:
		return "approved", nil
	case RegistrationApplicationRejected:
		return RegistrationApplicationRejected, nil
	default:
		return RegistrationApplicationPending, nil
	}
}

func ListRegistrationCodeApplications(ctx context.Context, keyword, status string, start, count int) ([]RegistrationCodeApplication, int64, error) {
	query := DB.WithContext(ctx).Model(&RegistrationCodeApplication{})
	keyword = strings.ToLower(strings.TrimSpace(keyword))
	if keyword != "" {
		escaped := strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(keyword)
		query = query.Where("LOWER(email) LIKE ? ESCAPE '!'", "%"+escaped+"%")
	}
	if slices.Contains([]string{RegistrationApplicationPending, RegistrationApplicationRejected, RegistrationApplicationSending, RegistrationApplicationSendFailed, RegistrationApplicationSent}, status) {
		query = query.Where("status = ?", status)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	applications := make([]RegistrationCodeApplication, 0)
	err := query.Order("CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC, submitted_at DESC, id DESC").
		Offset(start).Limit(count).Find(&applications).Error
	return applications, total, err
}

func DeleteRegistrationCodeApplication(ctx context.Context, id string) (RegistrationCodeApplication, error) {
	var application RegistrationCodeApplication
	err := DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Take(&application, "id = ?", id).Error; err != nil {
			return err
		}
		if application.Status == RegistrationApplicationSending {
			return ErrRegistrationApplicationState
		}
		result := tx.Where("id = ? AND status <> ?", id, RegistrationApplicationSending).
			Delete(&RegistrationCodeApplication{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return ErrRegistrationApplicationState
		}
		return tx.Where("digest = ?", id).Delete(&RegistrationCodeApplicationReceipt{}).Error
	})
	return application, err
}

func RejectRegistrationCodeApplication(ctx context.Context, id string, reviewer int, now time.Time) error {
	result := DB.WithContext(ctx).Model(&RegistrationCodeApplication{}).
		Where("id = ? AND status = ?", id, RegistrationApplicationPending).Updates(map[string]any{
		"status": RegistrationApplicationRejected, "active_email_key": nil,
		"reviewed_by": reviewer, "reviewed_at": now.Unix(),
	})
	if result.Error == nil && result.RowsAffected == 0 {
		return ErrRegistrationApplicationState
	}
	return result.Error
}

// BeginRegistrationCodeApplicationDelivery claims the send attempt before the
// external mail call. Approval and creating the code commit in one transaction.
func BeginRegistrationCodeApplicationDelivery(ctx context.Context, id string, reviewer int, resend bool, now time.Time) (RegistrationCodeApplication, RegistrationCode, error) {
	var application RegistrationCodeApplication
	var code RegistrationCode
	db := DB.WithContext(ctx)
	if err := db.Select("email").Take(&application, "id = ?", id).Error; err != nil {
		return application, code, err
	}
	err := db.Transaction(func(tx *gorm.DB) error {
		if err := lockNormalizedEmail(tx, application.Email); err != nil {
			return err
		}
		claim := tx.Model(&RegistrationCodeApplication{}).Where("id = ?", id)
		updates := map[string]any{
			"status": RegistrationApplicationSending, "delivery_started_at": now.Unix(),
		}
		if resend {
			claim = claim.Where("(status = ? OR (status = ? AND delivery_started_at <= ?))",
				RegistrationApplicationSendFailed, RegistrationApplicationSending, now.Add(-RegistrationApplicationDeliveryTimeout).Unix())
		} else {
			claim = claim.Where("status = ?", RegistrationApplicationPending)
			updates["reviewed_at"] = now.Unix()
			updates["reviewed_by"] = reviewer
		}
		result := claim.Updates(updates)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return ErrRegistrationApplicationState
		}
		if err := tx.Take(&application, "id = ?", id).Error; err != nil {
			return err
		}
		var users int64
		if err := registrationApplicationEmailOwners(tx, application.Email, &users); err != nil {
			return err
		}
		if users > 0 {
			return ErrEmailAlreadyTaken
		}
		if resend {
			if err := tx.Take(&code, "id = ?", application.CodeId).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return ErrRegistrationApplicationCodeUnavailable
				}
				return err
			}
			if code.Status != common.RedemptionCodeStatusEnabled || code.ExpiredTime < now.Unix() || code.UsedTime != 0 || code.UsedUserId != 0 {
				return ErrRegistrationApplicationCodeUnavailable
			}
			return nil
		}
		codeName := "注册码申请(" + application.Email + ")"
		if utf8.RuneCountInString(codeName) > common.MaxRedemptionNameLength {
			emailRunes := []rune(application.Email)
			maxEmailRunes := common.MaxRedemptionNameLength - utf8.RuneCountInString("注册码申请()") - 1
			codeName = "注册码申请(" + string(emailRunes[:maxEmailRunes]) + "…)"
		}
		code = RegistrationCode{
			UserId: reviewer, Name: codeName, Status: common.RedemptionCodeStatusEnabled,
			CreatedTime: now.Unix(), ExpiredTime: now.Add(RegistrationApplicationCodeLifetime).Unix(),
		}
		if err := CreateRegistrationCode(tx, &code); err != nil {
			return err
		}
		return tx.Model(&application).Update("code_id", code.Id).Error
	})
	return application, code, err
}

func FinishRegistrationCodeApplicationDelivery(ctx context.Context, id string, startedAt int64, sent bool, now time.Time) (string, error) {
	status := RegistrationApplicationSendFailed
	updates := map[string]any{}
	if sent {
		status = RegistrationApplicationSent
		updates["sent_at"] = now.Unix()
	}
	updates["status"] = status
	result := DB.WithContext(ctx).Model(&RegistrationCodeApplication{}).
		Where("id = ? AND status = ? AND delivery_started_at = ?", id, RegistrationApplicationSending, startedAt).
		Updates(updates)
	if result.Error == nil && result.RowsAffected == 0 {
		return "", ErrRegistrationApplicationState
	}
	return status, result.Error
}
