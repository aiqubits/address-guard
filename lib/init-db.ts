import db from "./db";

async function initDatabase() {
  try {
    // 创建风险地址表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS risk_addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        address TEXT NOT NULL UNIQUE,
        address_type TEXT NOT NULL CHECK (address_type IN ('wallet', 'contract')),
        risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high')),
        abnormal_activities TEXT, -- JSON array of dates
        abnormal_transactions TEXT, -- JSON array of transaction hashes
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        last_checked_blocks INTEGER NOT NULL DEFAULT 1
      )
    `);

    // 创建黑名单地址表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS blacklisted_addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        address TEXT NOT NULL UNIQUE,
        address_type TEXT NOT NULL CHECK (address_type IN ('wallet', 'contract')),
        added_by TEXT NOT NULL CHECK (added_by IN ('manual', 'auto')),
        added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        reason TEXT
      )
    `);

    // 创建索引以提高查询性能
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_risk_addresses_address ON risk_addresses(address)
    `);

    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_blacklisted_addresses_address ON blacklisted_addresses(address)
    `);

    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
}

export default initDatabase;