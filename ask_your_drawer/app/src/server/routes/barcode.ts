import type { FastifyInstance } from 'fastify';
import type { BarcodeLookupResult } from '../../shared/api.js';
import { config } from '../config.js';
import { extractStrength, mapPharmaceuticalForm } from '../lib/drugFieldMapping.js';
import { fetchBarcodeMatch } from '../lib/medifontisClient.js';
import { log } from '../logger.js';

// La chiave non cambia a runtime: un solo avviso all'avvio basta, non serve
// loggare ad ogni richiesta finché resta non configurata.
let warnedMissingKey = false;

export function registerBarcodeRoutes(app: FastifyInstance): void {
  app.get<{ Querystring: { code: string } }>(
    '/barcode-lookup',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['code'],
          additionalProperties: false,
          properties: { code: { type: 'string', minLength: 1, maxLength: 128 } },
        },
      },
    },
    async (request): Promise<BarcodeLookupResult> => {
      if (config.medifontisApiKey === '') {
        if (!warnedMissingKey) {
          warnedMissingKey = true;
          log.warn('Lookup barcode disabilitato: nessuna chiave Medifontis configurata');
        }
        return { found: false };
      }

      const match = await fetchBarcodeMatch(request.query.code, config.medifontisApiKey);
      if (match === null) return { found: false };

      return {
        found: true,
        name: match.name,
        manufacturer: match.manufacturer,
        form: mapPharmaceuticalForm(match.formText),
        strength: extractStrength(match.name),
      };
    },
  );
}
