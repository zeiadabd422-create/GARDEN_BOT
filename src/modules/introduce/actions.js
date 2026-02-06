/**
 * @module modules/introduce/actions
 * @description Role management and user actions
 * - Add/remove roles safely
 * - Send confirmation messages
 * - Delete user messages
 * - Create audit logs
 */

import { PermissionFlagsBits } from 'discord.js';
import logger from '../../core/logger.js';
import { canManageRole, canSendMessages } from '../../core/permissions.js';
import { createModuleLog } from '../../core/database.js';

/**
 * Execute role addition
 * @param {GuildMember} member - Target member
 * @param {string} roleId - Role to add
 * @returns {Promise<Object>} { success: boolean, error?: string }
 */
const addRole = async (member, roleId) => {
  try {
    if (member.roles.cache.has(roleId)) {
      return { success: false, error: 'User already has this role' };
    }
    
    await member.roles.add(roleId, 'Introduce Module - Verification');
    
    logger.info(`[Introduce] Added role ${roleId} to user ${member.user.tag}`);
    return { success: true };
    
  } catch (error) {
    logger.error(`[Introduce] Failed to add role ${roleId}:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Execute role removal
 * @param {GuildMember} member - Target member
 * @param {string} roleId - Role to remove
 * @returns {Promise<Object>} { success: boolean, error?: string }
 */
const removeRole = async (member, roleId) => {
  try {
    if (!member.roles.cache.has(roleId)) {
      return { success: true };
    }
    
    await member.roles.remove(roleId, 'Introduce Module - Verification');
    
    logger.info(`[Introduce] Removed role ${roleId} from user ${member.user.tag}`);
    return { success: true };
    
  } catch (error) {
    logger.error(`[Introduce] Failed to remove role ${roleId}:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Send confirmation message to channel
 * @param {TextChannel} channel - Target channel
 * @param {GuildMember} member - Verified member
 * @param {string} messageTemplate - Message template
 * @returns {Promise<Object>} { success: boolean, error?: string }
 */
const sendConfirmation = async (channel, member, messageTemplate) => {
  try {
    const permCheck = canSendMessages(channel);
    if (!permCheck.canSend) {
      return { success: false, error: permCheck.reason };
    }
    
    const message = `${member.user} ${messageTemplate}`;
    
    await channel.send(message);
    
    logger.debug(`[Introduce] Sent confirmation to ${member.user.tag}`);
    return { success: true };
    
  } catch (error) {
    logger.error(`[Introduce] Failed to send confirmation:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Delete user message
 * @param {Message} message - Message to delete
 * @returns {Promise<Object>} { success: boolean, error?: string }
 */
const deleteMessage = async (message) => {
  try {
    const botMember = message.guild.members.me;
    const permissions = message.channel.permissionsFor(botMember);
    
    if (!permissions.has(PermissionFlagsBits.ManageMessages)) {
      return { success: false, error: 'Bot lacks MANAGE_MESSAGES permission' };
    }
    
    await message.delete();
    
    logger.debug(`[Introduce] Deleted message from ${message.author.tag}`);
    return { success: true };
    
  } catch (error) {
    logger.error(`[Introduce] Failed to delete message:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Create audit log entry
 * @param {Object} logData - Log data
 * @returns {Promise<Object>} { success: boolean, error?: string }
 */
const createLog = async (logData) => {
  try {
    await createModuleLog({
      guildId: logData.guildId,
      moduleName: 'introduce',
      action: logData.action,
      userId: logData.userId,
      targetUserId: logData.targetUserId || logData.userId,
      context: logData.context || {},
      success: logData.success,
      errorMessage: logData.errorMessage || null
    });
    
    return { success: true };
    
  } catch (error) {
    logger.error(`[Introduce] Failed to create log:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Execute complete verification process
 * @param {Object} params - Verification parameters
 * @returns {Promise<Object>} { success: boolean, results: Object }
 */
export const executeVerification = async ({
  message,
  member,
  config,
  validationData
}) => {
  const results = {
    roleAdded: false,
    roleRemoved: false,
    confirmationSent: false,
    messageDeleted: false,
    logged: false,
    errors: []
  };
  
  const guildId = message.guild.id;
  const userId = member.user.id;
  
  if (config.roleToAdd) {
    const roleCheck = canManageRole(message.guild, config.roleToAdd);
    if (!roleCheck.canManage) {
      const error = `Cannot manage roleToAdd: ${roleCheck.reason}`;
      results.errors.push(error);
      
      await createLog({
        guildId,
        userId,
        action: 'verification_failed',
        success: false,
        errorMessage: error,
        context: { reason: 'permission_check_failed' }
      });
      
      return { success: false, results };
    }
  }
  
  if (config.roleToAdd) {
    const addResult = await addRole(member, config.roleToAdd);
    results.roleAdded = addResult.success;
    
    if (!addResult.success) {
      results.errors.push(`Failed to add role: ${addResult.error}`);
    }
  }
  
  if (config.roleToRemove) {
    const roleCheck = canManageRole(message.guild, config.roleToRemove);
    
    if (roleCheck.canManage) {
      const removeResult = await removeRole(member, config.roleToRemove);
      results.roleRemoved = removeResult.success;
      
      if (!removeResult.success) {
        results.errors.push(`Failed to remove role: ${removeResult.error}`);
      }
    } else {
      results.errors.push(`Cannot manage roleToRemove: ${roleCheck.reason}`);
    }
  }
  
  if (config.sendConfirmation) {
    const confirmResult = await sendConfirmation(
      message.channel,
      member,
      config.confirmationMessage
    );
    
    results.confirmationSent = confirmResult.success;
    
    if (!confirmResult.success) {
      results.errors.push(`Failed to send confirmation: ${confirmResult.error}`);
    }
  }
  
  if (config.deleteMessage) {
    const deleteResult = await deleteMessage(message);
    results.messageDeleted = deleteResult.success;
    
    if (!deleteResult.success) {
      results.errors.push(`Failed to delete message: ${deleteResult.error}`);
    }
  }
  
  if (config.logVerifications) {
    const logResult = await createLog({
      guildId,
      userId,
      action: 'user_verified',
      success: results.roleAdded || results.roleRemoved,
      context: {
        foundKeywords: validationData.foundKeywords,
        messageLength: validationData.messageLength,
        roleAdded: results.roleAdded,
        roleRemoved: results.roleRemoved,
        confirmationSent: results.confirmationSent,
        messageDeleted: results.messageDeleted,
        channelId: message.channel.id,
        messageId: message.id
      }
    });
    
    results.logged = logResult.success;
    
    if (!logResult.success) {
      results.errors.push(`Failed to create log: ${logResult.error}`);
    }
  }
  
  const success = (results.roleAdded || results.roleRemoved) && results.errors.length === 0;
  
  return { success, results };
};

/**
 * Validate role configuration before execution
 * @param {Guild} guild - Discord guild
 * @param {Object} config - Module configuration
 * @returns {Object} { valid: boolean, errors: Array<string> }
 */
export const validateRoleConfig = (guild, config) => {
  const errors = [];
  
  if (config.roleToAdd) {
    const role = guild.roles.cache.get(config.roleToAdd);
    if (!role) {
      errors.push('roleToAdd does not exist in this guild');
    } else {
      const canManage = canManageRole(guild, config.roleToAdd);
      if (!canManage.canManage) {
        errors.push(`Cannot manage roleToAdd: ${canManage.reason}`);
      }
    }
  }
  
  if (config.roleToRemove) {
    const role = guild.roles.cache.get(config.roleToRemove);
    if (!role) {
      errors.push('roleToRemove does not exist in this guild');
    } else {
      const canManage = canManageRole(guild, config.roleToRemove);
      if (!canManage.canManage) {
        errors.push(`Cannot manage roleToRemove: ${canManage.reason}`);
      }
    }
  }
  
  if (config.roleToAdd && config.roleToRemove && config.roleToAdd === config.roleToRemove) {
    errors.push('roleToAdd and roleToRemove cannot be the same');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};

/**
 * Test verification setup
 * @param {Guild} guild - Discord guild
 * @param {Object} config - Module configuration
 * @returns {Object} Test results
 */
export const testVerificationSetup = async (guild, config) => {
  const results = {
    configValid: false,
    rolesValid: false,
    channelValid: false,
    permissionsValid: false,
    errors: [],
    warnings: []
  };
  
  const roleValidation = validateRoleConfig(guild, config);
  results.rolesValid = roleValidation.valid;
  if (!roleValidation.valid) {
    results.errors.push(...roleValidation.errors);
  }
  
  if (config.channelId) {
    const channel = guild.channels.cache.get(config.channelId);
    if (!channel) {
      results.errors.push('Configured channel does not exist');
    } else {
      results.channelValid = true;
      
      const canSend = canSendMessages(channel);
      if (!canSend.canSend) {
        results.warnings.push(`Channel access issue: ${canSend.reason}`);
      }
    }
  } else {
    results.errors.push('No channel configured');
  }
  
  if (!config.requiredKeywords || config.requiredKeywords.length === 0) {
    results.errors.push('No keywords configured');
  }
  
  results.configValid = results.rolesValid && results.channelValid && results.errors.length === 0;
  results.permissionsValid = results.errors.filter(e => e.includes('permission')).length === 0;
  
  return results;
};