/**
 * @module commands/debug
 * @description Debug command for testing command system
 */

import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import logger from '../core/logger.js';

export default {
  data: new SlashCommandBuilder()
    .setName('debug')
    .setDescription('Debug command system')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addSubcommand(subcommand =>
      subcommand
        .setName('commands')
        .setDescription('List all loaded commands')
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('ping')
        .setDescription('Test command response')
    ),
  
  async execute(interaction, client) {
    const subcommand = interaction.options.getSubcommand();
    
    if (subcommand === 'commands') {
      await interaction.deferReply({ ephemeral: true });
      
      const commands = Array.from(client.commands.keys());
      
      await interaction.editReply({
        content: `**Loaded Commands (${commands.length}):**\n\`\`\`\n${commands.join('\n')}\n\`\`\``,
        ephemeral: true
      });
    } else if (subcommand === 'ping') {
      await interaction.reply({
        content: '✅ Pong! Command system is working.',
        ephemeral: true
      });
    }
  }
};