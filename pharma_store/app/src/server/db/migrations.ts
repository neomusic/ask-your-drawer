/**
 * Migrazioni applicate all'avvio, in ordine, una sola volta ciascuna.
 *
 * Perché SQL a mano e non le migrazioni generate da drizzle-kit: così
 * l'add-on parte e crea lo schema senza nessuno step di generazione, e il
 * contenuto delle migrazioni è versionato e leggibile qui.
 *
 * Per aggiungerne una:
 *   1. modifica `schema.ts`
 *   2. `npm run db:diff` genera l'SQL del diff in ./drizzle
 *   3. incolla quell'SQL in una nuova voce qui sotto, con un `id` crescente
 *
 * Non modificare mai una migrazione già rilasciata: i database esistenti
 * l'hanno già registrata e non la rieseguiranno.
 */

export interface Migration {
  id: string;
  sql: string;
}

export const migrations: readonly Migration[] = [
  {
    id: '0001_init',
    sql: `
      CREATE TABLE products (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        sku TEXT NOT NULL,
        name TEXT NOT NULL,
        form TEXT NOT NULL DEFAULT 'other',
        strength TEXT,
        manufacturer TEXT,
        prescription_required INTEGER NOT NULL DEFAULT 0,
        reorder_level INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE UNIQUE INDEX products_sku_unique ON products (sku);
      CREATE INDEX products_name_idx ON products (name);

      CREATE TABLE batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
        lot_number TEXT NOT NULL,
        expiry_date TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX batches_product_idx ON batches (product_id);
      CREATE INDEX batches_expiry_idx ON batches (expiry_date);
    `,
  },
];
