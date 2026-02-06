// ============================================================================
// Guardian Bot - Guild Model (FINAL)
// Business Logic Layer for Guild (Server) Operations
// ============================================================================

import db from '../db.js';
import config from '../../config/config.js';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Safe JSON Parse مع fallback
 */
function safeJSONParse(data, fallback = {}) {
  if (typeof data === 'object' && data !== null) {
    return data;
  }
  
  if (typeof data !== 'string') {
    return fallback;
  }
  
  try {
    return JSON.parse(data);
  } catch (error) {
    console.error('JSON Parse Error:', error);
    return fallback;
  }
}

// ============================================================================
// GUILD MODEL
// ============================================================================

class Guild {
  constructor(data) {
    if (!data || !data.guild_id) {
      throw new Error('Guild data is invalid or missing guild_id');
    }
    
    this.guildId = data.guild_id;
    this.guildName = data.guild_name;
    this.language = data.language || 'ar';
    this.timezone = data.timezone || 'UTC';
    
    this.trustSystemEnabled = Boolean(data.trust_system_enabled);
    this.antiSpamEnabled = Boolean(data.anti_spam_enabled);
    this.antiRaidEnabled = Boolean(data.anti_raid_enabled);
    this.antiPhishingEnabled = Boolean(data.anti_phishing_enabled);
    this.vpnDetectionEnabled = Boolean(data.vpn_detection_enabled);
    
    this.securityConfig = safeJSONParse(data.security_config, {});
    this.ticketConfig = safeJSONParse(data.ticket_config, {});
    this.featureConfig = safeJSONParse(data.feature_config, {});
    
    this.premium = Boolean(data.premium);
    this.ownerId = data.owner_id;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  // ==========================================================================
  // STATIC FACTORY METHODS
  // ==========================================================================

  static getOrCreate(guildId, guildName, ownerId = null) {
    let guildData = db.getGuild(guildId);
    
    if (!guildData) {
      db.upsertGuild(guildId, guildName, ownerId);
      guildData = db.getGuild(guildId);
    }
    
    return new Guild(guildData);
  }

  static get(guildId) {
    const guildData = db.getGuild(guildId);
    return guildData ? new Guild(guildData) : null;
  }

  // ==========================================================================
  // CONFIGURATION MANAGEMENT
  // ==========================================================================

  updateSecurityConfig(newConfig) {
    this.securityConfig = { ...this.securityConfig, ...newConfig };
    db.updateGuildConfig(this.guildId, 'security_config', this.securityConfig);
    return this;
  }

  updateTicketConfig(newConfig) {
    this.ticketConfig = { ...this.ticketConfig, ...newConfig };
    db.updateGuildConfig(this.guildId, 'ticket_config', this.ticketConfig);
    return this;
  }

  updateFeatureConfig(newConfig) {
    this.featureConfig = { ...this.featureConfig, ...newConfig };
    db.updateGuildConfig(this.guildId, 'feature_config', this.featureConfig);
    return this;
  }

  getSecuritySetting(key, defaultValue = null) {
    return this.securityConfig[key] ?? defaultValue;
  }

  getTicketSetting(key, defaultValue = null) {
    return this.ticketConfig[key] ?? defaultValue;
  }

  getFeatureSetting(key, defaultValue = null) {
    return this.featureConfig[key] ?? defaultValue;
  }

  // ==========================================================================
  // LANGUAGE & LOCALIZATION
  // ==========================================================================

  setLanguage(language) {
    const validLanguages = ['ar', 'en'];
    if (!validLanguages.includes(language)) throw new Error(`لغة غير مدعومة: ${language}`);
    db.setGuildLanguage(this.guildId, language);
    this.language = language;
    return this;
  }

  getLanguage() {
    return this.language;
  }

  // ==========================================================================
  // FEATURE TOGGLES
  // ==========================================================================

  setTrustSystem(enabled) {
    db.setGuildFeature(this.guildId, 'trust_system_enabled', enabled);
    this.trustSystemEnabled = enabled;
    return this;
  }

  setAntiSpam(enabled) {
    db.setGuildFeature(this.guildId, 'anti_spam_enabled', enabled);
    this.antiSpamEnabled = enabled;
    return this;
  }

  setAntiRaid(enabled) {
    db.setGuildFeature(this.guildId, 'anti_raid_enabled', enabled);
    this.antiRaidEnabled = enabled;
    return this;
  }

  setAntiPhishing(enabled) {
    db.setGuildFeature(this.guildId, 'anti_phishing_enabled', enabled);
    this.antiPhishingEnabled = enabled;
    return this;
  }

  setVPNDetection(enabled) {
    db.setGuildFeature(this.guildId, 'vpn_detection_enabled', enabled);
    this.vpnDetectionEnabled = enabled;
    return this;
  }

  isFeatureEnabled(feature) {
    const features = {
      trust_system: this.trustSystemEnabled,
      anti_spam: this.antiSpamEnabled,
      anti_raid: this.antiRaidEnabled,
      anti_phishing: this.antiPhishingEnabled,
      vpn_detection: this.vpnDetectionEnabled
    };
    return features[feature] ?? false;
  }

  // ==========================================================================
  // SECURITY SETTINGS
  // ==========================================================================

  getAntiSpamLimits() {
    return {
      messageLimit: this.getSecuritySetting('spam_message_limit', config.security.spam.messageLimit),
      timeWindow: this.getSecuritySetting('spam_time_window', config.security.spam.timeWindow),
      mentionLimit: this.getSecuritySetting('spam_mention_limit', config.security.spam.mentionLimit),
      emojiLimit: this.getSecuritySetting('spam_emoji_limit', config.security.spam.emojiLimit)
    };
  }

  setAntiSpamLimits(limits) {
    this.updateSecurityConfig({
      spam_message_limit: limits.messageLimit,
      spam_time_window: limits.timeWindow,
      spam_mention_limit: limits.mentionLimit,
      spam_emoji_limit: limits.emojiLimit
    });
    return this;
  }

  getAntiRaidSettings() {
    return {
      threshold: this.getSecuritySetting('raid_threshold', config.security.raid.threshold),
      timeWindow: this.getSecuritySetting('raid_time_window', config.security.raid.timeWindow),
      autoLockdown: this.getSecuritySetting('raid_auto_lockdown', false),
      notifyStaff: this.getSecuritySetting('raid_notify_staff', true)
    };
  }

  setAntiRaidSettings(settings) {
    this.updateSecurityConfig({
      raid_threshold: settings.threshold,
      raid_time_window: settings.timeWindow,
      raid_auto_lockdown: settings.autoLockdown,
      raid_notify_staff: settings.notifyStaff
    });
    return this;
  }

  getTrustThresholds() {
    return {
      full: this.getSecuritySetting('trust_threshold_full', config.trust.thresholds.full),
      medium: this.getSecuritySetting('trust_threshold_medium', config.trust.thresholds.medium),
      low: this.getSecuritySetting('trust_threshold_low', config.trust.thresholds.low),
      untrusted: this.getSecuritySetting('trust_threshold_untrusted', config.trust.thresholds.untrusted)
    };
  }

  setTrustThresholds(thresholds) {
    this.updateSecurityConfig({
      trust_threshold_full: thresholds.full,
      trust_threshold_medium: thresholds.medium,
      trust_threshold_low: thresholds.low,
      trust_threshold_untrusted: thresholds.untrusted
    });
    return this;
  }

  // ==========================================================================
  // TICKET SYSTEM
  // ==========================================================================

  getTicketSettings() {
    return {
      categoryId: this.getTicketSetting('category_id', null),
      staffRoleId: this.getTicketSetting('staff_role_id', null),
      supportChannelId: this.getTicketSetting('support_channel_id', null),
      transcriptsChannelId: this.getTicketSetting('transcripts_channel_id', null),
      autoClose: this.getTicketSetting('auto_close_enabled', config.tickets.autoClose.enabled),
      autoCloseTime: this.getTicketSetting('auto_close_time', config.tickets.autoClose.inactivityTime),
      maxOpenTickets: this.getTicketSetting('max_open_tickets_per_user', 3),
      enableRatings: this.getTicketSetting('enable_ratings', true)
    };
  }

  setTicketSettings(settings) {
    this.updateTicketConfig(settings);
    return this;
  }

  getSLASettings() {
    return {
      urgent: this.getTicketSetting('sla_urgent', config.tickets.sla.urgent),
      high: this.getTicketSetting('sla_high', config.tickets.sla.high),
      normal: this.getTicketSetting('sla_normal', config.tickets.sla.normal)
    };
  }

  setSLASettings(sla) {
    this.updateTicketConfig({
      sla_urgent: sla.urgent,
      sla_high: sla.high,
      sla_normal: sla.normal
    });
    return this;
  }

  // ==========================================================================
  // LOG CHANNELS
  // ==========================================================================

  getLogChannels() {
    return {
      security: this.getSecuritySetting('log_channel_security', null),
      moderation: this.getSecuritySetting('log_channel_moderation', null),
      tickets: this.getTicketSetting('log_channel_tickets', null),
      joins: this.getSecuritySetting('log_channel_joins', null)
    };
  }

  setLogChannel(type, channelId) {
    const validTypes = ['security', 'moderation', 'tickets', 'joins'];
    if (!validTypes.includes(type)) throw new Error(`نوع قناة غير صحيح: ${type}`);
    if (type === 'tickets') this.updateTicketConfig({ log_channel_tickets: channelId });
    else this.updateSecurityConfig({ [`log_channel_${type}`]: channelId });
    return this;
  }

  // ==========================================================================
  // LOCKDOWN
  // ==========================================================================

  isInLockdown() {
    return this.getSecuritySetting('lockdown_active', false);
  }

  enableLockdown(reason = null, activatedBy = null) {
    this.updateSecurityConfig({
      lockdown_active: true,
      lockdown_reason: reason,
      lockdown_activated_by: activatedBy,
      lockdown_activated_at: Math.floor(Date.now() / 1000)
    });
    return this;
  }

  disableLockdown() {
    this.updateSecurityConfig({
      lockdown_active: false,
      lockdown_reason: null,
      lockdown_activated_by: null,
      lockdown_activated_at: null
    });
    return this;
  }

  getLockdownInfo() {
    return {
      active: this.isInLockdown(),
      reason: this.getSecuritySetting('lockdown_reason', null),
      activatedBy: this.getSecuritySetting('lockdown_activated_by', null),
      activatedAt: this.getSecuritySetting('lockdown_activated_at', null)
    };
  }

  // ==========================================================================
  // STATISTICS
  // ==========================================================================

  getStats() {
    return db.getGuildStats(this.guildId);
  }

  getSecurityLogs(options = {}) {
    return db.getSecurityLogs(this.guildId, options);
  }

  getOpenTickets(limit = 50) {
    return db.getOpenTickets(this.guildId, limit);
  }

  // ==========================================================================
  // PREMIUM
  // ==========================================================================

  isPremium() {
    return this.premium;
  }

  enablePremium() {
    db.setGuildPremium(this.guildId, true);
    this.premium = true;
    return this;
  }

  disablePremium() {
    db.setGuildPremium(this.guildId, false);
    this.premium = false;
    return this;
  }

  getLimits() {
    if (this.premium) {
      return {
        maxTickets: Infinity,
        maxBackups: 50,
        maxLogRetention: 365,
        advancedFeatures: true
      };
    }
    return {
      maxTickets: 100,
      maxBackups: 10,
      maxLogRetention: 90,
      advancedFeatures: false
    };
  }

  // ==========================================================================
  // BACKUP & RESTORE
  // ==========================================================================

  createBackup(createdBy, backupType = 'full') {
    const backupData = {
      guildId: this.guildId,
      guildName: this.guildName,
      language: this.language,
      securityConfig: this.securityConfig,
      ticketConfig: this.ticketConfig,
      featureConfig: this.featureConfig,
      features: {
        trustSystem: this.trustSystemEnabled,
        antiSpam: this.antiSpamEnabled,
        antiRaid: this.antiRaidEnabled,
        antiPhishing: this.antiPhishingEnabled,
        vpnDetection: this.vpnDetectionEnabled
      },
      timestamp: Math.floor(Date.now() / 1000)
    };
    return db.createBackup(this.guildId, backupData, createdBy, backupType);
  }

  restoreFromBackup(backupId) {
    const backup = db.getBackup(backupId);
    if (!backup) throw new Error('النسخة الاحتياطية غير موجودة');
    if (backup.guild_id !== this.guildId) throw new Error('النسخة الاحتياطية لا تخص هذا السيرفر');

    const backupData = safeJSONParse(backup.backup_data, null);
    if (!backupData) throw new Error('بيانات النسخة الاحتياطية تالفة');

    if (backupData.securityConfig) this.updateSecurityConfig(backupData.securityConfig);
    if (backupData.ticketConfig) this.updateTicketConfig(backupData.ticketConfig);
    if (backupData.featureConfig) this.updateFeatureConfig(backupData.featureConfig);

    if (backupData.features) {
      this.setTrustSystem(backupData.features.trustSystem ?? true);
      this.setAntiSpam(backupData.features.antiSpam ?? true);
      this.setAntiRaid(backupData.features.antiRaid ?? true);
      this.setAntiPhishing(backupData.features.antiPhishing ?? true);
      this.setVPNDetection(backupData.features.vpnDetection ?? true);
    }

    db.recordBackupRestore(backupId);
    return this;
  }

  // ==========================================================================
  // SETUP VALIDATION
  // ==========================================================================

  isSetupComplete() {
    const logChannels = this.getLogChannels();
    const ticketSettings = this.getTicketSettings();
    return logChannels.security !== null && ticketSettings.categoryId !== null && ticketSettings.staffRoleId !== null;
  }

  getMissingSetup() {
    const missing = [];
    const logChannels = this.getLogChannels();
    const ticketSettings = this.getTicketSettings();
    if (!logChannels.security) missing.push('security_log_channel');
    if (!ticketSettings.categoryId) missing.push('ticket_category');
    if (!ticketSettings.staffRoleId) missing.push('staff_role');
    return missing;
  }

  // ==========================================================================
  // SERIALIZATION
  // ==========================================================================

  toJSON() {
    return {
      guildId: this.guildId,
      guildName: this.guildName,
      language: this.language,
      timezone: this.timezone,
      premium: this.premium,
      features: {
        trustSystem: this.trustSystemEnabled,
        antiSpam: this.antiSpamEnabled,
        antiRaid: this.antiRaidEnabled,
        antiPhishing: this.antiPhishingEnabled,
        vpnDetection: this.vpnDetectionEnabled
      },
      setupComplete: this.isSetupComplete(),
      limits: this.getLimits()
    };
  }

  toSummary() {
    return {
      guildId: this.guildId,
      guildName: this.guildName,
      language: this.language,
      premium: this.premium,
      setupComplete: this.isSetupComplete()
    };
  }
}

// ============================================================================
// EXPORT
// ============================================================================

export default Guild;