/**  
 * @module commands/index  
 * @description Slash Command System - Main Manager  
 * - Dynamic command loading (including subdirectories)  
 * - Command registration with Discord (forced overwrite)  
 * - Command routing and execution  
 *   
 * DEPLOYMENT STRATEGY:  
 * - Uses PUT to completely replace all commands  
 * - Clears old commands automatically  
 * - Guild-scoped for development (instant updates)  
 * - Global for production (1-hour cache)  
 */  
  
import { REST, Routes } from 'discord.js';  
import { fileURLToPath } from 'url';  
import { dirname, join } from 'path';  
import { readdir, stat } from 'fs/promises';  
import logger from '../core/logger.js';  
  
const __filename = fileURLToPath(import.meta.url);  
const __dirname = dirname(__filename);  
  
/**  
 * Recursively load commands from directory  
 */  
const loadCommandsFromDirectory = async (dirPath, commandsMap) => {  
  const commandDefinitions = [];  
    
  try {  
    const items = await readdir(dirPath, { withFileTypes: true });  
      
    for (const item of items) {  
      const itemPath = join(dirPath, item.name);  
        
      if (item.isDirectory()) {  
        const indexPath = join(itemPath, 'index.js');  
          
        try {  
          const stats = await stat(indexPath);  
          if (stats.isFile()) {  
            const commandModule = await import(`file://${indexPath}`);  
            const command = commandModule.default;  
              
            if (command && command.data && command.execute) {  
              commandsMap.set(command.data.name, command);  
              commandDefinitions.push(command.data.toJSON());  
              logger.info(`✅ Command loaded: /${command.data.name} (from ${item.name}/)`);  
            } else {  
              logger.warn(`⚠️  Command in ${item.name}/ missing required exports`);  
            }  
          }  
        } catch (error) {  
          // No index.js, skip  
        }  
      } else if (item.isFile() && item.name.endsWith('.js') && item.name !== 'index.js') {  
        try {  
          const commandModule = await import(`file://${itemPath}`);  
          const command = commandModule.default;  
            
          if (command && command.data && command.execute) {  
            commandsMap.set(command.data.name, command);  
            commandDefinitions.push(command.data.toJSON());  
            logger.info(`✅ Command loaded: /${command.data.name}`);  
          } else {  
            logger.warn(`⚠️  Command ${item.name} missing required exports`);  
          }  
        } catch (error) {  
          logger.error(`❌ Failed to load command ${item.name}:`, error);  
        }  
      }  
    }  
  } catch (error) {  
    logger.error(`Error loading commands from ${dirPath}:`, error);  
  }  
    
  return commandDefinitions;  
};  
  
/**  
 * Load all command files  
 */  
export const loadCommands = async (client) => {  
  try {  
    const commandsPath = __dirname;  
      
    logger.info('⚙️  Loading commands...');  
      
    if (!client.commands) {  
      client.commands = new Map();  
    }  
      
    const commandDefinitions = await loadCommandsFromDirectory(commandsPath, client.commands);  
      
    logger.info(`✅ Commands loaded: ${client.commands.size}`);  
    logger.debug(`Loaded commands: ${Array.from(client.commands.keys()).join(', ')}`);  
      
    return commandDefinitions;  
      
  } catch (error) {  
    logger.error('Failed to load commands:', error);  
    throw error;  
  }  
};  
  
/**  
 * Register commands with Discord  
 *   
 * CRITICAL: Uses PUT to completely replace commands  
 * - Removes old commands automatically  
 * - No manual clearing needed  
 * - Guild-scoped for dev (instant), global for production  
 */  
export const registerCommands = async (token, clientId, commandDefinitions, guildId = null) => {  
  try {  
    logger.info('🔄 Registering slash commands with Discord...');  
    logger.info(`📝 Commands to register: ${commandDefinitions.length}`);  
      
    if (guildId) {  
      logger.info(`🎯 Target: Guild ${guildId} (development mode - instant updates)`);  
    } else {  
      logger.info(`🌍 Target: Global (production mode - 1 hour cache)`);  
    }  
      
    const rest = new REST({ version: '10' }).setToken(token);  
      
    let data;  
      
    if (guildId) {  
      // DEVELOPMENT: Guild-scoped (instant updates, no cache)  
      data = await rest.put(  
        Routes.applicationGuildCommands(clientId, guildId),  
        { body: commandDefinitions }  
      );  
    } else {  
      // PRODUCTION: Global (1-hour cache)  
      data = await rest.put(  
        Routes.applicationCommands(clientId),  
        { body: commandDefinitions }  
      );  
    }  
      
    logger.info(`✅ Successfully registered ${data.length} slash command(s)`);  
    logger.info(`📋 Registered commands: ${data.map(cmd => cmd.name).join(', ')}`);  
      
    if (data.length !== commandDefinitions.length) {  
      logger.warn(`⚠️  Mismatch: Expected ${commandDefinitions.length}, got ${data.length}`);  
    }  
      
    if (!guildId) {  
      logger.info('⏳ Note: Global commands may take up to 1 hour to update');  
      logger.info('💡 Tip: Use DISCORD_GUILD_ID in .env for instant dev updates');  
    }  
      
  } catch (error) {  
    logger.error('Failed to register commands:', error);  
    throw error;  
  }  
};  
  
/**  
 * Clear all commands (utility function)  
 * Use this to manually clear commands if needed  
 */  
export const clearCommands = async (token, clientId, guildId = null) => {  
  try {  
    logger.info('🗑️  Clearing all commands...');  
      
    const rest = new REST({ version: '10' }).setToken(token);  
      
    if (guildId) {  
      await rest.put(  
        Routes.applicationGuildCommands(clientId, guildId),  
        { body: [] }  
      );  
      logger.info(`✅ Cleared guild commands for ${guildId}`);  
    } else {  
      await rest.put(  
        Routes.applicationCommands(clientId),  
        { body: [] }  
      );  
      logger.info('✅ Cleared global commands');  
    }  
      
  } catch (error) {  
    logger.error('Failed to clear commands:', error);  
    throw error;  
  }  
};  
  
/**  
 * Get command by name  
 */  
export const getCommand = (client, commandName) => {  
  if (!client.commands) {  
    logger.error('client.commands Map not initialized');  
    return null;  
  }  
    
  return client.commands.get(commandName) || null;  
};  
  
/**  
 * Execute command  
 */  
export const executeCommand = async (interaction, client) => {  
  if (!client.commands) {  
    logger.error('client.commands Map not initialized');  
      
    if (!interaction.replied && !interaction.deferred) {  
      await interaction.reply({  
        content: '❌ Command system not initialized.',  
        ephemeral: true  
      });  
    }  
    return;  
  }  
    
  const command = client.commands.get(interaction.commandName);  
    
  if (!command) {  
    logger.warn(`Command not found: ${interaction.commandName}`);  
      
    if (!interaction.replied && !interaction.deferred) {  
      await interaction.reply({  
        content: '❌ Unknown command.',  
        ephemeral: true  
      });  
    }  
    return;  
  }  
    
  try {  
    logger.info(`Command executed: /${interaction.commandName} by ${interaction.user.tag} in ${interaction.guild?.name || 'DM'}`);  
      
    await command.execute(interaction, client);  
      
    // Safety check  
    if (!interaction.replied && !interaction.deferred) {  
      logger.error(`CRITICAL: Command /${interaction.commandName} did not respond`);  
      await interaction.reply({  
        content: '✅ Done.',  
        ephemeral: true  
      });  
    }  
      
  } catch (error) {  
    logger.error(`Error executing command ${interaction.commandName}:`, error);  
      
    const errorMessage = '❌ There was an error executing this command.';  
      
    try {  
      if (interaction.replied || interaction.deferred) {  
        await interaction.followUp({  
          content: errorMessage,  
          ephemeral: true  
        });  
      } else {  
        await interaction.reply({  
          content: errorMessage,  
          ephemeral: true  
        });  
      }  
    } catch (replyError) {  
      logger.error('Failed to send error response:', replyError);  
    }  
  }  
};  
  
/**  
 * Get all loaded commands  
 */  
export const getAllCommands = (client) => {  
  return client.commands || new Map();  
};