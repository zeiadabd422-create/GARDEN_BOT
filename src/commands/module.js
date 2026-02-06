/**
 * @module commands/module
 * @description /module command - Control bot modules
 * - /module enable <module> - Enable a module
 * - /module disable <module> - Disable a module
 * - /module status <module> - Get module status
 * - /module config <module> - Show module configuration
 * 
 * Supported modules:
 * - introduce
 */

import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import logger from '../core/logger.js';
import { isAdmin } from '../core/permissions.js';

/**
 * Get module from client
 * @param {Client} client - Discord client
 * @param {string} moduleName - Module name
 * @returns {Object|null} Module or null
 */
const getModule = (client, moduleName) => {
  return client.modules.get(moduleName) || null;
};

/**
 * Create error embed
 * @param {string} message - Error message
 * @returns {EmbedBuilder} Error embed
 */
const createErrorEmbed = (message) => {
  return new EmbedBuilder()
    .setColor(0xFF0000)
    .setTitle('❌ Error')
    .setDescription(message)
    .setTimestamp();
};

/**
 * Create success embed
 * @param {string} title - Embed title
 * @param {string} description - Embed description
 * @returns {EmbedBuilder} Success embed
 */
const createSuccessEmbed = (title, description) => {
  return new EmbedBuilder()
    .setColor(0x00FF00)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
};

/**
 * Create info embed
 * @param {string} title - Embed title
 * @returns {EmbedBuilder} Info embed
 */
const createInfoEmbed = (title) => {
  return new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle(title)
    .setTimestamp();
};

/**
 * Handle /module enable subcommand
 * @param {Interaction} interaction - Discord interaction
 * @param {Client} client - Discord client
 */
const handleEnableSubcommand = async (interaction, client) => {
  logger.info('[/module enable] Handler started');
  
  const moduleName = interaction.options.getString('module');
  const guildId = interaction.guild.id;
  
  logger.info(`[/module enable] Module: ${moduleName}, Guild: ${guildId}`);
  
  // Defer reply immediately
  await interaction.deferReply({ ephemeral: true });
  logger.debug('[/module enable] Reply deferred');
  
  // Get module
  const module = getModule(client, moduleName);
  
  if (!module) {
    logger.warn(`[/module enable] Module not found: ${moduleName}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` not found.`)]
    });
    return;
  }
  
  // Check if module has enable function
  if (typeof module.enable !== 'function') {
    logger.warn(`[/module enable] Module ${moduleName} does not support enable/disable`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` does not support enable/disable.`)]
    });
    return;
  }
  
  try {
    logger.info(`[/module enable] Calling module.enable() for ${moduleName}`);
    
    // Enable module with default configuration
    const result = await module.enable(guildId);
    
    logger.debug(`[/module enable] Result: ${JSON.stringify(result)}`);
    
    if (!result.success) {
      const errors = result.errors?.join('\n') || 'Unknown error';
      logger.error(`[/module enable] Failed to enable: ${errors}`);
      
      await interaction.editReply({
        embeds: [createErrorEmbed(`Failed to enable module:\n\`\`\`\n${errors}\n\`\`\``)]
      });
      return;
    }
    
    await interaction.editReply({
      embeds: [createSuccessEmbed(
        '✅ Module Enabled',
        `Module \`${moduleName}\` has been enabled.\n\n⚠️ **Important:** You need to configure the module before it will work.\n\nUse \`/module config ${moduleName}\` to see current configuration.`
      )]
    });
    
    logger.info(`[/module enable] Module ${moduleName} enabled successfully in guild ${guildId} by ${interaction.user.tag}`);
    
  } catch (error) {
    logger.error(`[/module enable] Error enabling module ${moduleName}:`, error);
    await interaction.editReply({
      embeds: [createErrorEmbed(`An error occurred: ${error.message}`)]
    });
  }
};

/**
 * Handle /module disable subcommand
 * @param {Interaction} interaction - Discord interaction
 * @param {Client} client - Discord client
 */
const handleDisableSubcommand = async (interaction, client) => {
  logger.info('[/module disable] Handler started');
  
  const moduleName = interaction.options.getString('module');
  const guildId = interaction.guild.id;
  
  logger.info(`[/module disable] Module: ${moduleName}, Guild: ${guildId}`);
  
  // Defer reply immediately
  await interaction.deferReply({ ephemeral: true });
  logger.debug('[/module disable] Reply deferred');
  
  // Get module
  const module = getModule(client, moduleName);
  
  if (!module) {
    logger.warn(`[/module disable] Module not found: ${moduleName}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` not found.`)]
    });
    return;
  }
  
  // Check if module has disable function
  if (typeof module.disable !== 'function') {
    logger.warn(`[/module disable] Module ${moduleName} does not support enable/disable`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` does not support enable/disable.`)]
    });
    return;
  }
  
  try {
    logger.info(`[/module disable] Calling module.disable() for ${moduleName}`);
    
    // Disable module
    const result = await module.disable(guildId);
    
    logger.debug(`[/module disable] Result: ${JSON.stringify(result)}`);
    
    if (!result.success) {
      const errors = result.errors?.join('\n') || 'Unknown error';
      logger.error(`[/module disable] Failed to disable: ${errors}`);
      
      await interaction.editReply({
        embeds: [createErrorEmbed(`Failed to disable module:\n\`\`\`\n${errors}\n\`\`\``)]
      });
      return;
    }
    
    await interaction.editReply({
      embeds: [createSuccessEmbed(
        '✅ Module Disabled',
        `Module \`${moduleName}\` has been disabled.`
      )]
    });
    
    logger.info(`[/module disable] Module ${moduleName} disabled successfully in guild ${guildId} by ${interaction.user.tag}`);
    
  } catch (error) {
    logger.error(`[/module disable] Error disabling module ${moduleName}:`, error);
    await interaction.editReply({
      embeds: [createErrorEmbed(`An error occurred: ${error.message}`)]
    });
  }
};

/**
 * Handle /module status subcommand
 * @param {Interaction} interaction - Discord interaction
 * @param {Client} client - Discord client
 */
const handleStatusSubcommand = async (interaction, client) => {
  logger.info('[/module status] Handler started');
  
  const moduleName = interaction.options.getString('module');
  const guildId = interaction.guild.id;
  
  logger.info(`[/module status] Module: ${moduleName}, Guild: ${guildId}`);
  
  // Defer reply immediately
  await interaction.deferReply({ ephemeral: true });
  logger.debug('[/module status] Reply deferred');
  
  // Get module
  const module = getModule(client, moduleName);
  
  if (!module) {
    logger.warn(`[/module status] Module not found: ${moduleName}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` not found.`)]
    });
    return;
  }
  
  // Check if module has getStatus function
  if (typeof module.getStatus !== 'function') {
    logger.warn(`[/module status] Module ${moduleName} does not support status checking`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` does not support status checking.`)]
    });
    return;
  }
  
  try {
    logger.info(`[/module status] Calling module.getStatus() for ${moduleName}`);
    
    // Get module status
    const status = await module.getStatus(guildId);
    
    logger.debug(`[/module status] Status received: ${JSON.stringify(status)}`);
    
    // Create status embed
    const embed = createInfoEmbed(`📊 Module Status: ${moduleName}`);
    
    // Add fields based on status
    embed.addFields(
      { name: 'Enabled', value: status.enabled ? '✅ Yes' : '❌ No', inline: true },
      { name: 'Configured', value: status.configured ? '✅ Yes' : '❌ No', inline: true },
      { name: 'Valid', value: status.valid !== undefined ? (status.valid ? '✅ Yes' : '❌ No') : 'N/A', inline: true }
    );
    
    // Add configuration details if available
    if (status.config) {
      const configFields = [];
      
      if (status.config.channelId) {
        configFields.push(`• Channel: <#${status.config.channelId}>`);
      }
      
      if (status.config.keywordCount !== undefined) {
        configFields.push(`• Keywords: ${status.config.keywordCount}`);
      }
      
      if (status.config.roleToAdd) {
        configFields.push(`• Role to Add: <@&${status.config.roleToAdd}>`);
      }
      
      if (status.config.roleToRemove) {
        configFields.push(`• Role to Remove: <@&${status.config.roleToRemove}>`);
      }
      
      if (status.config.cooldown !== undefined) {
        configFields.push(`• Cooldown: ${status.config.cooldown}s`);
      }
      
      if (configFields.length > 0) {
        embed.addFields({
          name: 'Configuration',
          value: configFields.join('\n')
        });
      }
    }
    
    // Add errors if any
    if (status.errors && status.errors.length > 0) {
      embed.addFields({
        name: '⚠️ Configuration Errors',
        value: '```\n' + status.errors.join('\n') + '\n```'
      });
    }
    
    await interaction.editReply({
      embeds: [embed]
    });
    
    logger.info(`[/module status] Status displayed successfully for ${moduleName}`);
    
  } catch (error) {
    logger.error(`[/module status] Error getting module status ${moduleName}:`, error);
    await interaction.editReply({
      embeds: [createErrorEmbed(`An error occurred: ${error.message}`)]
    });
  }
};

/**
 * Handle /module config subcommand
 * @param {Interaction} interaction - Discord interaction
 * @param {Client} client - Discord client
 */
const handleConfigSubcommand = async (interaction, client) => {
  logger.info('[/module config] Handler started');
  
  const moduleName = interaction.options.getString('module');
  const guildId = interaction.guild.id;
  
  logger.info(`[/module config] Module: ${moduleName}, Guild: ${guildId}`);
  
  // Defer reply immediately - CRITICAL FIX
  await interaction.deferReply({ ephemeral: true });
  logger.debug('[/module config] Reply deferred');
  
  // Get module
  const module = getModule(client, moduleName);
  
  if (!module) {
    logger.warn(`[/module config] Module not found: ${moduleName}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` not found.`)]
    });
    return;
  }
  
  // Check if module has getConfig function
  if (typeof module.getConfig !== 'function') {
    logger.warn(`[/module config] Module ${moduleName} does not support configuration viewing`);
    await interaction.editReply({
      embeds: [createErrorEmbed(`Module \`${moduleName}\` does not support configuration viewing.`)]
    });
    return;
  }
  
  try {
    logger.info(`[/module config] Calling module.getConfig() for ${moduleName}`);
    
    // Get module configuration
    const config = await module.getConfig(guildId);
    
    logger.debug(`[/module config] Config received: ${config ? 'EXISTS' : 'NULL'}`);
    
    if (config) {
      logger.debug(`[/module config] Config type: ${typeof config}`);
      logger.debug(`[/module config] Config keys: ${Object.keys(config).join(', ')}`);
    }
    
    // CRITICAL FIX: Handle null config
    if (!config) {
      logger.warn(`[/module config] Module ${moduleName} is not configured yet`);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          `Module \`${moduleName}\` is not configured yet.\n\n` +
          `Use \`/module enable ${moduleName}\` to enable it with default settings, or\n` +
          `Use \`/introduce enable\` to set up the Introduce module.`
        )]
      });
      return;
    }
    
    // Create config embed
    const embed = createInfoEmbed(`⚙️ Module Configuration: ${moduleName}`);
    
    try {
      // Format configuration as JSON
      // CRITICAL FIX: Handle Map and special types
      const configToDisplay = {};
      
      for (const [key, value] of Object.entries(config)) {
        // Convert Map to Object for JSON display
        if (value instanceof Map) {
          configToDisplay[key] = Object.fromEntries(value);
        } else if (value && typeof value === 'object' && value._bsontype) {
          // Handle MongoDB ObjectId
          configToDisplay[key] = value.toString();
        } else {
          configToDisplay[key] = value;
        }
      }
      
      const configJson = JSON.stringify(configToDisplay, null, 2);
      
      logger.debug(`[/module config] JSON length: ${configJson.length}`);
      
      // Split if too long (Discord limit is 4096 characters)
      if (configJson.length > 3900) {
        embed.setDescription('```json\n' + configJson.substring(0, 3900) + '\n...\n```');
        embed.setFooter({ text: 'Configuration truncated due to length' });
        logger.debug('[/module config] Config truncated due to length');
      } else {
        embed.setDescription('```json\n' + configJson + '\n```');
      }
      
      embed.addFields({
        name: '📝 Note',
        value: 'Use `/introduce` commands for easier configuration management.\nDashboard support coming in Phase 2.'
      });
      
      await interaction.editReply({
        embeds: [embed]
      });
      
      logger.info(`[/module config] Config displayed successfully for ${moduleName}`);
      
    } catch (jsonError) {
      logger.error(`[/module config] Error formatting config as JSON:`, jsonError);
      
      // Fallback: display as text
      await interaction.editReply({
        embeds: [createErrorEmbed(
          `Configuration exists but cannot be displayed as JSON.\n\n` +
          `Error: ${jsonError.message}\n\n` +
          `Use \`/introduce status\` to view configuration summary.`
        )]
      });
    }
    
  } catch (error) {
    logger.error(`[/module config] Error getting module config ${moduleName}:`, error);
    await interaction.editReply({
      embeds: [createErrorEmbed(`An error occurred: ${error.message}`)]
    });
  }
};

/**
 * Command definition
 */
export default {
  data: new SlashCommandBuilder()
    .setName('module')
    .setDescription('Manage bot modules')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addSubcommand(subcommand =>
      subcommand
        .setName('enable')
        .setDescription('Enable a module')
        .addStringOption(option =>
          option
            .setName('module')
            .setDescription('Module to enable')
            .setRequired(true)
            .addChoices(
              { name: 'Introduce', value: 'introduce' }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('disable')
        .setDescription('Disable a module')
        .addStringOption(option =>
          option
            .setName('module')
            .setDescription('Module to disable')
            .setRequired(true)
            .addChoices(
              { name: 'Introduce', value: 'introduce' }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('status')
        .setDescription('Get module status')
        .addStringOption(option =>
          option
            .setName('module')
            .setDescription('Module to check')
            .setRequired(true)
            .addChoices(
              { name: 'Introduce', value: 'introduce' }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('config')
        .setDescription('View module configuration')
        .addStringOption(option =>
          option
            .setName('module')
            .setDescription('Module to view config')
            .setRequired(true)
            .addChoices(
              { name: 'Introduce', value: 'introduce' }
            )
        )
    ),
  
  /**
   * Execute command
   * @param {Interaction} interaction - Discord interaction
   * @param {Client} client - Discord client
   */
  async execute(interaction, client) {
    logger.info(`[/module] Command execution started by ${interaction.user.tag}`);
    
    // Permission check (Administrator only)
    if (!isAdmin(interaction.member)) {
      logger.warn(`[/module] Permission denied for ${interaction.user.tag}`);
      await interaction.reply({
        embeds: [createErrorEmbed('You need Administrator permission to use this command.')],
        ephemeral: true
      });
      return;
    }
    
    // Get subcommand
    const subcommand = interaction.options.getSubcommand();
    logger.info(`[/module] Subcommand: ${subcommand}`);
    
    // Route to appropriate handler
    try {
      switch (subcommand) {
        case 'enable':
          await handleEnableSubcommand(interaction, client);
          break;
        
        case 'disable':
          await handleDisableSubcommand(interaction, client);
          break;
        
        case 'status':
          await handleStatusSubcommand(interaction, client);
          break;
        
        case 'config':
          await handleConfigSubcommand(interaction, client);
          break;
        
        default:
          logger.error(`[/module] Unknown subcommand: ${subcommand}`);
          await interaction.reply({
            embeds: [createErrorEmbed('Unknown subcommand.')],
            ephemeral: true
          });
      }
    } catch (error) {
      logger.error(`[/module] Unhandled error in subcommand ${subcommand}:`, error);
      
      // Ensure we always respond
      try {
        if (interaction.deferred) {
          await interaction.editReply({
            embeds: [createErrorEmbed(`Critical error: ${error.message}`)]
          });
        } else if (!interaction.replied) {
          await interaction.reply({
            embeds: [createErrorEmbed(`Critical error: ${error.message}`)],
            ephemeral: true
          });
        }
      } catch (replyError) {
        logger.error('[/module] Failed to send error response:', replyError);
      }
    }
  }
};