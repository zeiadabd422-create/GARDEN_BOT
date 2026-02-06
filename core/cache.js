/**
 * @module core/cache
 * @description In-memory cache layer for guild configurations
 * - Reduces database queries
 * - Supports live updates without restart
 * - Cache-provider agnostic design (can switch to Redis later)
 * - TTL-based expiration
 * - Event-driven cache invalidation
 */

import EventEmitter from 'events';
import logger from './logger.js';
import { getGuildConfig } from './database.js';

/**
 * Cache provider interface
 * Design allows easy swap to Redis/Memcached later
 */
class CacheProvider extends EventEmitter {
  constructor() {
    super();
    this.cache = new Map();
    this.ttl = parseInt(process.env.CACHE_TTL) || 300;
    this.expirationTimers = new Map();
  }

  /**
   * Get value from cache
   * @param {string} key - Cache key
   * @returns {*} Cached value or null
   */
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }
    
    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      return null;
    }
    
    logger.debug(`Cache HIT: ${key}`);
    return entry.value;
  }

  /**
   * Set value in cache with TTL
   * @param {string} key - Cache key
   * @param {*} value - Value to cache
   * @param {number} ttl - Time to live in seconds (optional)
   */
  set(key, value, ttl = this.ttl) {
    const expiresAt = Date.now() + (ttl * 1000);
    
    // Clear existing expiration timer if any
    if (this.expirationTimers.has(key)) {
      clearTimeout(this.expirationTimers.get(key));
    }
    
    // Set cache entry
    this.cache.set(key, {
      value,
      expiresAt,
      createdAt: Date.now()
    });
    
    // Set expiration timer
    const timer = setTimeout(() => {
      this.delete(key);
    }, ttl * 1000);
    
    this.expirationTimers.set(key, timer);
    
    logger.debug(`Cache SET: ${key} (TTL: ${ttl}s)`);
    
    // Emit cache update event
    this.emit('cache:update', { key, value });
  }

  /**
   * Delete value from cache
   * @param {string} key - Cache key
   */
  delete(key) {
    // Clear expiration timer
    if (this.expirationTimers.has(key)) {
      clearTimeout(this.expirationTimers.get(key));
      this.expirationTimers.delete(key);
    }
    
    const deleted = this.cache.delete(key);
    
    if (deleted) {
      logger.debug(`Cache DELETE: ${key}`);
      this.emit('cache:delete', { key });
    }
    
    return deleted;
  }

  /**
   * Check if key exists in cache
   * @param {string} key - Cache key
   * @returns {boolean}
   */
  has(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return false;
    }
    
    // Check expiration
    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    // Clear all timers
    for (const timer of this.expirationTimers.values()) {
      clearTimeout(timer);
    }
    
    this.expirationTimers.clear();
    this.cache.clear();
    
    logger.info('Cache cleared');
    this.emit('cache:clear');
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache stats
   */
  getStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
      ttl: this.ttl
    };
  }
}

// Create singleton instance
const cache = new CacheProvider();

// ============================================
// GUILD CONFIG CACHE HELPERS
// ============================================

/**
 * Generate cache key for guild config
 * @param {string} guildId - Guild ID
 * @returns {string} Cache key
 */
const getGuildCacheKey = (guildId) => `guild:${guildId}`;

/**
 * Generate cache key for module config
 * @param {string} guildId - Guild ID
 * @param {string} moduleName - Module name
 * @returns {string} Cache key
 */
const getModuleCacheKey = (guildId, moduleName) => `guild:${guildId}:module:${moduleName}`;

/**
 * Get guild configuration from cache or database
 * @param {string} guildId - Guild ID
 * @param {string} guildName - Guild name (for creation if not exists)
 * @returns {Promise<Object>} Guild configuration
 */
export const getCachedGuildConfig = async (guildId, guildName) => {
  const cacheKey = getGuildCacheKey(guildId);
  
  // Try cache first
  let config = cache.get(cacheKey);
  
  if (config) {
    return config;
  }
  
  // Cache miss - fetch from database
  logger.debug(`Cache MISS: ${cacheKey} - fetching from database`);
  config = await getGuildConfig(guildId, guildName);
  
  // Store in cache
  cache.set(cacheKey, config);
  
  return config;
};

/**
 * Get module configuration from cache
 * @param {string} guildId - Guild ID
 * @param {string} moduleName - Module name
 * @param {string} guildName - Guild name (fallback)
 * @returns {Promise<Object|null>} Module configuration or null
 */
export const getCachedModuleConfig = async (guildId, moduleName, guildName = 'Unknown') => {
  const cacheKey = getModuleCacheKey(guildId, moduleName);
  
  // Try module-specific cache first
  let config = cache.get(cacheKey);
  
  if (config !== null) {
    return config;
  }
  
  // Fetch guild config
  const guildConfig = await getCachedGuildConfig(guildId, guildName);
  
  // Extract module config
  config = guildConfig.modules.get(moduleName) || null;
  
  // Cache module config separately for faster access
  cache.set(cacheKey, config);
  
  return config;
};

/**
 * Invalidate cache for guild (use when config is updated)
 * @param {string} guildId - Guild ID
 */
export const invalidateGuildCache = (guildId) => {
  const guildKey = getGuildCacheKey(guildId);
  cache.delete(guildKey);
  
  // Also invalidate all module caches for this guild
  const stats = cache.getStats();
  stats.keys
    .filter(key => key.startsWith(`guild:${guildId}:module:`))
    .forEach(key => cache.delete(key));
  
  logger.info(`Invalidated cache for guild: ${guildId}`);
};

/**
 * Invalidate cache for specific module
 * @param {string} guildId - Guild ID
 * @param {string} moduleName - Module name
 */
export const invalidateModuleCache = (guildId, moduleName) => {
  const moduleKey = getModuleCacheKey(guildId, moduleName);
  cache.delete(moduleKey);
  
  // Also invalidate parent guild cache to ensure consistency
  invalidateGuildCache(guildId);
  
  logger.info(`Invalidated cache for module: ${moduleName} in guild: ${guildId}`);
};

/**
 * Warm up cache on bot startup
 * @param {Array<string>} guildIds - Array of guild IDs to warm up
 */
export const warmupCache = async (guildIds) => {
  logger.info(`Warming up cache for ${guildIds.length} guilds...`);
  
  let warmed = 0;
  
  for (const guildId of guildIds) {
    try {
      await getCachedGuildConfig(guildId, 'Unknown');
      warmed++;
    } catch (error) {
      logger.error(`Failed to warm cache for guild ${guildId}:`, error);
    }
  }
  
  logger.info(`✅ Cache warmed up: ${warmed}/${guildIds.length} guilds`);
};

// Export cache instance and helpers
export default cache;
export { cache };