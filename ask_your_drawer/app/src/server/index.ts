import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest } from 'fastify';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SUPERVISOR_IP, config } from './config.js';
import { createDatabase } from './db/index.js';
import { ingressBaseHref, normalizeIp } from './lib/ingress.js';
import { describeError, log, setLogLevel } from './logger.js';
import { registerAlertRoutes } from './routes/alerts.js';
import { registerBarcodeRoutes } from './routes/barcode.js';
import { registerBatchRoutes } from './routes/batches.js';
import { registerDiagnosticsRoutes } from './routes/diagnostics.js';
import { registerProductRoutes } from './routes/products.js';
import { registerSystemRoutes } from './routes/system.js';

const level = setLogLevel(config.logLevel);
const { sqlite, db } = createDatabase();

const app = Fastify({
  // Logger proprio (vedi logger.ts): output leggibile nel log viewer di HA.
  logger: false,
  bodyLimit: 1024 * 1024,
});

/**
 * In produzione l'unica origine legittima è il proxy ingress del Supervisor.
 * L'add-on non espone porte, ma la porta resta raggiungibile dalla rete
 * interna Docker: questo hook chiude quella superficie.
 */
app.addHook('onRequest', async (request, reply) => {
  if (!config.ingressOnly) return;

  const remote = normalizeIp(request.socket.remoteAddress ?? undefined);
  if (remote !== SUPERVISOR_IP) {
    log.warn(`Connessione rifiutata da ${remote === '' ? 'origine sconosciuta' : remote}`);
    reply.code(403).send({ error: 'Forbidden' });
    return reply;
  }
  return;
});

app.addHook('onResponse', async (request, reply) => {
  log.debug(`${request.method} ${request.url} -> ${reply.statusCode} (${reply.elapsedTime.toFixed(0)}ms)`);
});

// Il tipo dell'errore va dichiarato: il default del generic di Fastify è `unknown`.
app.setErrorHandler<FastifyError>((error, request, reply) => {
  if (error.validation !== undefined) {
    return reply.code(400).send({ error: error.message });
  }

  const status = error.statusCode ?? 500;
  if (status >= 500) {
    log.error(`${request.method} ${request.url}: ${describeError(error)}`);
    return reply.code(status).send({ error: 'Errore interno' });
  }
  return reply.code(status).send({ error: error.message });
});

// ---------------------------------------------------------------------------
// Frontend
// ---------------------------------------------------------------------------

let cachedIndexHtml: string | null = null;

async function readIndexHtml(): Promise<string> {
  cachedIndexHtml ??= await readFile(join(config.webRoot, 'index.html'), 'utf8');
  return cachedIndexHtml;
}

/**
 * Serve la SPA iniettando `<base href>` con il path di ingress della richiesta
 * corrente. Senza questo, gli asset con URL relativi cercherebbero `/assets/…`
 * nella root di Home Assistant invece che sotto il path dell'add-on.
 */
async function sendSpa(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
  if (!config.hasWebBuild) {
    return reply
      .code(503)
      .type('text/plain; charset=utf-8')
      .send('Frontend non compilato. Esegui `npm run build:web`, oppure `npm run dev` in sviluppo.');
  }

  const html = await readIndexHtml();
  return reply
    .type('text/html; charset=utf-8')
    .header('cache-control', 'no-store')
    .send(html.replaceAll('__BASE_HREF__', ingressBaseHref(request.headers)));
}

if (config.hasWebAssets) {
  await app.register(fastifyStatic, {
    root: join(config.webRoot, 'assets'),
    prefix: '/assets/',
    index: false,
    decorateReply: false,
    // Vite mette l'hash del contenuto nel nome: i file sono immutabili.
    maxAge: 31536000000,
    immutable: true,
  });
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

await app.register(
  async (api) => {
    registerSystemRoutes(api);
    registerBarcodeRoutes(api);
    registerProductRoutes(api, db);
    registerBatchRoutes(api, db);
    registerAlertRoutes(api, db);
  },
  { prefix: '/api' },
);

app.get('/', sendSpa);
registerDiagnosticsRoutes(app);

app.setNotFoundHandler(async (request, reply) => {
  if (request.url === '/api' || request.url.startsWith('/api/')) {
    return reply.code(404).send({ error: 'Endpoint non trovato' });
  }
  // Un asset mancante (es. un file con hash vecchio richiesto da una pagina
  // non aggiornata) deve dare 404, non l'HTML della SPA: altrimenti il
  // browser riceve text/html dove si aspetta JavaScript.
  if (request.url.startsWith('/assets/')) {
    return reply.code(404).send({ error: 'Asset non trovato' });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return reply.code(404).send({ error: 'Not found' });
  }
  // Qualsiasi altro path è gestito dal router lato client.
  return sendSpa(request, reply);
});

// ---------------------------------------------------------------------------
// Avvio e spegnimento
// ---------------------------------------------------------------------------

let closing = false;

async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  log.info(`Ricevuto ${signal}: chiusura in corso.`);
  try {
    await app.close();
    sqlite.close();
  } catch (error) {
    log.error(`Errore durante la chiusura: ${describeError(error)}`);
  }
  process.exit(0);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => void shutdown(signal));
}

try {
  await app.listen({ host: config.host, port: config.port });
  log.info(
    `Ask Your Drawer ${config.version} in ascolto su ${config.host}:${config.port} ` +
      `(log=${level}, ingressOnly=${String(config.ingressOnly)})`,
  );
} catch (error) {
  log.fatal(`Avvio fallito: ${describeError(error)}`);
  process.exit(1);
}
