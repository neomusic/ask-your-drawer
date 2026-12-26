# Lookup automatico del nome prodotto da barcode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quando si scansiona/digita un codice a barre senza corrispondenza locale, il backend interroga l'API Medifontis (open data AIFA) per trovare nome/produttore/forma/dosaggio del farmaco e precompilare "Nuovo prodotto", senza mai bloccare l'inserimento manuale.

**Architecture:** Nuova rotta Fastify `GET /api/barcode-lookup` fa da proxy server-to-server verso Medifontis (la chiave non arriva mai al browser). Il frontend la chiama solo quando uno scan non trova un prodotto esistente, mostra un overlay di attesa breve, poi apre "Nuovo prodotto" con i campi trovati già compilati (o vuoti con un avviso discreto).

**Tech Stack:** Fastify 5, `fetch`/`AbortController` nativi di Node 22 (nessuna dipendenza nuova), React 19, TanStack Query/Form, TypeScript.

**Nota sui test:** questo progetto non ha infrastruttura di test automatici (nessuno script `test`, nessun file `*.test.ts`) — scelta già presa esplicitamente con l'utente per la feature scanner originale. I passi "scrivi il test prima" del workflow standard sono quindi sostituiti da: scrivi il codice → verifica con `npm run typecheck` → verifica manuale puntuale (comando `node`/`curl`/uso reale nell'interfaccia). Niente file di test da creare.

**Fuori perimetro:** bump della versione in `config.yaml` — nella storia del repo avviene al momento della pubblicazione dell'immagine Docker, non ad ogni commit di feature (es. il commit che ha introdotto lo scanner barcode stesso non l'ha toccato); lo fa l'utente quando pubblica.

**Convenzione sui comandi:** ogni comando bash in questo piano assume come directory di partenza la root del repository git, `/Users/giuseppearemare/dev/ask-your-drawer` (quella con `.git`, `docs/`, e la sottocartella `ask_your_drawer/`). L'add-on vero e proprio — `config.yaml`, `run.sh`, e il progetto Node in `app/` — vive dentro `ask_your_drawer/`: tutti i path nel piano sono quindi scritti come `ask_your_drawer/config.yaml`, `ask_your_drawer/run.sh`, `ask_your_drawer/app/...`. I comandi che operano dentro `ask_your_drawer/app/` usano una subshell `(cd ask_your_drawer/app && ...)`: non cambiano la cwd del chiamante, quindi il comando successivo (es. un `git add` con path tipo `ask_your_drawer/app/src/...`) resta sempre valido senza bisogno di un `cd` di ritorno.

---

### Task 1: Tipo condiviso `BarcodeLookupResult`

**Files:**
- Modify: `ask_your_drawer/app/src/shared/api.ts` (fine del file)

- [ ] **Step 1: Aggiungere il tipo**

In fondo a `ask_your_drawer/app/src/shared/api.ts`, dopo `ApiErrorBody`, aggiungere:

```typescript
export interface BarcodeLookupResult {
  found: boolean;
  name?: string;
  manufacturer?: string;
  form?: ProductForm;
  strength?: string;
}
```

- [ ] **Step 2: Verifica**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore (il tipo non è ancora usato da nessuno, ma deve compilare).

- [ ] **Step 3: Commit**

```bash
git add ask_your_drawer/app/src/shared/api.ts
git commit -m "feat: aggiungi il tipo BarcodeLookupResult"
```

---

### Task 2: Opzione add-on e configurazione server

**Files:**
- Modify: `ask_your_drawer/config.yaml`
- Modify: `ask_your_drawer/run.sh`
- Modify: `ask_your_drawer/app/src/server/config.ts`

- [ ] **Step 1: Aggiungere l'opzione in `config.yaml`**

In `ask_your_drawer/config.yaml`, dentro `options:` aggiungere una riga (dopo `low_stock_threshold: 10`):

```yaml
options:
  log_level: info
  expiry_warning_days: 60
  low_stock_threshold: 10
  medifontis_api_key: ""
```

E dentro `schema:` (dopo `low_stock_threshold: int(0,1000000)`):

```yaml
schema:
  log_level: list(trace|debug|info|notice|warning|error|fatal)
  expiry_warning_days: int(1,730)
  low_stock_threshold: int(0,1000000)
  medifontis_api_key: password
```

- [ ] **Step 2: Esportare la variabile d'ambiente in `run.sh`**

In `ask_your_drawer/run.sh`, dopo la riga `export LOW_STOCK_THRESHOLD="$(bashio::config 'low_stock_threshold')"`, aggiungere:

```bash
export MEDIFONTIS_API_KEY="$(bashio::config 'medifontis_api_key')"
```

- [ ] **Step 3: Leggerla in `config.ts`**

In `ask_your_drawer/app/src/server/config.ts`, nell'oggetto `config` (dopo la riga `lowStockThreshold: readInt(process.env.LOW_STOCK_THRESHOLD, 10),`), aggiungere:

```typescript
  medifontisApiKey: (process.env.MEDIFONTIS_API_KEY ?? '').trim(),
```

- [ ] **Step 4: Verifica**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore.

```bash
grep -n "medifontis" ask_your_drawer/config.yaml ask_your_drawer/run.sh ask_your_drawer/app/src/server/config.ts
```
Expected: 3 righe (una per file), nessun refuso.

- [ ] **Step 5: Commit**

```bash
git add ask_your_drawer/config.yaml ask_your_drawer/run.sh ask_your_drawer/app/src/server/config.ts
git commit -m "feat: aggiungi l'opzione medifontis_api_key per il lookup barcode"
```

---

### Task 3: Mapping campi farmaceutici (forma, dosaggio)

**Files:**
- Create: `ask_your_drawer/app/src/server/lib/drugFieldMapping.ts`

- [ ] **Step 1: Scrivere il modulo**

```typescript
import type { ProductForm } from '../../shared/api.js';

/**
 * Riconoscimento per parola chiave: il testo arriva da fonti esterne in
 * italiano libero (es. "Sciroppo", "Compresse rivestite"), non da un enum.
 * Nessun match riconosciuto è preferibile a una forma sbagliata: l'utente la
 * sceglie lui dal form.
 */
const FORM_KEYWORDS: ReadonlyArray<readonly [RegExp, ProductForm]> = [
  [/scirop/i, 'syrup'],
  [/compress/i, 'tablet'],
  [/capsul/i, 'capsule'],
  [/crema/i, 'cream'],
  [/spray/i, 'spray'],
  [/gocc/i, 'drops'],
  [/iniet/i, 'injection'],
];

export function mapPharmaceuticalForm(formText: string | undefined): ProductForm | undefined {
  if (formText === undefined) return undefined;
  const match = FORM_KEYWORDS.find(([pattern]) => pattern.test(formText));
  return match?.[1];
}

/**
 * Il dosaggio non è un campo strutturato nei record italiani di Medifontis:
 * è annegato nel nome commerciale (es. "TACHIPIRINA 500 MG COMPRESSE" o
 * "TACHIPIRINA 125 MG/5ML SCIROPPO"). Si estrae solo se il pattern
 * numero+unità compare esattamente una volta: con zero o più occorrenze è
 * ambiguo, meglio ometterlo che sbagliarlo (stessa logica di mapPharmaceuticalForm).
 */
const STRENGTH_PATTERN = /\d+(?:[.,]\d+)?\s?(?:mg|mcg|g|ml|UI)(?:\s*\/\s*\d+(?:[.,]\d+)?\s?ml)?/gi;

export function extractStrength(name: string): string | undefined {
  const matches = name.match(STRENGTH_PATTERN);
  if (matches === null || matches.length !== 1) return undefined;
  return matches[0].trim();
}
```

- [ ] **Step 2: Verifica manuale con casi reali**

```bash
(cd ask_your_drawer/app && npx tsx --eval "
import { mapPharmaceuticalForm, extractStrength } from './src/server/lib/drugFieldMapping.ts';
console.log(mapPharmaceuticalForm('Sciroppo'));
console.log(mapPharmaceuticalForm('Soluzione iniettabile'));
console.log(mapPharmaceuticalForm('Qualcosa di sconosciuto'));
console.log(extractStrength('TACHIPIRINA 500 MG COMPRESSE'));
console.log(extractStrength('TACHIPIRINA 125 MG/5ML SCIROPPO'));
console.log(extractStrength('PRODOTTO SENZA DOSAGGIO'));
console.log(extractStrength('PRODOTTO A 10 MG E 20 MG'));
")
```
Expected output (in ordine):
```
syrup
injection
undefined
500 MG
125 MG/5ML
undefined
undefined
```
L'ultimo è `undefined` perché ci sono due occorrenze (ambiguo), non una.

- [ ] **Step 3: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore.

- [ ] **Step 4: Commit**

```bash
git add ask_your_drawer/app/src/server/lib/drugFieldMapping.ts
git commit -m "feat: aggiungi il mapping best-effort forma/dosaggio da testo libero"
```

---

### Task 4: Client HTTP verso Medifontis

**Files:**
- Create: `ask_your_drawer/app/src/server/lib/medifontisClient.ts`

- [ ] **Step 1: Scrivere il modulo**

```typescript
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
```

**Nota (aggiunta dopo revisione):** la prima versione di questo codice copriva con il timeout solo l'arrivo degli header (`clearTimeout` era in un `finally` attaccato al solo `fetch()`), lasciando `response.json()` senza alcuna protezione in caso di body che si blocca a metà streaming — una revisione indipendente l'ha trovato e la versione sopra (un unico `try`/`finally` esterno che avvolge entrambi i passaggi) è quella corretta, verificata anche empiricamente contro un server locale che blocca il body dopo gli header.

- [ ] **Step 2: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore.

- [ ] **Step 3: Verifica manuale con una chiave reale (facoltativa in questo momento)**

Se hai già una chiave Medifontis (vedi Task 2), puoi verificare subito il client isolato:

```bash
(cd ask_your_drawer/app && MEDIFONTIS_API_KEY="la-tua-chiave" npx tsx --eval "
import { fetchBarcodeMatch } from './src/server/lib/medifontisClient.ts';
const result = await fetchBarcodeMatch('8004283144545', process.env.MEDIFONTIS_API_KEY ?? '');
console.log(result);
")
```
Expected: `{ name: '...', manufacturer: '...', formText: '...' }` se il codice è in banca dati, oppure `null` se non trovato — in entrambi i casi niente eccezione. Se non hai ancora la chiave, salta questo step: lo Step 2 (typecheck) basta per proseguire, la verifica end-to-end arriva nel Task 5.

- [ ] **Step 4: Commit**

```bash
git add ask_your_drawer/app/src/server/lib/medifontisClient.ts
git commit -m "feat: aggiungi il client HTTP verso Medifontis per il lookup barcode"
```

---

### Task 5: Rotta `/api/barcode-lookup`

**Files:**
- Create: `ask_your_drawer/app/src/server/routes/barcode.ts`
- Modify: `ask_your_drawer/app/src/server/index.ts:1-13` (import) e la sezione `await app.register(...)` (registrazione)

- [ ] **Step 1: Scrivere la rotta**

```typescript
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
```

- [ ] **Step 2: Registrare la rotta in `index.ts`**

In `ask_your_drawer/app/src/server/index.ts`, aggiungere l'import insieme agli altri (ordine alfabetico come i vicini):

```typescript
import { registerAlertRoutes } from './routes/alerts.js';
import { registerBarcodeRoutes } from './routes/barcode.js';
import { registerBatchRoutes } from './routes/batches.js';
```

E dentro il blocco `await app.register(async (api) => { ... }, { prefix: '/api' });`, aggiungere la chiamata (dopo `registerSystemRoutes(api);`):

```typescript
    registerSystemRoutes(api);
    registerBarcodeRoutes(api);
    registerProductRoutes(api, db);
```

- [ ] **Step 3: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore.

- [ ] **Step 4: Verifica manuale end-to-end in locale**

Avviare il server di sviluppo (resta in primo piano: eseguirlo in un terminale dedicato):
```bash
cd ask_your_drawer/app && npm run dev:server
```
In un altro terminale, senza chiave configurata:
```bash
curl -s "http://localhost:8099/api/barcode-lookup?code=8004283144545"
```
Expected: `{"found":false}` e nel log del server una riga `[WARN] Lookup barcode disabilitato: nessuna chiave Medifontis configurata` (una sola volta, anche ripetendo la curl).

Poi, se hai una chiave Medifontis, fermare il server (Ctrl+C), riavviarlo con la chiave:
```bash
cd ask_your_drawer/app && MEDIFONTIS_API_KEY="la-tua-chiave" npm run dev:server
```
E ripetere:
```bash
curl -s "http://localhost:8099/api/barcode-lookup?code=8004283144545"
```
Expected: `{"found":true,"name":"...", ...}` se il codice è in banca dati.

- [ ] **Step 5: Commit**

```bash
git add ask_your_drawer/app/src/server/routes/barcode.ts ask_your_drawer/app/src/server/index.ts
git commit -m "feat: aggiungi la rotta GET /api/barcode-lookup"
```

---

### Task 6: Funzione client frontend

**Files:**
- Modify: `ask_your_drawer/app/src/web/api.ts`

- [ ] **Step 1: Aggiungere l'import del tipo**

In cima a `ask_your_drawer/app/src/web/api.ts`, nell'import da `'../shared/api'`, aggiungere `BarcodeLookupResult`:

```typescript
import type {
  Alerts,
  BarcodeLookupResult,
  Batch,
  BatchInput,
  Product,
  ProductInput,
  ProductPatch,
  SystemInfo,
} from '../shared/api';
```

- [ ] **Step 2: Aggiungere la funzione**

Nell'oggetto `api`, dopo `deleteBatch`, aggiungere:

```typescript
  lookupBarcode: (code: string) => request<BarcodeLookupResult>(`barcode-lookup?code=${encodeURIComponent(code)}`),
```

- [ ] **Step 3: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore.

- [ ] **Step 4: Commit**

```bash
git add ask_your_drawer/app/src/web/api.ts
git commit -m "feat: aggiungi api.lookupBarcode lato frontend"
```

---

### Task 7: `ProductForm` — prop `prefill` al posto di `initialSku`

**Files:**
- Modify: `ask_your_drawer/app/src/web/components/ProductForm.tsx:1-66` (tipi, props, `initialState`) e l'area del campo SKU

- [ ] **Step 1: Sostituire la prop `initialSku` con `prefill`**

Sostituire:
```typescript
interface Props {
  /** `null` per creare un nuovo prodotto. */
  product: Product | null;
  /** SKU da precompilare alla creazione, es. dopo una scansione senza prodotto corrispondente. */
  initialSku?: string;
  onSaved: () => void;
  onCancel: () => void;
}
```
con:
```typescript
export interface ProductPrefill {
  sku?: string;
  name?: string;
  manufacturer?: string;
  form?: Form;
  strength?: string;
  /** true solo se è stato tentato un lookup da barcode e non ha trovato nulla. */
  lookupMiss?: boolean;
}

interface Props {
  /** `null` per creare un nuovo prodotto. */
  product: Product | null;
  /** Dati da precompilare alla creazione, es. dopo una scansione (con o senza lookup riuscito). */
  prefill?: ProductPrefill;
  onSaved: () => void;
  onCancel: () => void;
}
```

- [ ] **Step 2: Aggiornare `initialState`**

Sostituire:
```typescript
function initialState(product: Product | null, initialSku?: string): FormState {
  if (product === null) {
    return {
      sku: initialSku ?? '',
      name: '',
      form: 'other',
      strength: '',
      manufacturer: '',
      prescriptionRequired: false,
      reorderLevel: '0',
      notes: '',
    };
  }
```
con:
```typescript
function initialState(product: Product | null, prefill?: ProductPrefill): FormState {
  if (product === null) {
    return {
      sku: prefill?.sku ?? '',
      name: prefill?.name ?? '',
      form: prefill?.form ?? 'other',
      strength: prefill?.strength ?? '',
      manufacturer: prefill?.manufacturer ?? '',
      prescriptionRequired: false,
      reorderLevel: '0',
      notes: '',
    };
  }
```

- [ ] **Step 3: Aggiornare la firma del componente e la chiamata a `initialState`**

Sostituire:
```typescript
export function ProductForm({ product, initialSku, onSaved, onCancel }: Props) {
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const form = useForm({
    defaultValues: initialState(product, initialSku),
```
con:
```typescript
export function ProductForm({ product, prefill, onSaved, onCancel }: Props) {
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const form = useForm({
    defaultValues: initialState(product, prefill),
```

- [ ] **Step 4: Aggiungere l'avviso "nessuna corrispondenza"**

Subito dopo l'apertura di `<form ...>` e il blocco dell'errore (`{error !== null && error !== undefined && (...)}`), prima di `<div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">`, aggiungere:

```typescript
        {product === null && prefill?.lookupMiss === true && (
          <p className="font-label text-label-sm text-on-surface-muted">
            Nessuna corrispondenza trovata per questo codice: compila i campi manualmente.
          </p>
        )}
```
(il `product === null` è stato aggiunto dopo la code review: senza, l'avviso potrebbe comparire anche in modifica se un `prefill` con `lookupMiss` arrivasse insieme a un prodotto esistente — non raggiungibile con il chiamante di Task 8, ma incoerente con `initialState`, che legge `prefill` solo in creazione.)

- [ ] **Step 5: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: **fallisce** a questo punto, perché `InventoryView.tsx` passa ancora `initialSku` (sistemato nel Task 8). Verificare che l'unico errore riportato sia in `InventoryView.tsx` relativo a `initialSku`/`sku` su `ProductForm`, non altri errori in `ProductForm.tsx`.

- [ ] **Step 6: Commit**

```bash
git add ask_your_drawer/app/src/web/components/ProductForm.tsx
git commit -m "feat: ProductForm accetta un oggetto prefill invece del solo SKU"
```

---

### Task 8: `InventoryView` — wiring completo

**Files:**
- Modify: `ask_your_drawer/app/src/web/components/InventoryView.tsx`

- [ ] **Step 1: Importare il tipo `ProductPrefill`**

In cima al file, insieme agli altri import di componenti:

```typescript
import { ProductForm, type ProductPrefill } from './ProductForm';
```
(sostituisce la riga `import { ProductForm } from './ProductForm';` esistente)

- [ ] **Step 2: Estendere il tipo `Editing` e aggiungere lo stato di ricerca**

Sostituire:
```typescript
/** `null` = modale chiusa. */
type Editing = { kind: 'existing'; product: Product } | { kind: 'new'; sku?: string } | null;
```
con:
```typescript
/** `null` = modale chiusa. */
type Editing = { kind: 'existing'; product: Product } | { kind: 'new'; prefill: ProductPrefill } | null;
```

Nel corpo del componente, dopo `const [scanning, setScanning] = useState(false);`, aggiungere:
```typescript
  const [lookingUp, setLookingUp] = useState(false);
```

- [ ] **Step 3: Riscrivere `handleScanned`**

Sostituire l'intera funzione:
```typescript
  /** Codice letto dalla fotocamera o digitato manualmente nel modale di scan. */
  async function handleScanned(rawCode: string): Promise<void> {
    setScanning(false);
    setActionError(null);

    try {
      const matches = await api.listProducts(rawCode);
      // L'endpoint fa substring match su sku/nome: il filtro esatto va fatto qui.
      const existing = matches.find((product) => product.sku === rawCode);

      if (existing !== undefined) {
        setSearch(rawCode);
        setQuery(rawCode);
        setExpandedId(existing.id);
      } else {
        setEditing({ kind: 'new', sku: rawCode });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    }
  }
```
con:
```typescript
  // Scansionare un secondo codice prima che il primo finisca di risolversi
  // (listProducts/lookupBarcode sono vere richieste di rete) non deve far sì
  // che l'esito della scansione più vecchia sovrascriva quello della più
  // recente: ogni chiamata controlla di essere ancora quella corrente prima
  // di toccare lo stato.
  const scanSeqRef = useRef(0);

  /** Codice letto dalla fotocamera o digitato manualmente nel modale di scan. */
  async function handleScanned(rawCode: string): Promise<void> {
    const seq = ++scanSeqRef.current;
    setScanning(false);
    setActionError(null);

    try {
      const matches = await api.listProducts(rawCode);
      if (seq !== scanSeqRef.current) return;
      // L'endpoint fa substring match su sku/nome: il filtro esatto va fatto qui.
      const existing = matches.find((product) => product.sku === rawCode);

      if (existing !== undefined) {
        setSearch(rawCode);
        setQuery(rawCode);
        setExpandedId(existing.id);
        return;
      }

      // Nessun prodotto locale con questo SKU: prova il lookup esterno prima
      // di aprire il form, così i campi arrivano già compilati al mount
      // invece di dover rimontare ProductForm quando risponde (i suoi
      // defaultValues si calcolano una sola volta, al mount).
      setLookingUp(true);
      const lookup = await api.lookupBarcode(rawCode);
      if (seq !== scanSeqRef.current) return;
      setEditing({
        kind: 'new',
        prefill:
          lookup.found
            ? { sku: rawCode, name: lookup.name, manufacturer: lookup.manufacturer, form: lookup.form, strength: lookup.strength }
            : { sku: rawCode, lookupMiss: true },
      });
    } catch (error) {
      if (seq === scanSeqRef.current) {
        setActionError(error instanceof Error ? error.message : String(error));
      }
    } finally {
      if (seq === scanSeqRef.current) {
        setLookingUp(false);
      }
    }
  }
```
(`scanSeqRef`/`useRef` aggiunti dopo revisione: senza, una seconda scansione
avviata durante l'attesa di rete della prima — es. un doppio tap sull'icona
scan — poteva far sì che la risposta più vecchia arrivasse per ultima e
sovrascrivesse lo stato della scansione più recente, perdendo in silenzio
quanto digitato nel form nel frattempo aperto. Richiede `import { ... useRef
... } from 'react';` nell'import già esistente in cima al file.)

- [ ] **Step 4: Aggiornare il pulsante "Nuovo prodotto"**

Sostituire:
```typescript
          onClick={() => {
            setEditing({ kind: 'new' });
          }}
```
(quello dentro il bottone con `<PlusIcon ...><span>Nuovo prodotto</span>`) con:
```typescript
          onClick={() => {
            setEditing({ kind: 'new', prefill: {} });
          }}
```

- [ ] **Step 5: Aggiornare l'uso di `ProductForm`**

Sostituire:
```typescript
            <ProductForm
              key={editing.kind === 'new' ? (editing.sku ?? 'new') : editing.product.id}
              product={editing.kind === 'existing' ? editing.product : null}
              initialSku={editing.kind === 'new' ? editing.sku : undefined}
              onSaved={() => {
                setEditing(null);
              }}
              onCancel={() => {
                setEditing(null);
              }}
            />
```
con:
```typescript
            <ProductForm
              key={editing.kind === 'new' ? (editing.prefill.sku ?? 'new') : editing.product.id}
              product={editing.kind === 'existing' ? editing.product : null}
              prefill={editing.kind === 'new' ? editing.prefill : undefined}
              onSaved={() => {
                setEditing(null);
              }}
              onCancel={() => {
                setEditing(null);
              }}
            />
```

- [ ] **Step 6: Aggiungere l'overlay "Sto cercando il prodotto…"**

Dopo il blocco `{scanning && (...)}` (quello di `BarcodeScanView`), prima della chiusura `</section>` finale, aggiungere:

```typescript
      {lookingUp && (
        <div className="fixed inset-0 bg-scrim/75 flex items-center justify-center p-gutter-md z-20" role="presentation">
          <div className="w-full max-w-sm bg-surface border border-divider rounded-lg p-gutter-xl flex flex-col items-center gap-gutter-md">
            <p className="font-body text-body-md text-on-surface text-center">Sto cercando il prodotto…</p>
          </div>
        </div>
      )}
```

- [ ] **Step 7: Typecheck**

```bash
(cd ask_your_drawer/app && npm run typecheck)
```
Expected: nessun errore (sistema anche l'errore atteso del Task 7 Step 5).

- [ ] **Step 8: Build completa**

```bash
(cd ask_your_drawer/app && npm run build)
```
Expected: completa senza errori (sia `build:web` che `build:server`).

- [ ] **Step 9: Verifica manuale nell'interfaccia**

Comando (resta in primo piano: eseguirlo in un terminale dedicato):
```bash
cd ask_your_drawer/app && npm run dev
```
Aprire l'app nel browser, poi verificare questi 4 casi (tutti senza fotocamera: usare il campo manuale del modale di scan è sufficiente per testare questa parte, la fotocamera è già verificata dalla feature precedente):

1. Clic su "Nuovo prodotto" (senza scansionare): il form si apre vuoto, nessun avviso "nessuna corrispondenza". Annullare.
2. Clic sull'icona di scan, digitare uno SKU già presente in archivio (es. uno di quelli creati in test precedenti) e confermare: nessun overlay di ricerca, nessun form — la lista si filtra e la riga corrispondente si espande.
3. Clic sull'icona di scan, digitare un codice mai visto (es. `8004283144545`) e confermare: appare brevemente "Sto cercando il prodotto…", poi si apre "Nuovo prodotto". Se è configurata una chiave Medifontis valida e il codice è in banca dati → nome/produttore/forma (e dosaggio se riconoscibile) già compilati. Se non è configurata nessuna chiave, o il codice non è in banca dati → form vuoto con l'avviso "Nessuna corrispondenza trovata per questo codice: compila i campi manualmente." sotto l'eventuale messaggio di errore.
4. Ripetere il punto 3 con un secondo codice mai visto per controllare che l'overlay sparisca sempre correttamente (niente overlay bloccato) anche al secondo giro.

- [ ] **Step 10: Commit**

```bash
git add ask_your_drawer/app/src/web/components/InventoryView.tsx
git commit -m "feat: collega il lookup barcode al flusso di scansione in InventoryView"
```

---

### Task 9: Verifica finale e aggiornamento memoria

**Files:** nessuna modifica di codice — solo verifica e aggiornamento della memoria del progetto (fuori dal repo).

- [ ] **Step 1: Typecheck e build puliti**

```bash
(cd ask_your_drawer/app && npm run typecheck && npm run build)
```
Expected: entrambi puliti, nessun warning TypeScript.

- [ ] **Step 2: Riprova end-to-end con add-on reale (facoltativo, se si vuole verificare anche lo schema `config.yaml`)**

Se si vuole verificare anche la parte Home Assistant (opzione mascherata nell'interfaccia del Supervisor), serve pubblicare una build di test seguendo lo stesso processo manuale già in uso per questo add-on (`docker buildx build ... --push`, vedi il commento in cima a `config.yaml`) — non necessario per validare il codice, utile prima di una release.

- [ ] **Step 3: Aggiornare la memoria di progetto**

Una volta completata la verifica manuale del Task 8 Step 9, aggiornare (non qui nel repo, nel sistema di memoria dell'assistente) lo stato della feature barcode: lookup automatico via Medifontis implementato e verificato, chiave da configurare nelle opzioni dell'add-on per attivarlo.
