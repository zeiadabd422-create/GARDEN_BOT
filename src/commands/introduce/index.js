/**  
 * @module commands/introduce/index  
 * @description /introduce command - Complete module configuration  
 *   
 * ARCHITECTURE PRINCIPLES:  
 * - Single defer at top level (no double-acknowledge)  
 * - All handlers use editReply (never reply after defer)  
 * - Every execution path guarantees a response  
 * - Configuration-first design (dashboard-ready)  
 * - All settings editable from dashboard + slash commands  
 * - Instant apply without restart  
 *   
 * SAFETY FEATURES:  
 * - Null-safe array operations (??= [] guards)  
 * - Command-level response guarantees  
 * - Race condition protection  
 *   
 * CONFIGURATION STRUCTURE (Dashboard-Ready):  
 * All fields stored in flexible DB structure for dual control:  
 * - Channels, roles, keywords, cooldowns  
 * - Embed configurations (title, description, color, images, footer)  
 * - Messages and templates  
 * - All editable from both slash commands and dashboard  
 */  
  
import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } from 'discord.js';  
import logger from '../../core/logger.js';  
import { isAdmin } from '../../core/permissions.js';  
  
/**  
 * Get introduce module from client  
 * @param {Client} client - Discord client  
 * @returns {Object|null} Introduce module or null  
 */  
const getIntroduceModule = (client) => {  
  return client.modules.get('introduce') || null;  
};  
  
/**  
 * Create error embed  
 * @param {string} message - Error message  
 * @returns {EmbedBuilder}  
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
 * @param {string} title - Title  
 * @param {string} description - Description  
 * @returns {EmbedBuilder}  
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
 * @param {string} title - Title  
 * @returns {EmbedBuilder}  
 */  
const createInfoEmbed = (title) => {  
  return new EmbedBuilder()  
    .setColor(0x3498DB)  
    .setTitle(title)  
    .setTimestamp();  
};  
  
/**  
 * Handle /introduce enable  
 * Enables module and checks configuration completeness  
 */  
const handleEnable = async (interaction, client) => {  
  logger.info('[/introduce enable] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    logger.debug('[/introduce enable] Calling module.enable()');  
      
    const result = await module.enable(guildId);  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      logger.error(`[/introduce enable] Failed: ${errors}`);  
        
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to enable module:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    logger.debug('[/introduce enable] Getting status to check completeness');  
      
    const status = await module.getStatus(guildId);  
      
    const embed = createSuccessEmbed(  
      '✅ Introduce Module Enabled',  
      'Module has been enabled with default settings.'  
    );  
      
    // Check if configuration is complete  
    const missingConfig = [];  
      
    if (!status.config?.channelId) {  
      missingConfig.push('• Channel (use `/introduce set-channel`)');  
    }  
      
    if (!status.config?.requiredKeywords || status.config.requiredKeywords.length === 0) {  
      missingConfig.push('• Keywords (use `/introduce add-keyword`)');  
    }  
      
    if (!status.config?.roleToAdd) {  
      missingConfig.push('• Role to add (use `/introduce set-role-add`)');  
    }  
      
    if (missingConfig.length > 0) {  
      embed.addFields({  
        name: '⚠️ Configuration Required',  
        value: 'The following settings are required before the module will work:\n\n' + missingConfig.join('\n')  
      });  
    } else {  
      embed.addFields({  
        name: '✅ Configuration Complete',  
        value: 'Module is ready to use! Check status with `/introduce status`'  
      });  
    }  
      
    embed.addFields({  
      name: '📝 Next Steps',  
      value: '• View status: `/introduce status`\n• View config: `/introduce view-config`'  
    });  
      
    await interaction.editReply({ embeds: [embed] });  
    logger.info('[/introduce enable] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce enable] Unhandled error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce disable  
 */  
const handleDisable = async (interaction, client) => {  
  logger.info('[/introduce disable] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    const result = await module.disable(guildId);  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to disable module:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Introduce Module Disabled',  
        'Module has been disabled. Configuration is preserved.'  
      )]  
    });  
      
    logger.info('[/introduce disable] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce disable] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce status  
 */  
const handleStatus = async (interaction, client) => {  
  logger.info('[/introduce status] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    const status = await module.getStatus(guildId);  
      
    const embed = createInfoEmbed('📊 Introduce Module Status');  
      
    embed.addFields(  
      { name: 'Status', value: status.enabled ? '✅ Enabled' : '❌ Disabled', inline: true },  
      { name: 'Configured', value: status.configured ? '✅ Yes' : '❌ No', inline: true },  
      { name: 'Valid', value: status.valid !== undefined ? (status.valid ? '✅ Yes' : '⚠️ Issues') : 'N/A', inline: true }  
    );  
      
    if (status.config) {  
      const configFields = [];  
        
      if (status.config.channelId) {  
        configFields.push(`**Channel:** <#${status.config.channelId}>`);  
      } else {  
        configFields.push('**Channel:** ⚠️ Not set');  
      }  
        
      configFields.push(`**Keywords:** ${status.config.keywordCount || 0}`);  
        
      if (status.config.roleToAdd) {  
        configFields.push(`**Role to Add:** <@&${status.config.roleToAdd}>`);  
      } else {  
        configFields.push('**Role to Add:** ⚠️ Not set');  
      }  
        
      if (status.config.roleToRemove) {  
        configFields.push(`**Role to Remove:** <@&${status.config.roleToRemove}>`);  
      } else {  
        configFields.push('**Role to Remove:** None');  
      }  
        
      configFields.push(`**Cooldown:** ${status.config.cooldown || 60}s`);  
        
      embed.addFields({  
        name: 'Configuration',  
        value: configFields.join('\n')  
      });  
    }  
      
    if (status.errors && status.errors.length > 0) {  
      embed.addFields({  
        name: '⚠️ Issues',  
        value: '```\n' + status.errors.join('\n') + '\n```'  
      });  
    }  
      
    if (!status.valid || !status.configured) {  
      embed.addFields({  
        name: '📝 Setup Required',  
        value: 'Use configuration commands to complete setup:\n' +  
               '• `/introduce set-channel`\n' +  
               '• `/introduce add-keyword`\n' +  
               '• `/introduce set-role-add`'  
      });  
    }  
      
    await interaction.editReply({ embeds: [embed] });  
    logger.info('[/introduce status] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce status] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce view-config  
 */  
const handleViewConfig = async (interaction, client) => {  
  logger.info('[/introduce view-config] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    const config = await module.getConfig(guildId);  
      
    if (!config) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed(  
          'Module is not configured yet.\n\n' +  
          'Use `/introduce enable` to enable the module first.'  
        )]  
      });  
      return;  
    }  
      
    const embed = createInfoEmbed('⚙️ Current Configuration');  
      
    // SAFETY: Ensure array exists before accessing  
    config.requiredKeywords ??= [];  
      
    const configText = [  
      `**Enabled:** ${config.enabled ? 'Yes' : 'No'}`,  
      `**Channel:** ${config.channelId ? `<#${config.channelId}>` : 'Not set'}`,  
      `**Keywords:** ${config.requiredKeywords.length}`,  
      config.requiredKeywords.length > 0 ? `  └─ ${config.requiredKeywords.map(k => `\`${k}\``).join(', ')}` : '',  
      `**Role to Add:** ${config.roleToAdd ? `<@&${config.roleToAdd}>` : 'Not set'}`,  
      `**Role to Remove:** ${config.roleToRemove ? `<@&${config.roleToRemove}>` : 'None'}`,  
      `**Cooldown:** ${config.cooldown}s`,  
      `**Min Message Length:** ${config.minMessageLength}`,  
      `**Max Message Length:** ${config.maxMessageLength}`,  
      `**Case Sensitive:** ${config.caseSensitive ? 'Yes' : 'No'}`,  
      `**Require All Keywords:** ${config.requireAllKeywords ? 'Yes' : 'No'}`,  
      `**Send Confirmation:** ${config.sendConfirmation ? 'Yes' : 'No'}`,  
      `**Delete Message:** ${config.deleteMessage ? 'Yes' : 'No'}`  
    ].filter(Boolean).join('\n');  
      
    embed.setDescription(configText);  
      
    await interaction.editReply({ embeds: [embed] });  
    logger.info('[/introduce view-config] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce view-config] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce set-channel  
 */  
const handleSetChannel = async (interaction, client) => {  
  logger.info('[/introduce set-channel] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const channel = interaction.options.getChannel('channel');  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      channelId: channel.id  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to update channel:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Channel Updated',  
        `Monitoring channel set to <#${channel.id}>`  
      )]  
    });  
      
    logger.info('[/introduce set-channel] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce set-channel] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce add-keyword  
 */  
const handleAddKeyword = async (interaction, client) => {  
  logger.info('[/introduce add-keyword] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const keyword = interaction.options.getString('keyword').trim();  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    // SAFETY: Ensure array exists before operations  
    currentConfig.requiredKeywords ??= [];  
      
    if (currentConfig.requiredKeywords.includes(keyword)) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Keyword \`${keyword}\` already exists.`)]  
      });  
      return;  
    }  
      
    const updatedKeywords = [...currentConfig.requiredKeywords, keyword];  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      requiredKeywords: updatedKeywords  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to add keyword:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Keyword Added',  
        `Added keyword: \`${keyword}\`\n\nTotal keywords: ${updatedKeywords.length}`  
      )]  
    });  
      
    logger.info('[/introduce add-keyword] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce add-keyword] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce remove-keyword  
 */  
const handleRemoveKeyword = async (interaction, client) => {  
  logger.info('[/introduce remove-keyword] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const keyword = interaction.options.getString('keyword').trim();  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    // SAFETY: Ensure array exists before operations  
    currentConfig.requiredKeywords ??= [];  
      
    if (!currentConfig.requiredKeywords.includes(keyword)) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Keyword \`${keyword}\` not found.`)]  
      });  
      return;  
    }  
      
    const updatedKeywords = currentConfig.requiredKeywords.filter(kw => kw !== keyword);  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      requiredKeywords: updatedKeywords  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to remove keyword:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Keyword Removed',  
        `Removed keyword: \`${keyword}\`\n\nRemaining keywords: ${updatedKeywords.length}`  
      )]  
    });  
      
    logger.info('[/introduce remove-keyword] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce remove-keyword] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce list-keywords  
 */  
const handleListKeywords = async (interaction, client) => {  
  logger.info('[/introduce list-keywords] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    // SAFETY: Ensure array exists before operations  
    currentConfig.requiredKeywords ??= [];  
      
    const keywords = currentConfig.requiredKeywords;  
      
    if (keywords.length === 0) {  
      await interaction.editReply({  
        embeds: [createInfoEmbed('📝 Keywords List')  
          .setDescription('No keywords configured.\n\nUse `/introduce add-keyword` to add keywords.')]  
      });  
      return;  
    }  
      
    const embed = createInfoEmbed('📝 Keywords List');  
    embed.setDescription(`Total: ${keywords.length} keyword(s)`);  
      
    const keywordList = keywords.map((kw, index) => `${index + 1}. \`${kw}\``).join('\n');  
      
    embed.addFields({  
      name: 'Required Keywords',  
      value: keywordList  
    });  
      
    await interaction.editReply({ embeds: [embed] });  
    logger.info('[/introduce list-keywords] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce list-keywords] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce clear-keywords  
 */  
const handleClearKeywords = async (interaction, client) => {  
  logger.info('[/introduce clear-keywords] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      requiredKeywords: []  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to clear keywords:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Keywords Cleared',  
        'All keywords have been removed.'  
      )]  
    });  
      
    logger.info('[/introduce clear-keywords] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce clear-keywords] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce set-role-add  
 */  
const handleSetRoleAdd = async (interaction, client) => {  
  logger.info('[/introduce set-role-add] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const role = interaction.options.getRole('role');  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      roleToAdd: role.id  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to update role:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Role Updated',  
        `Role to add set to <@&${role.id}>`  
      )]  
    });  
      
    logger.info('[/introduce set-role-add] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce set-role-add] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce set-role-remove  
 */  
const handleSetRoleRemove = async (interaction, client) => {  
  logger.info('[/introduce set-role-remove] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const role = interaction.options.getRole('role');  
    
  try {  
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      roleToRemove: role.id  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to update role:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Role Updated',  
        `Role to remove set to <@&${role.id}>`  
      )]  
    });  
      
    logger.info('[/introduce set-role-remove] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce set-role-remove] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Handle /introduce set-cooldown  
 */  
const handleSetCooldown = async (interaction, client) => {  
  logger.info('[/introduce set-cooldown] Handler started');  
    
  const module = getIntroduceModule(client);  
  const guildId = interaction.guild.id;  
  const cooldown = interaction.options.getInteger('seconds');  
    
  try {  
    if (cooldown < 0 || cooldown > 3600) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Cooldown must be between 0 and 3600 seconds (1 hour).')]  
      });  
      return;  
    }  
      
    const currentConfig = await module.getConfig(guildId);  
      
    if (!currentConfig) {  
      await interaction.editReply({  
        embeds: [createErrorEmbed('Module is not enabled. Use `/introduce enable` first.')]  
      });  
      return;  
    }  
      
    const result = await module.updateConfig(guildId, {  
      ...currentConfig,  
      cooldown: cooldown  
    });  
      
    if (!result.success) {  
      const errors = result.errors?.join('\n') || 'Unknown error';  
      await interaction.editReply({  
        embeds: [createErrorEmbed(`Failed to update cooldown:\n\`\`\`\n${errors}\n\`\`\``)]  
      });  
      return;  
    }  
      
    await interaction.editReply({  
      embeds: [createSuccessEmbed(  
        '✅ Cooldown Updated',  
        `Cooldown set to ${cooldown} second(s)`  
      )]  
    });  
      
    logger.info('[/introduce set-cooldown] Completed successfully');  
      
  } catch (error) {  
    logger.error('[/introduce set-cooldown] Error:', error);  
    await interaction.editReply({  
      embeds: [createErrorEmbed(`Error: ${error.message}`)]  
    });  
  }  
};  
  
/**  
 * Command definition  
 */  
export default {  
  data: new SlashCommandBuilder()  
    .setName('introduce')  
    .setDescription('Configure the Introduce module')  
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)  
    .setDMPermission(false)  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('enable')  
        .setDescription('Enable the Introduce module')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('disable')  
        .setDescription('Disable the Introduce module')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('status')  
        .setDescription('View module status and configuration')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('view-config')  
        .setDescription('View detailed configuration')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('set-channel')  
        .setDescription('Set the channel to monitor')  
        .addChannelOption(option =>  
          option  
            .setName('channel')  
            .setDescription('Channel to monitor for introductions')  
            .addChannelTypes(ChannelType.GuildText)  
            .setRequired(true)  
        )  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('add-keyword')  
        .setDescription('Add a required keyword')  
        .addStringOption(option =>  
          option  
            .setName('keyword')  
            .setDescription('Keyword to add')  
            .setRequired(true)  
            .setMaxLength(100)  
        )  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('remove-keyword')  
        .setDescription('Remove a keyword')  
        .addStringOption(option =>  
          option  
            .setName('keyword')  
            .setDescription('Keyword to remove')  
            .setRequired(true)  
        )  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('list-keywords')  
        .setDescription('List all configured keywords')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('clear-keywords')  
        .setDescription('Clear all keywords')  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('set-role-add')  
        .setDescription('Set role to add when verified')  
        .addRoleOption(option =>  
          option  
            .setName('role')  
            .setDescription('Role to add')  
            .setRequired(true)  
        )  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('set-role-remove')  
        .setDescription('Set role to remove when verified')  
        .addRoleOption(option =>  
          option  
            .setName('role')  
            .setDescription('Role to remove')  
            .setRequired(true)  
        )  
    )  
    .addSubcommand(subcommand =>  
      subcommand  
        .setName('set-cooldown')  
        .setDescription('Set cooldown duration in seconds')  
        .addIntegerOption(option =>  
          option  
            .setName('seconds')  
            .setDescription('Cooldown in seconds (0-3600)')  
            .setRequired(true)  
            .setMinValue(0)  
            .setMaxValue(3600)  
        )  
    ),  
    
  /**  
   * Execute command  
   *   
   * ARCHITECTURE NOTE:  
   * - Defer happens ONCE at top level (prevents double-acknowledge)  
   * - All handlers use editReply (command-level response guarantee)  
   * - Response verification relies on command completion, not post-execute checks  
   * - This design prevents race conditions in Discord's interaction system  
   */  
  async execute(interaction, client) {  
    // CRITICAL: Defer IMMEDIATELY before ANY async work  
    await interaction.deferReply({ ephemeral: true });  
      
    logger.info(`[/introduce] Command started by ${interaction.user.tag}`);  
      
    try {  
      // Permission check  
      if (!isAdmin(interaction.member)) {  
        logger.warn(`[/introduce] Permission denied for ${interaction.user.tag}`);  
        await interaction.editReply({  
          embeds: [createErrorEmbed('You need Administrator permission to use this command.')]  
        });  
        return;  
      }  
        
      // Check if module exists  
      const module = getIntroduceModule(client);  
      if (!module) {  
        logger.error('[/introduce] Module not loaded');  
        await interaction.editReply({  
          embeds: [createErrorEmbed('Introduce module not loaded.')]  
        });  
        return;  
      }  
        
      // Get subcommand  
      const subcommand = interaction.options.getSubcommand();  
      logger.info(`[/introduce] Subcommand: ${subcommand}`);  
        
      // Route to handler  
      // SAFETY: All handlers guarantee editReply call (command-level guarantee)  
      switch (subcommand) {  
        case 'enable':  
          await handleEnable(interaction, client);  
          break;  
        case 'disable':  
          await handleDisable(interaction, client);  
          break;  
        case 'status':  
          await handleStatus(interaction, client);  
          break;  
        case 'view-config':  
          await handleViewConfig(interaction, client);  
          break;  
        case 'set-channel':  
          await handleSetChannel(interaction, client);  
          break;  
        case 'add-keyword':  
          await handleAddKeyword(interaction, client);  
          break;  
        case 'remove-keyword':  
          await handleRemoveKeyword(interaction, client);  
          break;  
        case 'list-keywords':  
          await handleListKeywords(interaction, client);  
          break;  
        case 'clear-keywords':  
          await handleClearKeywords(interaction, client);  
          break;  
        case 'set-role-add':  
          await handleSetRoleAdd(interaction, client);  
          break;  
        case 'set-role-remove':  
          await handleSetRoleRemove(interaction, client);  
          break;  
        case 'set-cooldown':  
          await handleSetCooldown(interaction, client);  
          break;  
        default:  
          logger.error(`[/introduce] Unknown subcommand: ${subcommand}`);  
          await interaction.editReply({  
            embeds: [createErrorEmbed('Unknown subcommand.')]  
          });  
      }  
        
      // NOTE: No post-execute response verification here  
      // Response guarantee is at command/handler level, not post-execution check  
      // This prevents race conditions where check happens before editReply resolves  
        
    } catch (error) {  
      logger.error('[/introduce] Critical error in execute():', error);  
        
      // Final safety net  
      try {  
        await interaction.editReply({  
          embeds: [createErrorEmbed(`Critical error: ${error.message}`)]  
        });  
      } catch (replyError) {  
        logger.error('[/introduce] Failed to send error response:', replyError);  
      }  
    }  
  }  
};