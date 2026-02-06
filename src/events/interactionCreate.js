/**  
 * @module events/interactionCreate  
 * @description Handler for Discord 'interactionCreate' event  
 * - Routes slash commands to command handlers  
 * - Handles command execution errors safely  
 * - Logs command usage and errors  
 * - Provides user-friendly error messages  
 *   
 * SAFETY: Ensures EVERY interaction gets a response  
 */  
  
import logger from '../core/logger.js';  
  
export default {  
  name: 'interactionCreate',  
  once: false,  
    
  /**  
   * Execute interactionCreate event  
   * @param {Interaction} interaction - Discord interaction object  
   * @param {Client} client - Discord client instance  
   */  
  async execute(interaction, client) {  
    try {  
      // Handle only chat input commands (slash commands)  
      if (!interaction.isChatInputCommand()) return;  
        
      // Verify client.commands exists  
      if (!client.commands) {  
        logger.error('CRITICAL: client.commands Map not initialized');  
          
        // Safety: Always respond  
        if (!interaction.replied && !interaction.deferred) {  
          await interaction.reply({  
            content: '❌ Command system not initialized. Please contact bot administrator.',  
            ephemeral: true  
          });  
        }  
        return;  
      }  
        
      // Get command from client.commands collection  
      const command = client.commands.get(interaction.commandName);  
        
      if (!command) {  
        logger.warn(`Command not found: ${interaction.commandName} (Available: ${Array.from(client.commands.keys()).join(', ')})`);  
          
        // Safety: Always respond  
        if (!interaction.replied && !interaction.deferred) {  
          await interaction.reply({  
            content: '❌ Command not found.',  
            ephemeral: true  
          });  
        }  
        return;  
      }  
        
      // Log command execution  
      logger.info(`Executing command: /${interaction.commandName} by ${interaction.user.tag} in ${interaction.guild?.name || 'DM'}`);  
        
      // Execute command safely  
      await command.execute(interaction, client);  
        
      // CRITICAL SAFETY: Verify command sent a response  
      // This catches any command that forgot to reply/defer  
      if (!interaction.replied && !interaction.deferred) {  
        logger.error(`CRITICAL: Command /${interaction.commandName} did not send a reply or defer`);  
          
        // Send fallback response  
        try {  
          await interaction.reply({  
            content: '✅ Command executed.',  
            ephemeral: true  
          });  
        } catch (fallbackError) {  
          logger.error('Failed to send fallback response:', fallbackError);  
        }  
      }  
        
    } catch (error) {  
      // Log execution error  
      logger.error(`Error executing command ${interaction.commandName}:`, error);  
        
      // Prepare error message  
      const errorMessage = '❌ An error occurred while executing this command.';  
        
      // Send error response to user  
      try {  
        if (interaction.replied || interaction.deferred) {  
          // Command already responded, use followUp  
          await interaction.followUp({  
            content: errorMessage,  
            ephemeral: true  
          });  
        } else {  
          // Command hasn't responded yet, use reply  
          await interaction.reply({  
            content: errorMessage,  
            ephemeral: true  
          });  
        }  
      } catch (replyError) {  
        // Failed to send error message  
        logger.error('Failed to send error message to user:', replyError);  
      }  
    }  
  }  
};