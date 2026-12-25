package model

import (
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func openRegistrationApplicationDatabase(t *testing.T) *gorm.DB {
	t.Helper()
	// An optional DSN or SQLite path must point to a database isolated for this test.
	var db *gorm.DB
	var err error
	dialect := common.DatabaseTypeSQLite
	if os.Getenv("TEST_REGISTRATION_APPLICATION_DSN") != "" {
		db, dialect, err = chooseDB("TEST_REGISTRATION_APPLICATION_DSN", false)
	} else {
		path := os.Getenv("TEST_REGISTRATION_APPLICATION_SQLITE_PATH")
		if path == "" {
			path = filepath.Join(t.TempDir(), "registration-application.db")
		}
		db, err = openDatabase(sqliteDialector{sqlite.Dialector{DSN: path}}, true)
	}
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	versionQuery := "SELECT VERSION()"
	if dialect == common.DatabaseTypeSQLite {
		sqlDB.SetMaxOpenConns(1)
		versionQuery = "SELECT sqlite_version()"
	}
	previousDB, previousLogDB := DB, LOG_DB
	previousType, previousLogType := common.MainDatabaseType(), common.LogDatabaseType()
	DB, LOG_DB = db, db
	common.SetDatabaseTypes(dialect, dialect)
	initCol()
	t.Cleanup(func() {
		DB, LOG_DB = previousDB, previousLogDB
		common.SetDatabaseTypes(previousType, previousLogType)
		initCol()
		assert.NoError(t, sqlDB.Close())
	})
	var version string
	require.NoError(t, db.Raw(versionQuery).Scan(&version).Error)
	t.Logf("database: %s %s", dialect, version)

	legacy := RegistrationCode{Key: "legacyA2", Name: "Existing code", Status: common.RedemptionCodeStatusEnabled}
	upgrade := os.Getenv("TEST_REGISTRATION_APPLICATION_UPGRADE") == "1"
	if upgrade {
		require.True(t, db.Migrator().HasTable(&RegistrationCode{}), "a released version must have initialized the baseline")
		require.False(t, db.Migrator().HasTable(&RegistrationCodeApplication{}))
		require.NoError(t, db.Create(&legacy).Error)
	}
	for range 2 {
		require.NoError(t, migrateDB())
	}
	if upgrade {
		var preserved RegistrationCode
		require.NoError(t, db.First(&preserved, legacy.Id).Error)
		assert.Equal(t, legacy.Key, preserved.Key)
		assert.Equal(t, legacy.Name, preserved.Name)
		assert.True(t, db.Migrator().HasIndex(&RegistrationCode{}, "idx_registration_codes_key"))
	}
	return db
}

func TestRegistrationCodeApplicationWorkflow(t *testing.T) {
	db := openRegistrationApplicationDatabase(t)
	ctx := t.Context()
	now := time.Unix(1_800_000_000, 0)
	for _, tc := range []struct {
		email, ip string
		status    int
		deleted   bool
	}{
		{"active@example.com", "192.0.2.10", common.UserStatusEnabled, false},
		{"disabled@example.com", "192.0.2.11", common.UserStatusDisabled, false},
		{"deleted@example.com", "192.0.2.12", common.UserStatusEnabled, true},
	} {
		name, _, _ := strings.Cut(tc.email, "@")
		user := User{Username: name, AffCode: "reg-" + name + "-" + tc.ip, Email: " " + strings.ToUpper(tc.email) + " ", Status: tc.status}
		require.NoError(t, db.Create(&user).Error)
		if tc.deleted {
			require.NoError(t, db.Delete(&user).Error)
		}
		lookup, retryAfter, err := SubmitRegistrationCodeApplication(ctx, tc.email, "looking for access", "en", tc.ip, now)
		require.NoError(t, err)
		assert.Zero(t, retryAfter)
		status, err := LookupRegistrationCodeApplication(ctx, lookup, now)
		require.NoError(t, err)
		assert.Equal(t, RegistrationApplicationPending, status)
	}
	items, total, err := ListRegistrationCodeApplications(ctx, "", "", 0, 10)
	require.NoError(t, err)
	assert.Empty(t, items)
	assert.Zero(t, total, "occupied emails must stay out of the review queue")

	first, _, err := SubmitRegistrationCodeApplication(ctx, "first@example.com", "AI research", "en", "192.0.2.10", now)
	require.NoError(t, err)
	duplicate, retryAfter, err := SubmitRegistrationCodeApplication(ctx, " FIRST@EXAMPLE.COM ", "duplicate text", "zh-CN", "192.0.2.11", now.Add(time.Hour))
	require.NoError(t, err)
	assert.Zero(t, retryAfter)
	_, retryAfter, err = SubmitRegistrationCodeApplication(ctx, "second@example.com", "personal use", "en", "192.0.2.11", now.Add(2*time.Hour))
	require.NoError(t, err)
	assert.EqualValues(t, (22 * time.Hour).Seconds(), retryAfter)
	items, total, err = ListRegistrationCodeApplications(ctx, "", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	require.Len(t, items, 1)
	assert.EqualValues(t, 1, total)
	assert.Equal(t, "AI research", items[0].Purpose)
	items, total, err = ListRegistrationCodeApplications(ctx, "rst@ex", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	require.Len(t, items, 1)
	assert.EqualValues(t, 1, total)
	assert.Equal(t, "first@example.com", items[0].Email)

	require.NoError(t, RejectRegistrationCodeApplication(ctx, items[0].Id, 3, now))
	state, err := LookupRegistrationCodeApplication(ctx, first, now)
	require.NoError(t, err)
	assert.Equal(t, RegistrationApplicationRejected, state)
	state, err = LookupRegistrationCodeApplication(ctx, duplicate, now)
	require.NoError(t, err)
	assert.Equal(t, RegistrationApplicationPending, state)
	_, _, err = BeginRegistrationCodeApplicationDelivery(ctx, items[0].Id, 3, false, now)
	assert.ErrorIs(t, err, ErrRegistrationApplicationState)

	third, retryAfter, err := SubmitRegistrationCodeApplication(ctx, "first@example.com", "reapplying", "zh-CN", "192.0.2.11", now.Add(25*time.Hour))
	require.NoError(t, err)
	assert.Zero(t, retryAfter)
	items, _, err = ListRegistrationCodeApplications(ctx, "", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	require.Len(t, items, 1)
	application := items[0]

	type claim struct {
		application RegistrationCodeApplication
		code        RegistrationCode
		err         error
	}
	results := make(chan claim, 2)
	var reviewers sync.WaitGroup
	approvedAt := now.Add(25 * time.Hour)
	for _, reviewer := range []int{7, 8} {
		reviewers.Go(func() {
			app, code, err := BeginRegistrationCodeApplicationDelivery(ctx, application.Id, reviewer, false, approvedAt)
			results <- claim{app, code, err}
		})
	}
	reviewers.Wait()
	close(results)
	var issued claim
	approvals := 0
	for result := range results {
		if result.err != nil {
			require.ErrorIs(t, result.err, ErrRegistrationApplicationState)
			continue
		}
		approvals++
		issued = result
	}
	require.Equal(t, 1, approvals)
	assert.Equal(t, application.Email, issued.application.Email)
	assert.Equal(t, "注册码申请(first@example.com)", issued.code.Name)
	assert.Equal(t, approvedAt.Add(48*time.Hour).Unix(), issued.code.ExpiredTime)
	assert.Equal(t, RegistrationApplicationSending, issued.application.Status)
	assert.Contains(t, []int{7, 8}, issued.application.ReviewedBy)
	var codeCount int64
	require.NoError(t, db.Model(&RegistrationCode{}).Where("name = ?", issued.code.Name).Count(&codeCount).Error)
	assert.EqualValues(t, 1, codeCount)

	status, err := FinishRegistrationCodeApplicationDelivery(ctx, application.Id, issued.application.DeliveryStartedAt, false, approvedAt)
	require.NoError(t, err)
	assert.Equal(t, RegistrationApplicationSendFailed, status)
	retryAt := approvedAt.Add(time.Minute)
	retried, retryCode, err := BeginRegistrationCodeApplicationDelivery(ctx, application.Id, 7, true, retryAt)
	require.NoError(t, err)
	assert.Equal(t, issued.code.Id, retryCode.Id)
	assert.Equal(t, issued.code.Key, retryCode.Key)
	assert.Equal(t, issued.code.ExpiredTime, retryCode.ExpiredTime)
	status, err = FinishRegistrationCodeApplicationDelivery(ctx, application.Id, retried.DeliveryStartedAt, true, retryAt)
	require.NoError(t, err)
	assert.Equal(t, RegistrationApplicationSent, status)
	state, err = LookupRegistrationCodeApplication(ctx, third, retryAt)
	require.NoError(t, err)
	assert.Equal(t, "approved", state)

	_, _, err = SubmitRegistrationCodeApplication(ctx, application.Email, "when still valid", "en", "192.0.2.20", approvedAt.Add(25*time.Hour))
	require.NoError(t, err)
	items, _, err = ListRegistrationCodeApplications(ctx, "", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	assert.Empty(t, items)
	expiredAt := approvedAt.Add(48*time.Hour + time.Second)
	_, _, err = SubmitRegistrationCodeApplication(ctx, application.Email, "after expiration", "en", "192.0.2.20", expiredAt)
	require.NoError(t, err)
	items, _, err = ListRegistrationCodeApplications(ctx, "", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	require.Len(t, items, 1)
	assert.Equal(t, "after expiration", items[0].Purpose)

	account := User{Username: "new-account", AffCode: "reg-new-account", Email: application.Email}
	require.NoError(t, db.Create(&account).Error)
	_, _, err = BeginRegistrationCodeApplicationDelivery(ctx, items[0].Id, 1, false, approvedAt.Add(49*time.Hour))
	assert.ErrorIs(t, err, ErrEmailAlreadyTaken)
	items, _, err = ListRegistrationCodeApplications(ctx, "", RegistrationApplicationPending, 0, 10)
	require.NoError(t, err)
	assert.Len(t, items, 1)
	_, err = LookupRegistrationCodeApplication(ctx, third, now.Add(32*24*time.Hour))
	assert.ErrorIs(t, err, gorm.ErrRecordNotFound)
}

func TestListRegistrationCodeApplicationsOrdersPendingFirst(t *testing.T) {
	db := openRegistrationApplicationDatabase(t)
	now := time.Unix(1_800_000_000, 0)
	applications := []RegistrationCodeApplication{
		{Id: strings.Repeat("1", 64), Email: "sent@example.com", Purpose: "sent", Status: RegistrationApplicationSent, SubmittedAt: now.Add(4 * time.Minute).Unix()},
		{Id: strings.Repeat("2", 64), Email: "pending-new@example.com", Purpose: "pending-new", Status: RegistrationApplicationPending, SubmittedAt: now.Add(3 * time.Minute).Unix()},
		{Id: strings.Repeat("3", 64), Email: "rejected@example.com", Purpose: "rejected", Status: RegistrationApplicationRejected, SubmittedAt: now.Add(2 * time.Minute).Unix()},
		{Id: strings.Repeat("4", 64), Email: "pending-old@example.com", Purpose: "pending-old", Status: RegistrationApplicationPending, SubmittedAt: now.Add(time.Minute).Unix()},
	}
	for i := range applications {
		require.NoError(t, db.Create(&applications[i]).Error)
	}

	items, total, err := ListRegistrationCodeApplications(t.Context(), "", "", 0, 10)
	require.NoError(t, err)
	assert.EqualValues(t, len(applications), total)
	require.Len(t, items, len(applications))
	assert.Equal(t, []string{
		"pending-new@example.com",
		"pending-old@example.com",
		"sent@example.com",
		"rejected@example.com",
	}, []string{items[0].Email, items[1].Email, items[2].Email, items[3].Email})
}

func TestDeleteRegistrationCodeApplicationRemovesLookupAndProtectsDelivery(t *testing.T) {
	db := openRegistrationApplicationDatabase(t)
	now := time.Unix(1_800_000_000, 0)
	application := RegistrationCodeApplication{
		Id: strings.Repeat("a", 64), Email: "delete@example.com", Purpose: "delete me",
		Language: "en", Status: RegistrationApplicationPending, SubmittedAt: now.Unix(),
	}
	receipt := RegistrationCodeApplicationReceipt{
		Digest: application.Id, ExpiresAt: now.Add(registrationApplicationReceiptLifetime).Unix(),
	}
	require.NoError(t, db.Create(&application).Error)
	require.NoError(t, db.Create(&receipt).Error)

	deleted, err := DeleteRegistrationCodeApplication(t.Context(), application.Id)
	require.NoError(t, err)
	assert.Equal(t, application.Id, deleted.Id)
	assert.ErrorIs(t, db.First(&RegistrationCodeApplication{}, "id = ?", application.Id).Error, gorm.ErrRecordNotFound)
	assert.ErrorIs(t, db.First(&RegistrationCodeApplicationReceipt{}, "digest = ?", receipt.Digest).Error, gorm.ErrRecordNotFound)

	sending := RegistrationCodeApplication{
		Id: strings.Repeat("b", 64), Email: "sending@example.com", Purpose: "currently sending",
		Language: "en", Status: RegistrationApplicationSending, SubmittedAt: now.Unix(),
	}
	require.NoError(t, db.Create(&sending).Error)
	_, err = DeleteRegistrationCodeApplication(t.Context(), sending.Id)
	assert.ErrorIs(t, err, ErrRegistrationApplicationState)
	require.NoError(t, db.First(&RegistrationCodeApplication{}, "id = ?", sending.Id).Error)
}
