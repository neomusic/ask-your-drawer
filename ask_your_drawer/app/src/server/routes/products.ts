import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { PRODUCT_FORMS, type ProductInput, type ProductPatch } from '../../shared/api.js';
import type { Db } from '../db/index.js';
import { findProduct, listProducts } from '../db/queries.js';
import { products } from '../db/schema.js';
import { idParamsSchema, isEmptyPatch, isUniqueViolation } from './shared.js';

const productProperties = {
  sku: { type: 'string', minLength: 1, maxLength: 64 },
  name: { type: 'string', minLength: 1, maxLength: 200 },
  form: { type: 'string', enum: [...PRODUCT_FORMS] },
  strength: { type: ['string', 'null'], maxLength: 64 },
  manufacturer: { type: ['string', 'null'], maxLength: 120 },
  prescriptionRequired: { type: 'boolean' },
  reorderLevel: { type: 'integer', minimum: 0, maximum: 1000000 },
  notes: { type: ['string', 'null'], maxLength: 2000 },
};

const createProductSchema = {
  type: 'object',
  required: ['sku', 'name'],
  additionalProperties: false,
  properties: productProperties,
};

const patchProductSchema = {
  type: 'object',
  minProperties: 1,
  additionalProperties: false,
  properties: productProperties,
};

export function registerProductRoutes(app: FastifyInstance, db: Db): void {
  app.get<{ Querystring: { search?: string } }>(
    '/products',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: { search: { type: 'string', maxLength: 100 } },
        },
      },
    },
    async (request) => listProducts(db, request.query.search),
  );

  app.get<{ Params: { id: number } }>(
    '/products/:id',
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      const product = findProduct(db, request.params.id);
      if (!product) return reply.code(404).send({ error: 'Prodotto non trovato' });
      return product;
    },
  );

  app.post<{ Body: ProductInput }>(
    '/products',
    { schema: { body: createProductSchema } },
    async (request, reply) => {
      let insertedId: number;
      try {
        const rows = db.insert(products).values(request.body).returning({ id: products.id }).all();
        const row = rows[0];
        if (!row) throw new Error('INSERT senza RETURNING: stato del database inatteso');
        insertedId = row.id;
      } catch (error) {
        if (isUniqueViolation(error)) {
          return reply.code(409).send({ error: `SKU "${request.body.sku}" già presente` });
        }
        throw error;
      }

      const created = findProduct(db, insertedId);
      if (!created) return reply.code(500).send({ error: 'Prodotto creato ma non rileggibile' });
      return reply.code(201).send(created);
    },
  );

  app.patch<{ Params: { id: number }; Body: ProductPatch }>(
    '/products/:id',
    { schema: { params: idParamsSchema, body: patchProductSchema } },
    async (request, reply) => {
      if (isEmptyPatch(request.body)) {
        return reply.code(400).send({ error: 'Nessun campo da aggiornare' });
      }
      if (!findProduct(db, request.params.id)) {
        return reply.code(404).send({ error: 'Prodotto non trovato' });
      }

      try {
        db.update(products)
          .set({ ...request.body, updatedAt: sql`(datetime('now'))` })
          .where(eq(products.id, request.params.id))
          .run();
      } catch (error) {
        if (isUniqueViolation(error)) {
          return reply.code(409).send({ error: `SKU "${request.body.sku ?? ''}" già presente` });
        }
        throw error;
      }

      const updated = findProduct(db, request.params.id);
      if (!updated) return reply.code(404).send({ error: 'Prodotto non trovato' });
      return updated;
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/products/:id',
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      // I lotti seguono per ON DELETE CASCADE (pragma foreign_keys = ON).
      const result = db.delete(products).where(eq(products.id, request.params.id)).run();
      if (result.changes === 0) return reply.code(404).send({ error: 'Prodotto non trovato' });
      return reply.code(204).send();
    },
  );
}
