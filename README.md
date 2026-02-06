
# 🛡️ Guardian Discord Bot

**Dashboard-Driven Discord Moderation Bot**

Version: 1.0.0 | Status: Production-Ready

---

## 📋 Overview

Guardian is a modular Discord bot built with a dashboard-driven architecture. All configurations are stored in MongoDB and can be updated live without restarting the bot.

### **Key Features:**
- ✅ Dashboard-driven (all settings in database)
- ✅ Live configuration updates
- ✅ Modular architecture
- ✅ Immutable audit logs
- ✅ Production-ready error handling
- ✅ In-memory caching layer

---

## 🏗️ Architecture

### **Core Systems:**
- **Database** (`src/core/database.js`): MongoDB with guild-based configs
- **Cache** (`src/core/cache.js`): In-memory TTL cache (Redis-ready)
- **Logger** (`src/core/logger.js`): Winston structured logging
- **Permissions** (`src/core/permissions.js`): Role/permission checks

### **Modules:**
- **Introduce** (`src/modules/introduce/`): Auto-role assignment based on keywords

---

## 🚀 Setup

### **1. Prerequisites:**
- Node.js >= 18.0.0
- MongoDB Atlas account
- Discord Bot Token

### **2. Installation:**
```bash
npm install
3. Configuration:
cp .env.example .env
# Edit .env with your credentials
Required environment variables:
DISCORD_TOKEN: Your bot token
DISCORD_CLIENT_ID: Your application ID
MONGODB_URI: MongoDB connection string
NODE_ENV: development/production
LOG_LEVEL: info/debug/error
CACHE_TTL: Cache TTL in seconds (default: 300)
4. Run:
# Production
npm start

# Development (with auto-reload)
npm run dev
📦 Modules
Introduce Module
Purpose: Monitor a channel for messages with specific keywords, then auto-assign roles.
Configuration:
{
  enabled: true,
  channelId: "CHANNEL_ID",
  requiredKeywords: ["hello", "introduction"],
  roleToAdd: "MEMBER_ROLE_ID",
  roleToRemove: "UNVERIFIED_ROLE_ID", // optional
  cooldown: 60,
  minMessageLength: 10,
  maxMessageLength: 2000,
  caseSensitive: false,
  requireAllKeywords: false,
  sendConfirmation: true,
  confirmationMessage: "Welcome!",
  deleteMessage: false,
  logVerifications: true
}
Usage (temporary until Dashboard):
const introduceModule = client.modules.get('introduce');

await introduceModule.enable(guildId, {
  channelId: 'YOUR_CHANNEL_ID',
  requiredKeywords: ['hello', 'introduction'],
  roleToAdd: 'YOUR_ROLE_ID'
});