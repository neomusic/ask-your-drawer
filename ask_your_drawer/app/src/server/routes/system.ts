import type { FastifyInstance } from 'fastify';
import type { SystemInfo } from '../../shared/api.js';
import { config } from '../config.js';
import { ingressUser } from '../lib/ingress.js';

export function registerSystemRoutes(app: FastifyInstance): void {
  app.get('/health', async () => ({ status: 'ok' }));

  /** Versione dell'add-on e utente Home Assistant che sta guardando la pagina. */
  app.get('/info', async (request) => {
    const payload: SystemInfo = {
      version: config.version,
      user: ingressUser(request.headers),
      settings: {
        expiryWarningDays: config.expiryWarningDays,
        lowStockThreshold: config.lowStockThreshold,
      },
    };
    return payload;
  });
}
