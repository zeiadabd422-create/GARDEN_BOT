
/**
 * @module core/permissions
 * @description Permission checking system for bot actions
 * - Role-based access control
 * - Channel permission checks
 * - Bot permission verification
 * - Admin override support
 */

import { PermissionFlagsBits } from 'discord.js';
import logger from './logger.js';

/**
 * Check if user has administrator permission
 * @param {GuildMember} member - Discord guild member
 * @returns {boolean}
 */
export const isAdmin = (member) => {
  if (!member) return false;
  return member.permissions.has(PermissionFlagsBits.Administrator);
};

/**
 * Check if user has specific permission
 * @param {GuildMember} member - Discord guild member
 * @param {bigint} permission - Permission flag from PermissionFlagsBits
 * @returns {boolean}
 */
export const hasPermission = (member, permission) => {
  if (!member) return false;
  
  // Admins have all permissions
  if (isAdmin(member)) return true;
  
  return member.permissions.has(permission);
};

/**
 * Check if user has any of the specified roles
 * @param {GuildMember} member - Discord guild member
 * @param {Array<string>} roleIds - Array of role IDs
 * @returns {boolean}
 */
export const hasAnyRole = (member, roleIds) => {
  if (!member || !roleIds || roleIds.length === 0) return false;
  
  // Admins bypass role checks
  if (isAdmin(member)) return true;
  
  return roleIds.some(roleId => member.roles.cache.has(roleId));
};

/**
 * Check if user has all specified roles
 * @param {GuildMember} member - Discord guild member
 * @param {Array<string>} roleIds - Array of role IDs
 * @returns {boolean}
 */
export const hasAllRoles = (member, roleIds) => {
  if (!member || !roleIds || roleIds.length === 0) return false;
  
  // Admins bypass role checks
  if (isAdmin(member)) return true;
  
  return roleIds.every(roleId => member.roles.cache.has(roleId));
};

/**
 * Check if bot has permission in a channel
 * @param {GuildChannel} channel - Discord channel
 * @param {bigint} permission - Permission flag
 * @returns {boolean}
 */
export const botHasPermission = (channel, permission) => {
  if (!channel || !channel.guild) return false;
  
  const botMember = channel.guild.members.me;
  if (!botMember) return false;
  
  return channel.permissionsFor(botMember).has(permission);
};

/**
 * Check if bot can manage roles (and target role is lower)
 * @param {Guild} guild - Discord guild
 * @param {string} roleId - Target role ID to manage
 * @returns {Object} { canManage: boolean, reason?: string }
 */
export const canManageRole = (guild, roleId) => {
  if (!guild) {
    return { canManage: false, reason: 'Guild not found' };
  }
  
  const botMember = guild.members.me;
  if (!botMember) {
    return { canManage: false, reason: 'Bot member not found' };
  }
  
  // Check if bot has MANAGE_ROLES permission
  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return { canManage: false, reason: 'Bot lacks MANAGE_ROLES permission' };
  }
  
  // Get target role
  const targetRole = guild.roles.cache.get(roleId);
  if (!targetRole) {
    return { canManage: false, reason: 'Target role not found' };
  }
  
  // Get bot's highest role
  const botHighestRole = botMember.roles.highest;
  
  // Check role hierarchy
  if (targetRole.position >= botHighestRole.position) {
    return { 
      canManage: false, 
      reason: `Target role is higher or equal to bot's highest role` 
    };
  }
  
  return { canManage: true };
};

/**
 * Check if bot can send messages in channel
 * @param {GuildChannel} channel - Discord channel
 * @returns {Object} { canSend: boolean, reason?: string }
 */
export const canSendMessages = (channel) => {
  if (!channel || !channel.guild) {
    return { canSend: false, reason: 'Invalid channel' };
  }
  
  const botMember = channel.guild.members.me;
  if (!botMember) {
    return { canSend: false, reason: 'Bot member not found' };
  }
  
  const permissions = channel.permissionsFor(botMember);
  
  if (!permissions.has(PermissionFlagsBits.ViewChannel)) {
    return { canSend: false, reason: 'Cannot view channel' };
  }
  
  if (!permissions.has(PermissionFlagsBits.SendMessages)) {
    return { canSend: false, reason: 'Cannot send messages' };
  }
  
  return { canSend: true };
};

/**
 * Validate bot permissions for module requirements
 * @param {Guild} guild - Discord guild
 * @param {Array<bigint>} requiredPermissions - Array of required permissions
 * @returns {Object} { valid: boolean, missing?: Array<string> }
 */
export const validateBotPermissions = (guild, requiredPermissions) => {
  if (!guild) {
    return { valid: false, missing: ['Guild not found'] };
  }
  
  const botMember = guild.members.me;
  if (!botMember) {
    return { valid: false, missing: ['Bot member not found'] };
  }
  
  const missing = [];
  
  for (const permission of requiredPermissions) {
    if (!botMember.permissions.has(permission)) {
      // Get permission name (reverse lookup)
      const permName = Object.keys(PermissionFlagsBits).find(
        key => PermissionFlagsBits[key] === permission
      );
      missing.push(permName || permission.toString());
    }
  }
  
  if (missing.length > 0) {
    return { valid: false, missing };
  }
  
  return { valid: true };
};

/**
 * Log permission check (for debugging and audit)
 * @param {string} action - Action being performed
 * @param {string} userId - User ID
 * @param {boolean} allowed - Whether action was allowed
 * @param {string} reason - Reason for decision
 */
export const logPermissionCheck = (action, userId, allowed, reason = '') => {
  const status = allowed ? 'ALLOWED' : 'DENIED';
  logger.debug(`[PERMISSION ${status}] ${action} for user ${userId}${reason ? `: ${reason}` : ''}`);
};

/**
 * Common permission presets for different module types
 */
export const PermissionPresets = {
  // Moderation module requirements
  MODERATION: [
    PermissionFlagsBits.ManageMessages,
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.BanMembers
  ],
  
  // Basic module requirements
  BASIC: [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory
  ],
  
  // Role management module requirements
  ROLE_MANAGEMENT: [
    PermissionFlagsBits.ManageRoles
  ],
  
  // Channel management module requirements
  CHANNEL_MANAGEMENT: [
    PermissionFlagsBits.ManageChannels,
    PermissionFlagsBits.ManageThreads
  ]
};