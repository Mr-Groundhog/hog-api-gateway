package i18n

const MsgTaskPluginUnknownMetaField = "task_plugin.unknown_meta_field"

// Message keys for i18n translations
// Use these constants instead of hardcoded strings

// Common error messages
const (
	MsgInvalidParams     = "common.invalid_params"
	MsgDatabaseError     = "common.database_error"
	MsgRetryLater        = "common.retry_later"
	MsgGenerateFailed    = "common.generate_failed"
	MsgNotFound          = "common.not_found"
	MsgUnauthorized      = "common.unauthorized"
	MsgForbidden         = "common.forbidden"
	MsgInvalidId         = "common.invalid_id"
	MsgIdEmpty           = "common.id_empty"
	MsgFeatureDisabled   = "common.feature_disabled"
	MsgOperationSuccess  = "common.operation_success"
	MsgOperationFailed   = "common.operation_failed"
	MsgUpdateSuccess     = "common.update_success"
	MsgUpdateFailed      = "common.update_failed"
	MsgCreateSuccess     = "common.create_success"
	MsgCreateFailed      = "common.create_failed"
	MsgDeleteSuccess     = "common.delete_success"
	MsgDeleteFailed      = "common.delete_failed"
	MsgAlreadyExists     = "common.already_exists"
	MsgNameCannotBeEmpty = "common.name_cannot_be_empty"
	MsgBatchTooMany      = "common.batch_too_many"
)

// Auth middleware messages
const (
	MsgAuthNotLoggedIn                        = "auth.not_logged_in"
	MsgAuthAccessTokenInvalid                 = "auth.access_token_invalid"
	MsgAuthUserInfoInvalid                    = "auth.user_info_invalid"
	MsgAuthUserIdNotProvided                  = "auth.user_id_not_provided"
	MsgAuthUserIdFormatError                  = "auth.user_id_format_error"
	MsgAuthUserIdMismatch                     = "auth.user_id_mismatch"
	MsgAuthUserBanned                         = "auth.user_banned"
	MsgAuthUserBannedBatchActivityCheck       = "auth.user_banned_batch_activity_check"
	MsgAuthUserBannedBatchInviteSubaccounts   = "auth.user_banned_batch_invite_subaccounts"
	MsgAuthUserBannedInactive15DaysNoAPICalls = "auth.user_banned_inactive_15_days_no_api_calls"
	MsgAuthUserBannedProhibitedWords          = "auth.user_banned_prohibited_words"
	MsgAuthUserBannedJailbreak                = "auth.user_banned_jailbreak"
	MsgAuthUserBannedBatchModelProbing        = "auth.user_banned_batch_model_probing"
	MsgAuthUserBannedCustom                   = "auth.user_banned_custom"
	MsgAuthInsufficientPrivilege              = "auth.insufficient_privilege"
	MsgAuthAccessTokenExpired                 = "auth.access_token_expired"
	MsgAuthLegacyTokenRetired                 = "auth.legacy_access_token_retired"
	MsgAuthAccessTokenScope                   = "auth.access_token_scope_denied"
	MsgAuthAccessTokenLimit                   = "auth.access_token_limit"
)

// Token related messages
const (
	MsgTokenNameTooLong          = "token.name_too_long"
	MsgTokenQuotaNegative        = "token.quota_negative"
	MsgTokenQuotaExceedMax       = "token.quota_exceed_max"
	MsgTokenGenerateFailed       = "token.generate_failed"
	MsgTokenGetInfoFailed        = "token.get_info_failed"
	MsgTokenExpiredCannotEnable  = "token.expired_cannot_enable"
	MsgTokenExhaustedCannotEable = "token.exhausted_cannot_enable"
	MsgTokenInvalid              = "token.invalid"
	MsgTokenNotProvided          = "token.not_provided"
	MsgTokenExpired              = "token.expired"
	MsgTokenExhausted            = "token.exhausted"
	MsgTokenStatusUnavailable    = "token.status_unavailable"
	MsgTokenDbError              = "token.db_error"
	MsgTokenAutoGroupsTooMany    = "token.auto_groups_too_many"
	MsgTokenAutoGroupsDuplicate  = "token.auto_groups_duplicate"
	MsgTokenAutoGroupsInvalid    = "token.auto_groups_invalid"
)

// Redemption related messages
const (
	MsgRedemptionNameLength        = "redemption.name_length"
	MsgRedemptionCountPositive     = "redemption.count_positive"
	MsgRedemptionCountMax          = "redemption.count_max"
	MsgRedemptionCreateFailed      = "redemption.create_failed"
	MsgRedemptionInvalid           = "redemption.invalid"
	MsgRedemptionUsed              = "redemption.used"
	MsgRedemptionExpired           = "redemption.expired"
	MsgRedemptionFailed            = "redemption.failed"
	MsgRedemptionNotProvided       = "redemption.not_provided"
	MsgRedemptionExpireTimeInvalid = "redemption.expire_time_invalid"
)

// Registration code related messages
const (
	MsgRegistrationCodeCreateFailed = "registration_code.create_failed"
	MsgRegistrationCodeRequired     = "registration_code.required"
	MsgRegistrationCodeInvalid      = "registration_code.invalid"
	MsgRegistrationCodeUsed         = "registration_code.used"
	MsgRegistrationCodeExpired      = "registration_code.expired"
	MsgRegistrationCodeFailed       = "registration_code.failed"
)

// User related messages
const (
	MsgUserPasswordLoginDisabled     = "user.password_login_disabled"
	MsgUserRegisterDisabled          = "user.register_disabled"
	MsgUserPasswordRegisterDisabled  = "user.password_register_disabled"
	MsgUserUsernameOrPasswordEmpty   = "user.username_or_password_empty"
	MsgUserUsernameOrPasswordError   = "user.username_or_password_error"
	MsgUserEmailOrPasswordEmpty      = "user.email_or_password_empty"
	MsgUserExists                    = "user.exists"
	MsgUserNotExists                 = "user.not_exists"
	MsgUserDisabled                  = "user.disabled"
	MsgUserSessionSaveFailed         = "user.session_save_failed"
	MsgUserRequire2FA                = "user.require_2fa"
	MsgUserEmailVerificationRequired = "user.email_verification_required"
	MsgUserVerificationCodeError     = "user.verification_code_error"
	MsgUserEmailAlreadyTaken         = "user.email_already_taken"
	MsgUserPasswordUnset             = "user.password_unset"
	MsgUserPasswordResetLinkInvalid  = "user.password_reset_link_invalid"
	MsgUserInputInvalid              = "user.input_invalid"
	MsgUserNoPermissionSameLevel     = "user.no_permission_same_level"
	MsgUserNoPermissionHigherLevel   = "user.no_permission_higher_level"
	MsgUserCannotCreateHigherLevel   = "user.cannot_create_higher_level"
	MsgUserCannotDeleteRootUser      = "user.cannot_delete_root_user"
	MsgUserCannotDisableRootUser     = "user.cannot_disable_root_user"
	MsgUserCannotDemoteRootUser      = "user.cannot_demote_root_user"
	MsgUserAlreadyAdmin              = "user.already_admin"
	MsgUserAlreadyCommon             = "user.already_common"
	MsgUserAdminCannotPromote        = "user.admin_cannot_promote"
	MsgUserOriginalPasswordError     = "user.original_password_error"
	MsgUserInviteQuotaInsufficient   = "user.invite_quota_insufficient"
	MsgUserTransferQuotaMinimum      = "user.transfer_quota_minimum"
	MsgUserTransferSuccess           = "user.transfer_success"
	MsgUserTransferFailed            = "user.transfer_failed"
	MsgUserTopUpProcessing           = "user.topup_processing"
	MsgUserRegisterFailed            = "user.register_failed"
	MsgUserDefaultTokenFailed        = "user.default_token_failed"
	MsgUserAffCodeEmpty              = "user.aff_code_empty"
	MsgUserEmailEmpty                = "user.email_empty"
	MsgUserGitHubIdEmpty             = "user.github_id_empty"
	MsgUserDiscordIdEmpty            = "user.discord_id_empty"
	MsgUserOidcIdEmpty               = "user.oidc_id_empty"
	MsgUserWeChatIdEmpty             = "user.wechat_id_empty"
	MsgUserTelegramIdEmpty           = "user.telegram_id_empty"
	MsgUserTelegramNotBound          = "user.telegram_not_bound"
	MsgUserLinuxDOIdEmpty            = "user.linux_do_id_empty"
	MsgUserQuotaChangeZero           = "user.quota_change_zero"
)

// Quota related messages
const (
	MsgQuotaNegative        = "quota.negative"
	MsgQuotaExceedMax       = "quota.exceed_max"
	MsgQuotaInsufficient    = "quota.insufficient"
	MsgQuotaWarningInvalid  = "quota.warning_invalid"
	MsgQuotaThresholdGtZero = "quota.threshold_gt_zero"
)

// Subscription related messages
const (
	MsgSubscriptionNotEnabled       = "subscription.not_enabled"
	MsgSubscriptionTitleEmpty       = "subscription.title_empty"
	MsgSubscriptionPriceNegative    = "subscription.price_negative"
	MsgSubscriptionPriceMax         = "subscription.price_max"
	MsgSubscriptionPurchaseLimitNeg = "subscription.purchase_limit_negative"
	MsgSubscriptionQuotaNegative    = "subscription.quota_negative"
	MsgSubscriptionGroupNotExists   = "subscription.group_not_exists"
	MsgSubscriptionResetCycleGtZero = "subscription.reset_cycle_gt_zero"
	MsgSubscriptionPurchaseMax      = "subscription.purchase_max"
	MsgSubscriptionInvalidId        = "subscription.invalid_id"
	MsgSubscriptionInvalidUserId    = "subscription.invalid_user_id"
)

// Payment related messages
const (
	MsgPaymentNotConfigured      = "payment.not_configured"
	MsgPaymentMethodNotExists    = "payment.method_not_exists"
	MsgPaymentCallbackError      = "payment.callback_error"
	MsgPaymentCreateFailed       = "payment.create_failed"
	MsgPaymentStartFailed        = "payment.start_failed"
	MsgPaymentAmountTooLow       = "payment.amount_too_low"
	MsgPaymentStripeNotConfig    = "payment.stripe_not_configured"
	MsgPaymentWebhookNotConfig   = "payment.webhook_not_configured"
	MsgPaymentPriceIdNotConfig   = "payment.price_id_not_configured"
	MsgPaymentCreemNotConfig     = "payment.creem_not_configured"
	MsgPaymentComplianceRequired = "payment.compliance_required"
)

// Topup related messages
const (
	MsgTopupNotProvided    = "topup.not_provided"
	MsgTopupOrderNotExists = "topup.order_not_exists"
	MsgTopupOrderStatus    = "topup.order_status"
	MsgTopupFailed         = "topup.failed"
	MsgTopupInvalidQuota   = "topup.invalid_quota"
)

// Channel related messages
const (
	MsgChannelNotExists          = "channel.not_exists"
	MsgChannelIdFormatError      = "channel.id_format_error"
	MsgChannelNoAvailableKey     = "channel.no_available_key"
	MsgChannelGetListFailed      = "channel.get_list_failed"
	MsgChannelGetTagsFailed      = "channel.get_tags_failed"
	MsgChannelGetKeyFailed       = "channel.get_key_failed"
	MsgChannelGetOllamaFailed    = "channel.get_ollama_failed"
	MsgChannelQueryFailed        = "channel.query_failed"
	MsgChannelNoValidUpstream    = "channel.no_valid_upstream"
	MsgChannelUpstreamSaturated  = "channel.upstream_saturated"
	MsgChannelGetAvailableFailed = "channel.get_available_failed"
)

// Model related messages
const (
	MsgModelNameEmpty     = "model.name_empty"
	MsgModelNameExists    = "model.name_exists"
	MsgModelIdMissing     = "model.id_missing"
	MsgModelGetListFailed = "model.get_list_failed"
	MsgModelGetFailed     = "model.get_failed"
	MsgModelResetSuccess  = "model.reset_success"
)

// Vendor related messages
const (
	MsgVendorNameEmpty  = "vendor.name_empty"
	MsgVendorNameExists = "vendor.name_exists"
	MsgVendorIdMissing  = "vendor.id_missing"
)

// Group related messages
const (
	MsgGroupNameTypeEmpty = "group.name_type_empty"
	MsgGroupNameExists    = "group.name_exists"
	MsgGroupIdMissing     = "group.id_missing"
)

// Checkin related messages
const (
	MsgCheckinDisabled     = "checkin.disabled"
	MsgCheckinAlreadyToday = "checkin.already_today"
	MsgCheckinFailed       = "checkin.failed"
	MsgCheckinQuotaFailed  = "checkin.quota_failed"
)

// Passkey related messages
const (
	MsgPasskeyCreateFailed            = "passkey.create_failed"
	MsgPasskeyLoginAbnormal           = "passkey.login_abnormal"
	MsgPasskeyUpdateFailed            = "passkey.update_failed"
	MsgPasskeyInvalidUserId           = "passkey.invalid_user_id"
	MsgPasskeyVerifyFailed            = "passkey.verify_failed"
	MsgPasskeyRPIDInvalid             = "passkey.rp_id_invalid"
	MsgPasskeyRPIDUnavailable         = "passkey.rp_id_unavailable"
	MsgPasskeyRPIDRemovalConfirmation = "passkey.rp_id_removal_confirmation"
)

// 2FA related messages
const (
	MsgTwoFANotEnabled    = "twofa.not_enabled"
	MsgTwoFAUserIdEmpty   = "twofa.user_id_empty"
	MsgTwoFAAlreadyExists = "twofa.already_exists"
	MsgTwoFARecordIdEmpty = "twofa.record_id_empty"
	MsgTwoFACodeInvalid   = "twofa.code_invalid"
)

// Rate limit related messages
const (
	MsgRateLimitReached      = "rate_limit.reached"
	MsgRateLimitTotalReached = "rate_limit.total_reached"
)

// Setting related messages
const (
	MsgSettingInvalidType      = "setting.invalid_type"
	MsgSettingWebhookEmpty     = "setting.webhook_empty"
	MsgSettingWebhookInvalid   = "setting.webhook_invalid"
	MsgSettingEmailInvalid     = "setting.email_invalid"
	MsgSettingBarkUrlEmpty     = "setting.bark_url_empty"
	MsgSettingBarkUrlInvalid   = "setting.bark_url_invalid"
	MsgSettingGotifyUrlEmpty   = "setting.gotify_url_empty"
	MsgSettingGotifyTokenEmpty = "setting.gotify_token_empty"
	MsgSettingGotifyUrlInvalid = "setting.gotify_url_invalid"
	MsgSettingUrlMustHttp      = "setting.url_must_http"
	MsgSettingSaved            = "setting.saved"
)

// Deployment related messages (io.net)
const (
	MsgDeploymentNotEnabled     = "deployment.not_enabled"
	MsgDeploymentIdRequired     = "deployment.id_required"
	MsgDeploymentContainerIdReq = "deployment.container_id_required"
	MsgDeploymentNameEmpty      = "deployment.name_empty"
	MsgDeploymentNameTaken      = "deployment.name_taken"
	MsgDeploymentHardwareIdReq  = "deployment.hardware_id_required"
	MsgDeploymentHardwareInvId  = "deployment.hardware_invalid_id"
	MsgDeploymentApiKeyRequired = "deployment.api_key_required"
	MsgDeploymentInvalidPayload = "deployment.invalid_payload"
	MsgDeploymentNotFound       = "deployment.not_found"
)

// Performance related messages
const (
	MsgPerfDiskCacheCleared = "performance.disk_cache_cleared"
	MsgPerfStatsReset       = "performance.stats_reset"
	MsgPerfGcExecuted       = "performance.gc_executed"
)

// Ability related messages
const (
	MsgAbilityDbCorrupted   = "ability.db_corrupted"
	MsgAbilityRepairRunning = "ability.repair_running"
)

// OAuth related messages
const (
	MsgOAuthInvalidCode     = "oauth.invalid_code"
	MsgOAuthGetUserErr      = "oauth.get_user_error"
	MsgOAuthAccountUsed     = "oauth.account_used"
	MsgOAuthUnknownProvider = "oauth.unknown_provider"
	MsgOAuthStateInvalid    = "oauth.state_invalid"
	MsgOAuthNotEnabled      = "oauth.not_enabled"
	MsgOAuthUserDeleted     = "oauth.user_deleted"
	MsgOAuthUserBanned      = "oauth.user_banned"
	MsgOAuthBindSuccess     = "oauth.bind_success"
	MsgOAuthAlreadyBound    = "oauth.already_bound"
	MsgOAuthNotAutoLinked   = "oauth.not_auto_linked"
	MsgOAuthConnectFailed   = "oauth.connect_failed"
	MsgOAuthTokenFailed     = "oauth.token_failed"
	MsgOAuthUserInfoEmpty   = "oauth.user_info_empty"
	MsgOAuthTrustLevelLow   = "oauth.trust_level_low"
)

// Model layer error messages (for translation in controller)
const (
	MsgRedeemFailed            = "redeem.failed"
	MsgRedeemDailyLimitReached = "redeem.daily_limit_reached"
	MsgCreateDefaultTokenErr   = "user.create_default_token_error"
	MsgUuidDuplicate           = "common.uuid_duplicate"
	MsgInvalidInput            = "common.invalid_input"
)

// Distributor related messages
const (
	MsgDistributorInvalidRequest               = "distributor.invalid_request"
	MsgDistributorInvalidChannelId             = "distributor.invalid_channel_id"
	MsgDistributorChannelDisabled              = "distributor.channel_disabled"
	MsgDistributorAffinityChannelDisabled      = "distributor.affinity_channel_disabled"
	MsgDistributorTokenNoModelAccess           = "distributor.token_no_model_access"
	MsgDistributorTokenModelForbidden          = "distributor.token_model_forbidden"
	MsgDistributorModelDisabled                = "distributor.model_disabled"
	MsgDistributorModelNameRequired            = "distributor.model_name_required"
	MsgDistributorInvalidPlayground            = "distributor.invalid_playground_request"
	MsgDistributorGroupAccessDenied            = "distributor.group_access_denied"
	MsgDistributorGetChannelFailed             = "distributor.get_channel_failed"
	MsgDistributorModelNotFound                = "distributor.model_not_found"
	MsgDistributorNoAvailableChannel           = "distributor.no_available_channel"
	MsgDistributorNoAvailableChannelTaskPlugin = "distributor.no_available_channel_task_plugin"
	MsgDistributorInvalidParseModel            = "distributor.invalid_request_parse_model"
	MsgRelayTaskPriceNotConfigured             = "relay.task_price_not_configured"
	MsgRelayRequestRejected                    = "relay.request_rejected"
	MsgRelayRequestPluginFailed                = "relay.request_plugin_failed"
	MsgRelayResponseRejected                   = "relay.response_rejected"
)

// Probe guard related messages
const (
	MsgProbeGuardWarning = "probe_guard.warning"
	MsgProbeGuardBanned  = "probe_guard.banned"
)

// Relay task pricing messages
const (
	MsgRelayTaskUsagePriceUnsupported    = "relay.task_usage_price_unsupported"
	MsgRelaySharedTaskPriceNeedsOverride = "relay.shared_task_price_needs_override"
)

// Email binding and security notice messages
const (
	MsgEmailBindingSubject     = "email.binding.subject"
	MsgEmailBindingNewIntro    = "email.binding.new_intro"
	MsgEmailBindingOldIntro    = "email.binding.old_intro"
	MsgEmailBindingCode        = "email.binding.code"
	MsgEmailBindingNewValidity = "email.binding.new_validity"
	MsgEmailBindingOldValidity = "email.binding.old_validity"

	MsgEmailSecurityNoticeSubject = "email.security_notice.subject"
	MsgEmailSecurityNoticeChanged = "email.security_notice.changed"
	MsgEmailSecurityNoticeAdvice  = "email.security_notice.advice"

	MsgSecurityEventPasswordUpdated      = "email.security_event.password_updated"
	MsgSecurityEventEmailChangeRequested = "email.security_event.email_change_requested"
	MsgSecurityEventEmailChanged         = "email.security_event.email_changed"
	MsgSecurityEventEmailConfirmed       = "email.security_event.email_confirmed"
	MsgSecurityEventLoginLinked          = "email.security_event.login_linked"
	MsgSecurityEventLoginUnlinked        = "email.security_event.login_unlinked"
	MsgSecurityEventWeChatLinked         = "email.security_event.wechat_linked"
)

// Sensitive word related messages
const (
	MsgSensitiveWordAutoBanned = "sensitive_word.auto_banned"
)

// Custom OAuth provider related messages
const (
	MsgCustomOAuthNotFound           = "custom_oauth.not_found"
	MsgCustomOAuthSlugEmpty          = "custom_oauth.slug_empty"
	MsgCustomOAuthSlugExists         = "custom_oauth.slug_exists"
	MsgCustomOAuthNameEmpty          = "custom_oauth.name_empty"
	MsgCustomOAuthHasBindings        = "custom_oauth.has_bindings"
	MsgCustomOAuthBindingNotFound    = "custom_oauth.binding_not_found"
	MsgCustomOAuthProviderIdInvalid  = "custom_oauth.provider_id_field_invalid"
	MsgChannelNotifyScheduledSubject = "channel.notify_scheduled_subject"
)

// Ticket related messages
const (
	MsgTicketDisabled      = "ticket.disabled"
	MsgTicketNotFound      = "ticket.not_found"
	MsgTicketTypeInvalid   = "ticket.type_invalid"
	MsgTicketTitleLength   = "ticket.title_length"
	MsgTicketContentLength = "ticket.content_length"
	MsgTicketClosed        = "ticket.closed"
	MsgTicketOpenLimit     = "ticket.open_limit"
	MsgTicketDailyLimit    = "ticket.daily_limit"
	MsgTicketMessageLimit  = "ticket.message_limit"
	MsgTicketStatusInvalid = "ticket.status_invalid"
)

// Cooperation application related messages
const (
	MsgCooperationDisabled           = "cooperation.disabled"
	MsgCooperationNotFound           = "cooperation.not_found"
	MsgCooperationPendingLimit       = "cooperation.pending_limit"
	MsgCooperationDailyLimit         = "cooperation.daily_limit"
	MsgCooperationNotPending         = "cooperation.not_pending"
	MsgCooperationStatusInvalid      = "cooperation.status_invalid"
	MsgCooperationSiteNameLength     = "cooperation.site_name_length"
	MsgCooperationSiteUrlInvalid     = "cooperation.site_url_invalid"
	MsgCooperationSiteTypeInvalid    = "cooperation.site_type_invalid"
	MsgCooperationDescriptionLength  = "cooperation.description_length"
	MsgCooperationAudienceLength     = "cooperation.audience_length"
	MsgCooperationMethodInvalid      = "cooperation.method_invalid"
	MsgCooperationContactLength      = "cooperation.contact_length"
	MsgCooperationNotesLength        = "cooperation.notes_length"
	MsgCooperationReviewNoteLength   = "cooperation.review_note_length"
	MsgCooperationRejectNoteRequired = "cooperation.reject_note_required"

	MsgCooperationSiteNotFound          = "cooperation.site_not_found"
	MsgCooperationSiteImageInvalid      = "cooperation.site_image_invalid"
	MsgCooperationSiteDescriptionLength = "cooperation.site_description_length"

	MsgCooperationSiteBannerInvalid = "cooperation.site_banner_invalid"
	MsgCooperationMethodDisabled    = "cooperation.method_disabled"
)

// Message keys added by upstream for emails, notifications and relay errors
const (
	MsgAuthClientIPUnresolved               = "auth.client_ip_unresolved"
	MsgAuthTokenIPNotAllowed                = "auth.token_ip_not_allowed"
	MsgAuthTokenGroupForbidden              = "auth.token_group_forbidden"
	MsgAuthTokenGroupDeprecated             = "auth.token_group_deprecated"
	MsgAuthChannelSelectForbidden           = "auth.channel_select_forbidden"
	MsgQuotaUserInsufficient                = "quota.user_insufficient"
	MsgQuotaPreConsumeInsufficient          = "quota.pre_consume_insufficient"
	MsgQuotaSubscriptionInsufficient        = "quota.subscription_insufficient"
	MsgRelayModelPriceNotConfigured         = "relay.model_price_not_configured"
	MsgRelayModelPriceNotConfiguredAdmin    = "relay.model_price_not_configured_admin"
	MsgRelayTaskChannelDisabled             = "relay.task_channel_disabled"
	MsgRelayGroupSaturated                  = "relay.group_saturated"
	MsgRelayGroupUpstreamSaturated          = "relay.group_upstream_saturated"
	MsgRelayRetryGetChannelFailed           = "relay.retry_get_channel_failed"
	MsgRelayRetryNoAvailableChannel         = "relay.retry_no_available_channel"
	MsgRelayAccessTokenUnsupported          = "relay.access_token_unsupported"
	MsgUserDefaultTokenName                 = "user.default_token_name"
	MsgEmailVerificationSubject             = "email.verification.subject"
	MsgEmailVerificationGreeting            = "email.verification.greeting"
	MsgEmailVerificationCode                = "email.verification.code"
	MsgEmailVerificationValidity            = "email.verification.validity"
	MsgEmailRegistrationCodeSubject         = "email.registration_code.subject"
	MsgEmailRegistrationCodeApproved        = "email.registration_code.approved"
	MsgEmailRegistrationCodeLabel           = "email.registration_code.label"
	MsgEmailRegistrationCodeValue           = "email.registration_code.value"
	MsgEmailRegistrationCodeExpiry          = "email.registration_code.expiry"
	MsgEmailRegistrationCodeSignUp          = "email.registration_code.sign_up"
	MsgEmailPasswordResetSubject            = "email.password_reset.subject"
	MsgEmailPasswordResetGreeting           = "email.password_reset.greeting"
	MsgEmailPasswordResetLink               = "email.password_reset.link"
	MsgEmailPasswordResetLinkFallback       = "email.password_reset.link_fallback"
	MsgEmailPasswordResetValidity           = "email.password_reset.validity"
	MsgNotifyQuotaLowTitle                  = "notify.quota_low_title"
	MsgNotifySubscriptionQuotaLowTitle      = "notify.subscription_quota_low_title"
	MsgNotifyQuotaLowBark                   = "notify.quota_low_bark"
	MsgNotifyQuotaLowGotify                 = "notify.quota_low_gotify"
	MsgNotifyQuotaLowEmail                  = "notify.quota_low_email"
	MsgChannelNotifyDisabledSubject         = "channel.notify_disabled_subject"
	MsgChannelNotifyDisabledContent         = "channel.notify_disabled_content"
	MsgChannelNotifyEnabledSubject          = "channel.notify_enabled_subject"
	MsgChannelNotifyEnabledContent          = "channel.notify_enabled_content"
	MsgChannelTestCompletedSubject          = "channel.test_completed_subject"
	MsgChannelTestCompletedContent          = "channel.test_completed_content"
	MsgChannelResponseTimeExceeded          = "channel.response_time_exceeded"
	MsgChannelUpstreamUpdateNotifySubject   = "channel.upstream_update_notify_subject"
	MsgChannelUpstreamUpdateSummary         = "channel.upstream_update_summary"
	MsgChannelUpstreamUpdateChangedChannels = "channel.upstream_update_changed_channels"
	MsgChannelUpstreamUpdateMoreChannels    = "channel.upstream_update_more_channels"
	MsgChannelUpstreamUpdateAddedModels     = "channel.upstream_update_added_models"
	MsgChannelUpstreamUpdateRemovedModels   = "channel.upstream_update_removed_models"
	MsgChannelUpstreamUpdateFailedChannels  = "channel.upstream_update_failed_channels"
	MsgChannelUpstreamUpdateMoreOmitted     = "channel.upstream_update_more_omitted"
	MsgAIReviewFlaggedSubject               = "ai_review.flagged_subject"
	MsgAIReviewFlaggedContent               = "ai_review.flagged_content"
	MsgAIReviewBannedSubject                = "ai_review.banned_subject"
	MsgAIReviewBannedContent                = "ai_review.banned_content"
	MsgAIReviewWarnSubject                  = "ai_review.warn_subject"
	MsgAIReviewWarnContent                  = "ai_review.warn_content"
)
