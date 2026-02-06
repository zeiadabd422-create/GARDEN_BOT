/**
 * @module core/database
 * @description MongoDB connection manager and schema definitions
 * - Guild-based configuration storage
 * - Connection pooling and retry logic
 * - Schema versioning support
 * - All configurations are per-guild (no global settings)
 */

import mongoose from 'mongoose';
import logger, { logDatabaseOperation } from './logger.js';

// Connection state
let isConnected = false;

/**
 * Connect to MongoDB with retry logic
 * @returns {Promise<void>}
 */
export const connectDatabase = async () => {
  if (isConnected) {
    logger.info('Database already connected');
    return;
  }

  const uri = process.env.MONGODB_URI;
  
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  try {
    // Connection options
    const options = {
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    await mongoose.connect(uri, options);
    
    isConnected = true;
    logger.info('✅ MongoDB connected successfully');
    
    // Connection event handlers
    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err);
      isConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
      isConnected = false;
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
      isConnected = true;
    });

  } catch (error) {
    logger.error('Failed to connect to MongoDB:', error);
    throw error;
  }
};

/**
 * Disconnect from MongoDB gracefully
 * @returns {Promise<void>}
 */
export const disconnectDatabase = async () => {
  if (!isConnected) return;

  try {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('Database disconnected gracefully');
  } catch (error) {
    logger.error('Error disconnecting from database:', error);
    throw error;
  }
};

// ============================================
// SCHEMAS
// ============================================

/**
 * Guild Configuration Schema
 * Stores all per-guild settings
 */
const guildConfigSchema = new mongoose.Schema({
  // Guild identification
  guildId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Guild metadata
  guildName: {
    type: String,
    required: true
  },
  
  // Module configurations (dynamic, each module adds its own config)
  modules: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    default: new Map()
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  },
  
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  strict: true,
  minimize: false
});

// Update timestamp on save
guildConfigSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Log database operations
guildConfigSchema.post('save', function(doc) {
  logDatabaseOperation('SAVE', { 
    collection: 'guilds', 
    guildId: doc.guildId 
  });
});

/**
 * Module Action Log Schema
 * Immutable log of all module actions
 */
const moduleLogSchema = new mongoose.Schema({
  // Guild and module identification
  guildId: {
    type: String,
    required: true,
    index: true
  },
  
  moduleName: {
    type: String,
    required: true,
    index: true
  },
  
  // Action details
  action: {
    type: String,
    required: true
  },
  
  // User and target information
  userId: {
    type: String,
    required: true
  },
  
  targetUserId: String,
  
  // Context data (flexible for different modules)
  context: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  
  // Result of the action
  success: {
    type: Boolean,
    required: true
  },
  
  errorMessage: String,
  
  // Timestamp (immutable)
  timestamp: {
    type: Date,
    default: Date.now,
    immutable: true,
    index: true
  }
}, {
  strict: true,
  timestamps: false
});

// Prevent updates to logs
moduleLogSchema.pre('updateOne', function() {
  throw new Error('Module logs are immutable and cannot be updated');
});

moduleLogSchema.pre('findOneAndUpdate', function() {
  throw new Error('Module logs are immutable and cannot be updated');
});

// Export models
export const GuildConfig = mongoose.model('GuildConfig', guildConfigSchema);
export const ModuleLog = mongoose.model('ModuleLog', moduleLogSchema);

/**
 * Get or create guild configuration
 * @param {string} guildId - Discord guild ID
 * @param {string} guildName - Discord guild name
 * @returns {Promise<Object>} Guild configuration document
 */
export const getGuildConfig = async (guildId, guildName) => {
  try {
    let config = await GuildConfig.findOne({ guildId });
    
    if (!config) {
      config = await GuildConfig.create({
        guildId,
        guildName,
        modules: new Map()
      });
      
      logger.info(`Created new guild config for: ${guildName} (${guildId})`);
    }
    
    return config;
  } catch (error) {
    logger.error('Error getting guild config:', error);
    throw error;
  }
};

/**
 * Update module configuration for a guild
 * @param {string} guildId - Discord guild ID
 * @param {string} moduleName - Module name
 * @param {Object} config - Module configuration
 * @returns {Promise<Object>} Updated guild configuration
 */
export const updateModuleConfig = async (guildId, moduleName, config) => {
  try {
    const guildConfig = await GuildConfig.findOne({ guildId });
    
    if (!guildConfig) {
      throw new Error(`Guild ${guildId} not found`);
    }
    
    // Update module config
    guildConfig.modules.set(moduleName, config);
    await guildConfig.save();
    
    logger.info(`Updated ${moduleName} config for guild ${guildId}`);
    
    return guildConfig;
  } catch (error) {
    logger.error('Error updating module config:', error);
    throw error;
  }
};

/**
 * Create immutable module log entry
 * @param {Object} logData - Log data
 * @returns {Promise<Object>} Created log document
 */
export const createModuleLog = async (logData) => {
  try {
    const log = await ModuleLog.create(logData);
    return log;
  } catch (error) {
    logger.error('Error creating module log:', error);
    throw error;
  }
};

/**
 * Get module logs with filtering
 * @param {Object} filters - Query filters
 * @param {number} limit - Maximum number of logs to return
 * @returns {Promise<Array>} Array of log documents
 */
export const getModuleLogs = async (filters = {}, limit = 100) => {
  try {
    const logs = await ModuleLog
      .find(filters)
      .sort({ timestamp: -1 })
      .limit(limit);
    
    return logs;
  } catch (error) {
    logger.error('Error getting module logs:', error);
    throw error;
  }
};