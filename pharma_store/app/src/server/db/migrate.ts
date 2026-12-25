import type { Database as SqliteDatabase } from 'better-sqlite3';
import { log } from '../logger.js';
import { migrations } from './migrations.js';

const JOURNAL_TABLE = '_migrations';

/**
 * Applica le migrazioni mancanti. Ogni migrazione gira in una transazione
 * insieme all'inserimento nel journal: se l'SQL fallisce, non viene
 * registrata nulla e al riavvio si riprova da capo.
 */
export function runMigrations(sqlite: SqliteDatabase): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS ${JOURNAL_TABLE} (
      id TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const rows = sqlite.prepare(`SELECT id FROM ${JOURNAL_TABLE}`).all() as Array<{ id: string }>;
  const applied = new Set(rows.map((row) => row.id));
  const insert = sqlite.prepare(`INSERT INTO ${JOURNAL_TABLE} (id) VALUES (?)`);

  let count = 0;
  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;

    sqlite.transaction(() => {
      sqlite.exec(migration.sql);
      insert.run(migration.id);
    })();

    log.info(`Migrazione applicata: ${migration.id}`);
    count += 1;
  }

  if (count === 0) {
    log.debug('Schema del database già aggiornato.');
  }
}
