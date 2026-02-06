/**
 * @module core/services/guildConfigService
 * @description Guild Configuration Service
 * - Centralized service for reading/writing guild configurations
 * - In-memory caching to reduce database calls
 * - Safe fallback if guild config not found
 * - Automatic cache invalidation on updates
 */

import logger from '../logger.js';
import { GuildConfig } from '../database.js';

const configCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;
const cacheTimestamps = new Map();

const isCacheValid = (guildId) => {
  if (!cacheTimestamps.has(guildId)) return false;
  const timestamp = cacheTimestamps.get(guildId);
  const age = Date.now() - timestamp;
  return age < CACHE_TTL;
};

const updateCache = (guildId, config) => {
  configCache.set(guildId, config);
  cacheTimestamps.set(guildId, Date.now());
  logger.debug(`Cache updated for guild: ${guildId}`);
};

const invalidateCache = (guildId) => {
  configCache.delete(guildId);
  cacheTimestamps.delete(guildId);
  logger.debug(`Cache invalidated for guild: ${guildId}`);
};

export const getGuildConfig = async (guildId) => {
  try {
    if (isCacheValid(guildId)) {
      logger.debug(`Cache hit for guild: ${guildId}`);
      return configCache.get(guildId);
    }

    logger.debug(`Cache miss for guild: ${guildId} - fetching from database`);

    const config = await GuildConfig.findOne({ guildId });

    if (!config) {
      logger.debug(`Guild config not found in database: ${guildId}`);
      return null;
    }

    const plainConfig = config.toObject();
    updateCache(guildId, plainConfig);

    return plainConfig;

  } catch (error) {
    logger.error(`Error fetching guild config for ${guildId}:`, error);

    if (configCache.has(guildId)) {
      logger.warn(`Returning stale cache for guild ${guildId} due to database error`);
      return configCache.get(guildId);
    }

    return null;
  }
};

export const createGuildConfig = async (guildId, guildName = 'Unknown') => {
  try {
    const existing = await GuildConfig.findOne({ guildId });

    if (existing) {
      logger.warn(`Guild config already exists for ${guildId}, returning existing`);
      const plainConfig = existing.toObject();
      updateCache(guildId, plainConfig);
      return plainConfig;
    }

    const config = await GuildConfig.create({
      guildId,
      guildName,
      modules: new Map()
    });

    logger.info(`Created guild config for: ${guildName} (${guildId})`);

    const plainConfig = config.toObject();
    updateCache(guildId, plainConfig);

    return plainConfig;

  } catch (error) {
    logger.error(`Error creating guild config for ${guildId}:`, error);
    throw error;
  }
};

export const updateGuildConfig = async (guildId, data) => {
  try {
    let config = await GuildConfig.findOne({ guildId });

    if (!config) {
      logger.warn(`Guild config not found for ${guildId}, creating new one`);

      config = await GuildConfig.create({
        guildId,
        guildName: data.guildName || 'Unknown',
        modules: new Map()
      });
    }

    if (data.guildName !== undefined) {
      config.guildName = data.guildName;
    }

    if (data.modules !== undefined) {
      if (data.modules instanceof Map) {
        config.modules = data.modules;
      } else if (typeof data.modules === 'object') {
        config.modules = new Map(Object.entries(data.modules));
      }
    }

    await config.save();

    logger.info(`Updated guild config for: ${guildId}`);

    const plainConfig = config.toObject();

    // تحديث الكاش مباشرة بالقيمة الجديدة
    updateCache(guildId, plainConfig);

    return plainConfig;

  } catch (error) {
    logger.error(`Error updating guild config for ${guildId}:`, error);
    throw error;
  }
};

export const getOrCreateGuildConfig = async (guildId, guildName = 'Unknown') => {
  try {
    let config = await getGuildConfig(guildId);

    if (!config) {
      logger.info(`Guild config not found for ${guildId}, creating new one`);
      config = await createGuildConfig(guildId, guildName);
    }

    return config;

  } catch (error) {
    logger.error(`Error in getOrCreateGuildConfig for ${guildId}:`, error);
    throw error;
  }
};

export const deleteGuildConfig = async (guildId) => {
  try {
    const result = await GuildConfig.deleteOne({ guildId });

    if (result.deletedCount > 0) {
      logger.info(`Deleted guild config for: ${guildId}`);
      invalidateCache(guildId);
      return true;
    }

    logger.warn(`Guild config not found for deletion: ${guildId}`);
    return false;

  } catch (error) {
    logger.error(`Error deleting guild config for ${guildId}:`, error);
    throw error;
  }
};

export const clearCache = () => {
  const size = configCache.size;
  configCache.clear();
  cacheTimestamps.clear();
  logger.info(`Cache cleared: ${size} entries removed`);
};

export const getCacheStats = () => {
  return {
    size: configCache.size,
    ttl: CACHE_TTL,
    guilds: Array.from(configCache.keys())
  };
};

const cleanupExpiredCache = () => {
  const now = Date.now();
  let cleaned = 0;

  for (const [guildId, timestamp] of cacheTimestamps.entries()) {
    const age = now - timestamp;

    if (age >= CACHE_TTL) {
      configCache.delete(guildId);
      cacheTimestamps.delete(guildId);
      cleaned++;
    }
  }

  if (cleaned > 0) {
    logger.debug(`Cleaned up ${cleaned} expired cache entries`);
  }
};

setInterval(cleanupExpiredCache, 10 * 60 * 1000);

export default {
  getGuildConfig,
  createGuildConfig,
  updateGuildConfig,
  getOrCreateGuildConfig,
  deleteGuildConfig,
  clearCache,
  getCacheStats
};