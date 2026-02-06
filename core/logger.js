
/**
 * @module core/logger
 * @description Structured logging system using Winston
 * - Immutable logs (append-only)
 * - Multiple transports (console + file)
 * - Log levels based on NODE_ENV
 * - JSON formatting for production
 */

import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp', 'label'] })
);

// Console format (human-readable for development)
const consoleFormat = winston.format.combine(
  logFormat,
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, metadata }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    
    // Add metadata if exists
    if (Object.keys(metadata).length > 0) {
      log += `\n${JSON.stringify(metadata, null, 2)}`;
    }
    
    return log;
  })
);

// File format (JSON for easy parsing)
const fileFormat = winston.format.combine(
  logFormat,
  winston.format.json()
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  transports: [
    // Console transport
    new winston.transports.Console({
      format: consoleFormat
    }),
    
    // Error log file (errors only)
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/error.log'),
      level: 'error',
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    
    // Combined log file (all levels)
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/combined.log'),
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5
    })
  ]
});

/**
 * Log module action (for module-specific events)
 * @param {string} module - Module name
 * @param {string} action - Action performed
 * @param {Object} data - Additional data
 */
export const logModuleAction = (module, action, data = {}) => {
  logger.info(`[${module}] ${action}`, { module, action, ...data });
};

/**
 * Log security event (for audit trail)
 * @param {string} event - Security event type
 * @param {Object} data - Event data
 */
export const logSecurityEvent = (event, data = {}) => {
  logger.warn(`[SECURITY] ${event}`, { event, ...data });
};

/**
 * Log database operation
 * @param {string} operation - DB operation type
 * @param {Object} data - Operation data
 */
export const logDatabaseOperation = (operation, data = {}) => {
  logger.debug(`[DATABASE] ${operation}`, { operation, ...data });
};

export default logger;