import client from '../lib/db';
import migrateDb from '../lib/migrate-db';

async function initializeDatabase() {
  try {
    console.log('Starting database migration...');
    await migrateDb();
    console.log('Database migration completed successfully');
  } catch (error) {
    console.error('Database migration failed:', error);
    process.exit(1);
  }
}

initializeDatabase();