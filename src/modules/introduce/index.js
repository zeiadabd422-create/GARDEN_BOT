/**
 * @module modules/introduce
 * @description Introduce Module - Main Integration
 * 
 * Purpose:
 * Monitor designated channel for user introductions containing specific keywords.
 * Automatically assign roles to users who meet the criteria.
 */

import logger from '../../core/logger.js';
import { getCachedModuleConfig } from '../../core/cache.js';
import { validateMessage, setCooldown } from './checker.js';
import { executeVerification, validateRoleConfig } from './actions.js';
import { defaultConfig, validateConfig, sanitizeConfig } from './config.schema.js';

const MODULE_NAME = 'introduce';

/**
 * Initialize module
 */
const initialize = async (client) => {
  logger.info(`[${MODULE_NAME}] Module initializing...`);
  logger.info(`[${MODULE_NAME}] Module initialized successfully`);
};

/**
 * Handle incoming message
 */
const handleMessage = async (context) => {
  const { message, guild, channel, member } = context;

  try {
    const config = await getCachedModuleConfig(
      guild.id,
      MODULE_NAME,
      guild.name
    );

    if (!config || !config.enabled) return;

    if (config.channelId !== channel.id) return;

    if (!channel.isTextBased()) {
      logger.warn(`[${MODULE_NAME}] Channel ${channel.id} is not text-based`);
      return;
    }

    const configValidation = validateConfig(config);
    if (!configValidation.valid) {
      logger.error(`[${MODULE_NAME}] Invalid configuration`, configValidation.errors);
      return;
    }

    const roleValidation = validateRoleConfig(guild, config);
    if (!roleValidation.valid) {
      logger.error(`[${MODULE_NAME}] Role configuration issues`, roleValidation.errors);
      return;
    }

    const validation = validateMessage({
      content: message.content,
      guildId: guild.id,
      userId: member.user.id,
      keywords: config.requiredKeywords,
      caseSensitive: config.caseSensitive,
      requireAll: config.requireAllKeywords,
      minLength: config.minMessageLength,
      maxLength: config.maxMessageLength,
      cooldownSeconds: config.cooldown
    });

    if (!validation.valid) return;

    setCooldown(guild.id, member.user.id);

    logger.info(`[${MODULE_NAME}] Processing verification for ${member.user.tag}`);

    const result = await executeVerification({
      message,
      member,
      config,
      validationData: validation.data
    });

    if (result.success) {
      logger.info(`[${MODULE_NAME}] Verification success for ${member.user.tag}`);
    } else {
      logger.warn(`[${MODULE_NAME}] Verification finished with errors`, result.results.errors);
    }

  } catch (error) {
    logger.error(`[${MODULE_NAME}] Error handling message`, error);
  }
};

/**
 * Get config
 */
const getConfig = async (guildId) => {
  return await getCachedModuleConfig(guildId, MODULE_NAME);
};

/**
 * Update config
 */
const updateConfig = async (guildId, newConfig) => {
  try {
    const { updateModuleConfig } = await import('../../core/database.js');
    const { invalidateModuleCache } = await import('../../core/cache.js');

    const sanitized = sanitizeConfig(newConfig);
    const validation = validateConfig(sanitized);

    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    await updateModuleConfig(guildId, MODULE_NAME, sanitized);
    invalidateModuleCache(guildId, MODULE_NAME);

    logger.info(`[${MODULE_NAME}] Config updated for guild ${guildId}`);
    return { success: true };

  } catch (error) {
    logger.error(`[${MODULE_NAME}] Failed updating config`, error);
    return { success: false, errors: [error.message] };
  }
};

/**
 * Enable module
 */
const enable = async (guildId, initialConfig = {}) => {
  const config = {
    ...defaultConfig,
    ...initialConfig,
    enabled: true
  };
  return await updateConfig(guildId, config);
};

/**
 * Disable module
 */
const disable = async (guildId) => {
  const currentConfig = await getConfig(guildId);
  if (!currentConfig) return { success: true };

  return await updateConfig(guildId, {
    ...currentConfig,
    enabled: false
  });
};

/**
 * Status
 */
const getStatus = async (guildId) => {
  const config = await getConfig(guildId);

  if (!config) {
    return { enabled: false, configured: false };
  }

  const validation = validateConfig(config);

  return {
    enabled: config.enabled,
    configured: true,
    valid: validation.valid,
    errors: validation.errors,
    config: {
      channelId: config.channelId,
      keywordCount: config.requiredKeywords?.length || 0,
      roleToAdd: config.roleToAdd,
      roleToRemove: config.roleToRemove,
      cooldown: config.cooldown
    }
  };
};

/**
 * Test config
 */
const testConfig = async (guild) => {
  const { testVerificationSetup } = await import('./actions.js');
  const config = await getConfig(guild.id);

  if (!config) {
    return { success: false, error: 'Module not configured' };
  }

  return await testVerificationSetup(guild, config);
};

export default {
  name: MODULE_NAME,
  enabled: true,
  version: '1.0.0',
  description: 'Automatic role assignment based on introduction messages',

  initialize,
  handleMessage,

  getConfig,
  updateConfig,
  enable,
  disable,

  getStatus,
  testConfig,

  defaultConfig,

  requiredPermissions: [
    'ViewChannel',
    'SendMessages',
    'ManageRoles'
  ]
};