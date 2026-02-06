/**
 * @module modules/introduce/checker
 * @description Keyword checking and validation logic
 */

import logger from '../../core/logger.js';

// In-memory cooldown tracker
const cooldowns = new Map();

export const checkKeywords = (content, keywords, caseSensitive = false, requireAll = false) => {
  if (!content || !keywords || keywords.length === 0) {
    return { matches: false, foundKeywords: [] };
  }

  const searchContent = caseSensitive ? content : content.toLowerCase();

  const foundKeywords = keywords.filter(keyword => {
    const searchKeyword = caseSensitive ? keyword : keyword.toLowerCase();
    return searchContent.includes(searchKeyword);
  });

  const matches = requireAll
    ? foundKeywords.length === keywords.length
    : foundKeywords.length > 0;

  return { matches, foundKeywords };
};

export const validateMessageLength = (content, minLength, maxLength) => {
  if (!content) {
    return { valid: false, reason: 'Message is empty' };
  }

  const length = content.trim().length;

  if (length < minLength) {
    return { valid: false, reason: `Message too short (min: ${minLength} characters)` };
  }

  if (length > maxLength) {
    return { valid: false, reason: `Message too long (max: ${maxLength} characters)` };
  }

  return { valid: true };
};

export const checkCooldown = (guildId, userId, cooldownSeconds) => {
  if (!cooldowns.has(guildId)) {
    cooldowns.set(guildId, new Map());
  }

  const guildCooldowns = cooldowns.get(guildId);

  if (!guildCooldowns.has(userId)) {
    return { onCooldown: false };
  }

  const lastTrigger = guildCooldowns.get(userId);
  const elapsed = (Date.now() - lastTrigger) / 1000;

  if (elapsed < cooldownSeconds) {
    const remainingTime = Math.ceil(cooldownSeconds - elapsed);
    return { onCooldown: true, remainingTime };
  }

  guildCooldowns.delete(userId);
  return { onCooldown: false };
};

/**
 * IMPORTANT: exported (fixes your error)
 */
export const setCooldown = (guildId, userId) => {
  if (!cooldowns.has(guildId)) {
    cooldowns.set(guildId, new Map());
  }

  const guildCooldowns = cooldowns.get(guildId);
  guildCooldowns.set(userId, Date.now());

  logger.debug(`[Introduce] Cooldown set for user ${userId} in guild ${guildId}`);
};

export const clearCooldown = (guildId, userId) => {
  if (!cooldowns.has(guildId)) {
    return false;
  }

  const guildCooldowns = cooldowns.get(guildId);
  const cleared = guildCooldowns.delete(userId);

  if (cleared) {
    logger.info(`[Introduce] Cooldown cleared for user ${userId} in guild ${guildId}`);
  }

  return cleared;
};

export const validateMessage = ({
  content,
  guildId,
  userId,
  keywords,
  caseSensitive,
  requireAll,
  minLength,
  maxLength,
  cooldownSeconds
}) => {
  const lengthCheck = validateMessageLength(content, minLength, maxLength);
  if (!lengthCheck.valid) {
    return { valid: false, reason: lengthCheck.reason };
  }

  const keywordCheck = checkKeywords(content, keywords, caseSensitive, requireAll);
  if (!keywordCheck.matches) {
    const requirementText = requireAll ? 'all required keywords' : 'at least one keyword';
    return {
      valid: false,
      reason: `Message does not contain ${requirementText}`,
      data: { foundKeywords: keywordCheck.foundKeywords }
    };
  }

  const cooldownCheck = checkCooldown(guildId, userId, cooldownSeconds);
  if (cooldownCheck.onCooldown) {
    return {
      valid: false,
      reason: `User is on cooldown (${cooldownCheck.remainingTime}s remaining)`,
      data: { remainingTime: cooldownCheck.remainingTime }
    };
  }

  return {
    valid: true,
    data: {
      foundKeywords: keywordCheck.foundKeywords,
      messageLength: content.trim().length
    }
  };
};