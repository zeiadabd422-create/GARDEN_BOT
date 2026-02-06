/**
 * @module events/ready
 * @description Handler for Discord 'ready' event
 */

import logger from '../core/logger.js';
import { warmupCache } from '../core/cache.js';

export default {
  name: 'clientReady',
  once: true,

  async execute(client) {
    try {
      console.log(`Logged in as ${client.user.tag}`);

      logger.info('═══════════════════════════════════════');
      logger.info(`✅ Bot logged in as: ${client.user.tag}`);
      logger.info(`🆔 Bot ID: ${client.user.id}`);
      logger.info(`🌐 Connected to ${client.guilds.cache.size} guild(s)`);
      logger.info('═══════════════════════════════════════');

      // List all guilds
      client.guilds.cache.forEach(guild => {
        logger.info(`  📍 ${guild.name} (${guild.id}) - ${guild.memberCount} members`);
      });

      logger.info('═══════════════════════════════════════');

      // Warm up cache
      const guildIds = client.guilds.cache.map(guild => guild.id);

      if (guildIds.length > 0) {
        logger.info('🔥 Warming up cache...');
        await warmupCache(guildIds);
      } else {
        logger.warn('⚠️ Bot is not in any guilds yet');
      }

      // Log modules
      logger.info(`📦 Active modules: ${client.modules.size}`);
      client.modules.forEach((module, name) => {
        logger.info(`  ✓ ${name}`);
      });

      logger.info('═══════════════════════════════════════');
      logger.info('🎯 Guardian Bot is ready and operational!');
      logger.info('═══════════════════════════════════════');

    } catch (error) {
      logger.error('Error in ready event:', error);
    }
  }
};