/** Frammenti riusati dalle route. */

export const idParamsSchema = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'integer', minimum: 1 } },
};

/** `YYYY-MM-DD`. Validato con un pattern per non dipendere da ajv-formats. */
export const isoDatePattern = '^\\d{4}-\\d{2}-\\d{2}$';

/** Il pattern accetta 2026-02-31: questo controlla che la data esista davvero. */
export function isRealIsoDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * `minProperties: 1` nello schema non basta a garantire una PATCH non vuota:
 * Ajv rimuove i campi non dichiarati *dopo* aver validato, quindi un body di
 * soli campi sconosciuti passa la validazione e arriva qui come `{}`.
 * Senza questo controllo, Drizzle riceverebbe un `set({})` e lancerebbe.
 */
export function isEmptyPatch(body: object): boolean {
  return Object.keys(body).length === 0;
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}
