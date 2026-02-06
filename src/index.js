/**
 * @module index
 * @description Guardian Discord Bot - Main Entry Point
 * - Dashboard-driven configuration
 * - Modular architecture
 * - Live updates without restart
 * 
 * @version 1.6.0
 */

import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readdir } from 'fs/promises';
import logger from './core/logger.js';
import { connectDatabase, disconnectDatabase } from './core/database.js';
import { loadCommands, registerCommands } from './commands/index.js';

// Load environment variables
config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Validate required environment variables
const requiredEnvVars = ['DISCORD_TOKEN', 'DISCORD_CLIENT_ID', 'MONGODB_URI'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
  logger.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
  process.exit(1);
}

// ============================================
// CLIENT INITIALIZATION
// ============================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember
  ],
  presence: {
    status: 'online',
    activities: [{
      name: 'Dashboard-Driven Protection',
      type: 3
    }]
  }
});

client.modules = new Map();
client.commands = new Map();

// ============================================
// MODULE LOADER
// ============================================

const loadModules = async () => {
  const modulesPath = join(__dirname, 'modules');
  const moduleDirs = await readdir(modulesPath, { withFileTypes: true });
  const modules = moduleDirs.filter(dirent => dirent.isDirectory());

  logger.info(`📦 Loading ${modules.length} module(s)...`);

  for (const moduleDir of modules) {
    try {
      const moduleName = moduleDir.name;
      const modulePath = join(modulesPath, moduleName, 'index.js');

      const moduleExport = await import(`file://${modulePath}`);
      const module = moduleExport.default;

      if (!module || !module.name) continue;

      if (typeof module.initialize === 'function') {
        await module.initialize(client);
      }

      client.modules.set(module.name, module);
      logger.info(`✅ Module loaded: ${module.name}`);

    } catch (error) {
      logger.error(`❌ Failed to load module ${moduleDir.name}:`, error);
    }
  }
};

// ============================================
// EVENT LOADER
// ============================================

const loadEvents = async () => {
  const eventsPath = join(__dirname, 'events');
  const eventFiles = await readdir(eventsPath);

  const events = eventFiles.filter(file => file.endsWith('.js'));

  logger.info(`📡 Loading ${events.length} event handler(s)...`);

  for (const eventFile of events) {
    try {
      const eventPath = join(eventsPath, eventFile);
      const eventExport = await import(`file://${eventPath}`);
      const event = eventExport.default;

      if (!event || !event.name || !event.execute) continue;

      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
      } else {
        client.on(event.name, (...args) => event.execute(...args, client));
      }

      logger.info(`✅ Event registered: ${event.name}`);

    } catch (error) {
      logger.error(`❌ Failed to load event ${eventFile}:`, error);
    }
  }
};

// ============================================  
// STARTUP SEQUENCE  
// ============================================  
  
/**  
 * Initialize bot  
 */  
const initialize = async () => {  
  try {  
    logger.info('🚀 Guardian Bot Starting...');  
    logger.info(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);  
    logger.info(`🎮 Version: 1.6.0 (Phase 1.5 - Final Stabilization)`);  
      
    // 1. Connect to database  
    logger.info('🔌 Connecting to MongoDB...');  
    await connectDatabase();  
      
    // 2. Initialize client.commands Map  
    client.commands = new Map();  
    logger.debug('Initialized client.commands Map');  
      
    // 3. Load commands  
    logger.info('⚙️  Loading slash commands...');  
    const commandDefinitions = await loadCommands(client);  
      
    // 4. Load events  
    await loadEvents();  
      
    // 5. Load modules  
    await loadModules();  
      
    // 6. Login to Discord  
    logger.info('🔐 Logging in to Discord...');  
    await client.login(process.env.DISCORD_TOKEN);  
      
    // 7. Register commands with Discord  
    if (commandDefinitions.length > 0) {  
      // CRITICAL: Use guild-scoped deployment in development for instant updates  
      const guildId = process.env.DISCORD_GUILD_ID || null;  
        
      await registerCommands(  
        process.env.DISCORD_TOKEN,  
        process.env.DISCORD_CLIENT_ID,  
        commandDefinitions,  
        guildId  // Pass guild ID for dev, null for production  
      );  
    }  
      
    logger.info(`✅ Bot initialization complete - ${client.commands.size} commands ready`);  
      
  } catch (error) {  
    logger.error('❌ Fatal error during initialization:', error);  
    process.exit(1);  
  }  
};
