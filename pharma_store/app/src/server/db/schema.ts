import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { PRODUCT_FORMS } from '../../shared/api.js';

/**
 * Schema del dominio: un prodotto (farmaco/articolo) ha N lotti, ognuno con la
 * propria quantità e data di scadenza. La scorta di un prodotto è la somma
 * delle quantità dei suoi lotti.
 *
 * Le date sono TEXT in formato ISO (`YYYY-MM-DD` per le scadenze,
 * `YYYY-MM-DD HH:MM:SS` per i timestamp): è il formato con cui le funzioni
 * `date()` e `datetime()` di SQLite confrontano e ordinano correttamente.
 */

export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    form: text('form', { enum: PRODUCT_FORMS }).notNull().default('other'),
    strength: text('strength'),
    manufacturer: text('manufacturer'),
    prescriptionRequired: integer('prescription_required', { mode: 'boolean' })
      .notNull()
      .default(false),
    /** Soglia di riordino specifica del prodotto; 0 = usa quella globale. */
    reorderLevel: integer('reorder_level').notNull().default(0),
    notes: text('notes'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('products_sku_unique').on(table.sku), index('products_name_idx').on(table.name)],
);

export const batches = sqliteTable(
  'batches',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    lotNumber: text('lot_number').notNull(),
    /** `YYYY-MM-DD` */
    expiryDate: text('expiry_date').notNull(),
    quantity: integer('quantity').notNull().default(0),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index('batches_product_idx').on(table.productId),
    index('batches_expiry_idx').on(table.expiryDate),
  ],
);

export type ProductRow = typeof products.$inferSelect;
export type NewProductRow = typeof products.$inferInsert;
export type BatchRow = typeof batches.$inferSelect;
export type NewBatchRow = typeof batches.$inferInsert;
