import BetterSqlite3 from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from '../config.js';
import { log } from '../logger.js';
import { runMigrations } from './migrate.js';
import * as schema from './schema.js';

export type Db = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  /** Connessione grezza: serve per le pragma, le transazioni e la chiusura. */
  sqlite: BetterSqlite3.Database;
  /** Query builder tipizzato usato dalle route. */
  db: Db;
}

export function createDatabase(): DatabaseHandle {
  mkdirSync(dirname(config.databaseFile), { recursive: true });

  const sqlite = new BetterSqlite3(config.databaseFile);

  // WAL: letture concorrenti alle scritture, e meno fsync.
  sqlite.pragma('journal_mode = WAL');
  // Necessario perché ON DELETE CASCADE sui lotti venga applicato.
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  runMigrations(sqlite);

  log.info(`Database pronto: ${config.databaseFile}`);

  return { sqlite, db: drizzle(sqlite, { schema }) };
}
