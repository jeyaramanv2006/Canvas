import { pgDb, initPgDB, verifyPgConnection } from './pgAdapter.js';

export const db = pgDb;

export async function initDB() {
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL is not set.');
    console.error('This backend runs exclusively on Neon PostgreSQL.');
    console.error('Set DATABASE_URL in backend/.env (see backend/.env.example) and restart.');
    process.exit(1);
  }

  // Skip cold-start DDL/migration storm in production unless explicitly requested
  if (process.env.NODE_ENV === 'production' && process.env.RUN_MIGRATIONS !== 'true') {
    return await verifyPgConnection();
  }

  return await initPgDB();
}
