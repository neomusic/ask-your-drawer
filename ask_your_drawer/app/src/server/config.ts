import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Indirizzo fisso del proxy ingress del Supervisor. In produzione è l'unica
 * origine da cui l'add-on deve accettare connessioni.
 */
export const SUPERVISOR_IP = '172.30.32.2';

function readInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/**
 * `src/server/` in sviluppo e `dist/server/` in produzione sono entrambi a due
 * livelli da package.json, quindi lo stesso path relativo funziona in entrambi.
 */
function readVersion(): string {
  try {
    const raw = readFileSync(resolve(import.meta.dirname, '../../package.json'), 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'version' in parsed) {
      const { version } = parsed as { version?: unknown };
      if (typeof version === 'string') return version;
    }
  } catch {
    // Non è un errore fatale: l'add-on funziona anche senza conoscere la versione.
  }
  return 'unknown';
}

// In produzione run.sh punta DATA_DIR a /data, la cartella persistente
// montata dal Supervisor. In sviluppo si usa ./.data (ignorata da git).
const dataDir = resolve(process.env.DATA_DIR ?? '.data');

// dist/server/config.js -> dist/web
const webRoot = resolve(import.meta.dirname, '../web');

export const config = {
  version: readVersion(),
  host: process.env.HOST ?? '0.0.0.0',
  port: readInt(process.env.PORT, 8099),
  dataDir,
  databaseFile: resolve(dataDir, 'ask-your-drawer.db'),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  expiryWarningDays: readInt(process.env.EXPIRY_WARNING_DAYS, 60),
  lowStockThreshold: readInt(process.env.LOW_STOCK_THRESHOLD, 10),
  medifontisApiKey: (process.env.MEDIFONTIS_API_KEY ?? '').trim(),
  ingressOnly: readBool(process.env.INGRESS_ONLY, false),
  webRoot,
  hasWebBuild: existsSync(resolve(webRoot, 'index.html')),
  hasWebAssets: existsSync(resolve(webRoot, 'assets')),
} as const;

export type AppConfig = typeof config;
