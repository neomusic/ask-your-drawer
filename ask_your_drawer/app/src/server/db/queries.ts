import { and, eq, gt, like, lte, or, sql, type SQL } from 'drizzle-orm';
import type { Batch, ExpiringBatch, LowStockAlert, Product } from '../../shared/api.js';
import type { Db } from './index.js';
import { batches, products } from './schema.js';

/**
 * Query di lettura condivise tra le route.
 *
 * La scorta di un prodotto non è una colonna: è l'aggregato dei suoi lotti.
 * Per questo ogni lettura di prodotti fa un LEFT JOIN su `batches` e un
 * GROUP BY sulla chiave primaria (il LEFT JOIN serve a non perdere i prodotti
 * senza lotti, che devono comparire con scorta 0).
 */

const stock = sql<number>`cast(coalesce(sum(${batches.quantity}), 0) as integer)`;
const batchCount = sql<number>`cast(count(${batches.id}) as integer)`;
const nextExpiry = sql<string | null>`min(case when ${batches.quantity} > 0 then ${batches.expiryDate} end)`;

const productFields = {
  id: products.id,
  sku: products.sku,
  name: products.name,
  form: products.form,
  strength: products.strength,
  manufacturer: products.manufacturer,
  prescriptionRequired: products.prescriptionRequired,
  reorderLevel: products.reorderLevel,
  notes: products.notes,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
  stock,
  batchCount,
  nextExpiry,
};

/** Soglia applicata a un prodotto: la sua, se impostata, altrimenti la globale. */
function thresholdFor(fallback: number): SQL<number> {
  return sql<number>`cast(case when ${products.reorderLevel} > 0 then ${products.reorderLevel} else ${fallback} end as integer)`;
}

export function listProducts(db: Db, search?: string): Product[] {
  const term = search?.trim();
  const filter =
    term === undefined || term === ''
      ? undefined
      : or(like(products.name, `%${term}%`), like(products.sku, `%${term}%`));

  return db
    .select(productFields)
    .from(products)
    .leftJoin(batches, eq(batches.productId, products.id))
    .where(filter)
    .groupBy(products.id)
    .orderBy(products.name)
    .all();
}

export function findProduct(db: Db, id: number): Product | undefined {
  return db
    .select(productFields)
    .from(products)
    .leftJoin(batches, eq(batches.productId, products.id))
    .where(eq(products.id, id))
    .groupBy(products.id)
    .get();
}

export function listBatches(db: Db, productId: number): Batch[] {
  return db
    .select()
    .from(batches)
    .where(eq(batches.productId, productId))
    .orderBy(batches.expiryDate)
    .all();
}

/** Prodotti la cui scorta totale è pari o inferiore alla soglia applicabile. */
export function listLowStock(db: Db, fallbackThreshold: number): LowStockAlert[] {
  const threshold = thresholdFor(fallbackThreshold);

  const rows = db
    .select({ ...productFields, threshold })
    .from(products)
    .leftJoin(batches, eq(batches.productId, products.id))
    .groupBy(products.id)
    .having(sql`${stock} <= ${threshold}`)
    .orderBy(products.name)
    .all();

  return rows.map(({ threshold: productThreshold, ...product }) => ({
    product,
    threshold: productThreshold,
  }));
}

/** Lotti con giacenza che scadono entro `days` giorni (o già scaduti). */
export function listExpiringBatches(db: Db, days: number): ExpiringBatch[] {
  const horizon = `+${days} days`;

  const rows = db
    .select({
      batchId: batches.id,
      productId: products.id,
      sku: products.sku,
      name: products.name,
      lotNumber: batches.lotNumber,
      expiryDate: batches.expiryDate,
      quantity: batches.quantity,
      expired: sql<number>`case when ${batches.expiryDate} < date('now') then 1 else 0 end`,
    })
    .from(batches)
    .innerJoin(products, eq(products.id, batches.productId))
    .where(and(gt(batches.quantity, 0), lte(batches.expiryDate, sql`date('now', ${horizon})`)))
    .orderBy(batches.expiryDate)
    .all();

  return rows.map((row) => ({ ...row, expired: row.expired === 1 }));
}
