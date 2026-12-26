import { describeError, log } from '../logger.js';

export interface MedifontisMatch {
  name: string;
  manufacturer?: string;
  formText?: string;
}

function readStringField(data: unknown, key: string): string | undefined {
  if (typeof data !== 'object' || data === null || !(key in data)) return undefined;
  const value = (data as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

/**
 * La risposta di Medifontis non è tipizzata in modo rigido lato loro
 * (`data` è `additionalProperties: true`): si naviga con controlli runtime
 * invece di un cast diretto, per non far esplodere il server su un record
 * malformato o un campo mancante.
 */
function parseFirstMatch(payload: unknown): MedifontisMatch | null {
  if (typeof payload !== 'object' || payload === null || !('results' in payload)) return null;
  const { results } = payload as { results: unknown };
  if (!Array.isArray(results) || results.length === 0) return null;

  const [first] = results;
  if (typeof first !== 'object' || first === null) return null;
  const record = first as Record<string, unknown>;

  const name = record.name;
  if (typeof name !== 'string' || name.trim() === '') return null;

  return {
    name,
    manufacturer: readStringField(record.data, 'holder'),
    formText: readStringField(record.data, 'form'),
  };
}

/**
 * Timeout breve e fallimento sempre "silenzioso" (null, mai un'eccezione che
 * risale): un lookup opzionale non deve mai impedire la creazione manuale di
 * un prodotto. Gli esiti anomali vanno comunque nei log per diagnosticare
 * un problema di configurazione o di servizio.
 */
export async function fetchBarcodeMatch(code: string, apiKey: string): Promise<MedifontisMatch | null> {
  const url = new URL('https://api.medifontis.com/v1/drugs/barcode');
  url.searchParams.set('country', 'it');
  url.searchParams.set('barcode', code);

  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 5000);

  // Il timeout copre l'intera operazione (header + lettura del body), non
  // solo l'arrivo degli header: fetch() si risolve appena arrivano gli
  // header, ma un server che poi si blocca a metà body lascerebbe
  // response.json() in attesa per sempre senza questo try/finally esterno.
  try {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
      });
    } catch (error) {
      log.warn(`Lookup barcode Medifontis: errore di rete/timeout (${describeError(error)})`);
      return null;
    }

    if (!response.ok) {
      log.warn(`Lookup barcode Medifontis: HTTP ${String(response.status)}`);
      return null;
    }

    try {
      const payload: unknown = await response.json();
      const match = parseFirstMatch(payload);
      if (match === null) {
        log.debug(`Lookup barcode Medifontis: nessun risultato utilizzabile per il codice "${code}"`);
      }
      return match;
    } catch (error) {
      log.warn(`Lookup barcode Medifontis: risposta non interpretabile (${describeError(error)})`);
      return null;
    }
  } finally {
    clearTimeout(timeout);
  }
}
