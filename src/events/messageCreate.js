
/**
 * @module events/messageCreate
 * @description Handler for Discord 'messageCreate' event
 * - Routes messages to relevant modules
 * - Filters bot messages, webhooks, and system messages
 * - Provides context to modules
 */

import logger from '../core/logger.js';

export default {
  name: 'messageCreate',
  once: false,
  
  /**
   * Execute messageCreate event
   * @param {Message} message - Discord message object
   * @param {Client} client - Discord client instance
   */
  async execute(message, client) {
    try {
      // Ignore bot messages and webhooks
      if (message.author.bot || message.webhookId) return;
      
      // Ignore system messages
      if (message.system) return;
      
      // Ignore DMs (we only work in guilds)
      if (!message.guild) return;
      
      // Ignore messages without content (embeds only, etc)
      if (!message.content && message.attachments.size === 0) return;
      
      // Log message (debug level)
      logger.debug(`Message from ${message.author.tag} in ${message.guild.name}/#${message.channel.name}`);
      
      // Create context object for modules
      const context = {
        message,
        guild: message.guild,
        channel: message.channel,
        author: message.author,
        member: message.member,
        content: message.content,
        client
      };
      
      // Pass message to all modules that have a handleMessage function
      for (const [moduleName, module] of client.modules) {
        try {
          // Check if module has message handler
          if (typeof module.handleMessage === 'function') {
            // Let module handle the message
            await module.handleMessage(context);
          }
        } catch (error) {
          // Log error but don't stop other modules
          logger.error(`Error in module ${moduleName} while handling message:`, error);
        }
      }
      
    } catch (error) {
      logger.error('Error in messageCreate event:', error);
    }
  }
};