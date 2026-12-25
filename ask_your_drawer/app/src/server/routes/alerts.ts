import type { FastifyInstance } from 'fastify';
import type { Alerts } from '../../shared/api.js';
import { config } from '../config.js';
import type { Db } from '../db/index.js';
import { listExpiringBatches, listLowStock } from '../db/queries.js';

export function registerAlertRoutes(app: FastifyInstance, db: Db): void {
  app.get('/alerts', async () => {
    const payload: Alerts = {
      lowStock: listLowStock(db, config.lowStockThreshold),
      expiring: listExpiringBatches(db, config.expiryWarningDays),
      settings: {
        expiryWarningDays: config.expiryWarningDays,
        lowStockThreshold: config.lowStockThreshold,
      },
    };
    return payload;
  });
}
