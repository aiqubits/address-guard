import db from "./db";

async function migrateDatabase() {
  try {
    // 检查abnormal_transactions列是否已存在
    const tableInfo = await db.execute(`
      PRAGMA table_info(risk_addresses)
    `);

    const hasAbnormalTransactions = tableInfo.rows.some(
      (row: any) => row.name === 'abnormal_transactions'
    );

    // 如果列不存在，则添加它
    if (!hasAbnormalTransactions) {
      await db.execute(`
        ALTER TABLE risk_addresses ADD COLUMN abnormal_transactions TEXT
      `);
      console.log("Added abnormal_transactions column to risk_addresses table");
    } else {
      console.log("abnormal_transactions column already exists in risk_addresses table");
    }

    console.log("Database migration completed successfully");
  } catch (error) {
    console.error("Error migrating database:", error);
    throw error;
  }
}

export default migrateDatabase;