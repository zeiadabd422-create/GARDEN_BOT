/**  
 * @module modules/introduce/config.schema  
 * @description Configuration schema and validation for Introduce module  
 *   
 * VALIDATION STRATEGY (FINAL):  
 * - Schema validation: Types, structure, ranges only  
 * - Runtime validation: Completeness checks in handleMessage()  
 * - Enable is ALWAYS allowed (no blocking)  
 */  
  
/**  
 * Default configuration for Introduce module  
 */  
export const defaultConfig = {  
  enabled: false,  
  channelId: null,  
  requiredKeywords: [],  
  roleToAdd: null,  
  roleToRemove: null,  
  cooldown: 60,  
  minMessageLength: 10,  
  maxMessageLength: 2000,  
  caseSensitive: false,  
  requireAllKeywords: false,  
  sendConfirmation: false,  
  confirmationMessage: 'Welcome! You have been verified.',  
  deleteMessage: false,  
  logVerifications: true  
};  
  
/**  
 * Validate configuration object  
 *   
 * CRITICAL: Only validates structure/types, NOT completeness  
 * Completeness is checked at runtime in handleMessage()  
 *   
 * @param {Object} config - Configuration to validate  
 * @returns {Object} { valid: boolean, errors: Array<string> }  
 */  
export const validateConfig = (config) => {  
  const errors = [];  
    
  // === TYPE VALIDATIONS ONLY ===  
    
  if (typeof config.enabled !== 'boolean') {  
    errors.push('enabled must be a boolean');  
  }  
    
  if (config.channelId !== null && typeof config.channelId !== 'string') {  
    errors.push('channelId must be a string or null');  
  }  
    
  if (!Array.isArray(config.requiredKeywords)) {  
    errors.push('requiredKeywords must be an array');  
  } else {  
    config.requiredKeywords.forEach((keyword, index) => {  
      if (typeof keyword !== 'string') {  
        errors.push(`Keyword at index ${index} must be a string`);  
      } else if (keyword.trim().length === 0) {  
        errors.push(`Keyword at index ${index} cannot be empty`);  
      }  
    });  
  }  
    
  if (config.roleToAdd !== null && typeof config.roleToAdd !== 'string') {  
    errors.push('roleToAdd must be a string or null');  
  }  
    
  if (config.roleToRemove !== null && typeof config.roleToRemove !== 'string') {  
    errors.push('roleToRemove must be a string or null');  
  }  
    
  if (typeof config.cooldown !== 'number' || config.cooldown < 0) {  
    errors.push('cooldown must be a positive number');  
  }  
    
  if (typeof config.minMessageLength !== 'number' || config.minMessageLength < 0) {  
    errors.push('minMessageLength must be a positive number');  
  }  
    
  if (typeof config.maxMessageLength !== 'number' || config.maxMessageLength < 1) {  
    errors.push('maxMessageLength must be greater than 0');  
  }  
    
  if (config.minMessageLength > config.maxMessageLength) {  
    errors.push('minMessageLength cannot be greater than maxMessageLength');  
  }  
    
  const booleanFields = [  
    'caseSensitive',  
    'requireAllKeywords',  
    'sendConfirmation',  
    'deleteMessage',  
    'logVerifications'  
  ];  
    
  booleanFields.forEach(field => {  
    if (typeof config[field] !== 'boolean') {  
      errors.push(`${field} must be a boolean`);  
    }  
  });  
    
  if (config.sendConfirmation) {  
    if (typeof config.confirmationMessage !== 'string') {  
      errors.push('confirmationMessage must be a string');  
    } else if (config.confirmationMessage.trim().length === 0) {  
      errors.push('confirmationMessage cannot be empty when sendConfirmation is true');  
    }  
  }  
    
  // CRITICAL: NO completeness validation here  
  // Runtime validation happens in handleMessage()  
    
  return {  
    valid: errors.length === 0,  
    errors  
  };  
};  
  
/**  
 * Sanitize and normalize configuration  
 * @param {Object} config - Raw configuration  
 * @returns {Object} Sanitized configuration  
 */  
export const sanitizeConfig = (config) => {  
  return {  
    enabled: Boolean(config.enabled),  
    channelId: config.channelId ? String(config.channelId).trim() : null,  
    requiredKeywords: Array.isArray(config.requiredKeywords)  
      ? config.requiredKeywords.map(kw => String(kw).trim()).filter(kw => kw.length > 0)  
      : [],  
    roleToAdd: config.roleToAdd ? String(config.roleToAdd).trim() : null,  
    roleToRemove: config.roleToRemove ? String(config.roleToRemove).trim() : null,  
    cooldown: Math.max(0, parseInt(config.cooldown) || 60),  
    minMessageLength: Math.max(0, parseInt(config.minMessageLength) || 10),  
    maxMessageLength: Math.max(1, parseInt(config.maxMessageLength) || 2000),  
    caseSensitive: Boolean(config.caseSensitive),  
    requireAllKeywords: Boolean(config.requireAllKeywords),  
    sendConfirmation: Boolean(config.sendConfirmation),  
    confirmationMessage: String(config.confirmationMessage || defaultConfig.confirmationMessage).trim(),  
    deleteMessage: Boolean(config.deleteMessage),  
    logVerifications: Boolean(config.logVerifications)  
  };  
};  
  
/**  
 * Merge partial config with defaults  
 * @param {Object} partial - Partial configuration  
 * @returns {Object} Complete configuration  
 */  
export const mergeWithDefaults = (partial = {}) => {  
  return {  
    ...defaultConfig,  
    ...partial  
  };  
};