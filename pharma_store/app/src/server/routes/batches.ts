import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { BatchInput } from '../../shared/api.js';
import type { Db } from '../db/index.js';
import { findProduct, listBatches } from '../db/queries.js';
import { batches } from '../db/schema.js';
import { idParamsSchema, isEmptyPatch, isRealIsoDate, isoDatePattern } from './shared.js';

const batchProperties = {
  lotNumber: { type: 'string', minLength: 1, maxLength: 64 },
  expiryDate: { type: 'string', pattern: isoDatePattern },
  quantity: { type: 'integer', minimum: 0, maximum: 1000000 },
};

const createBatchSchema = {
  type: 'object',
  required: ['lotNumber', 'expiryDate', 'quantity'],
  additionalProperties: false,
  properties: batchProperties,
};

const patchBatchSchema = {
  type: 'object',
  minProperties: 1,
  additionalProperties: false,
  properties: batchProperties,
};

export function registerBatchRoutes(app: FastifyInstance, db: Db): void {
  app.get<{ Params: { id: number } }>(
    '/products/:id/batches',
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      if (!findProduct(db, request.params.id)) {
        return reply.code(404).send({ error: 'Prodotto non trovato' });
      }
      return listBatches(db, request.params.id);
    },
  );

  app.post<{ Params: { id: number }; Body: BatchInput }>(
    '/products/:id/batches',
    { schema: { params: idParamsSchema, body: createBatchSchema } },
    async (request, reply) => {
      if (!findProduct(db, request.params.id)) {
        return reply.code(404).send({ error: 'Prodotto non trovato' });
      }
      if (!isRealIsoDate(request.body.expiryDate)) {
        return reply.code(400).send({ error: 'Data di scadenza inesistente' });
      }

      const rows = db
        .insert(batches)
        .values({ ...request.body, productId: request.params.id })
        .returning()
        .all();

      const created = rows[0];
      if (!created) return reply.code(500).send({ error: 'Lotto creato ma non rileggibile' });
      return reply.code(201).send(created);
    },
  );

  app.patch<{ Params: { id: number }; Body: Partial<BatchInput> }>(
    '/batches/:id',
    { schema: { params: idParamsSchema, body: patchBatchSchema } },
    async (request, reply) => {
      if (isEmptyPatch(request.body)) {
        return reply.code(400).send({ error: 'Nessun campo da aggiornare' });
      }

      const { expiryDate } = request.body;
      if (expiryDate !== undefined && !isRealIsoDate(expiryDate)) {
        return reply.code(400).send({ error: 'Data di scadenza inesistente' });
      }

      const rows = db
        .update(batches)
        .set(request.body)
        .where(eq(batches.id, request.params.id))
        .returning()
        .all();

      const updated = rows[0];
      if (!updated) return reply.code(404).send({ error: 'Lotto non trovato' });
      return updated;
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/batches/:id',
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      const result = db.delete(batches).where(eq(batches.id, request.params.id)).run();
      if (result.changes === 0) return reply.code(404).send({ error: 'Lotto non trovato' });
      return reply.code(204).send();
    },
  );
}
