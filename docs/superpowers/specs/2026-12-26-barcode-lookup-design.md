# Lookup automatico del nome prodotto da codice a barre

## Contesto

Lo scanner barcode (`BarcodeScanView.tsx`, vedi commit `779749b`) decodifica già
codici lineari EAN-13/EAN-8/UPC-A/UPC-E e li usa come SKU. Quando il codice
scansionato non corrisponde a nessun prodotto esistente, oggi si apre "Nuovo
prodotto" con lo SKU precompilato ma nome/produttore/forma/dosaggio vuoti.

L'utente si aspetta che, in questo caso, l'app provi a cercare da sola il nome
del prodotto (es. scansionando `8004283144545`, un EAN-13 italiano valido con
prefisso farmaceutico 80-83). Questo richiede una fonte dati esterna: il
codice a barre da solo non contiene il nome del farmaco, va risolto contro un
database.

## Decisione: fonte dati

**[Medifontis](https://www.medifontis.com)** — API REST che aggrega dati
ufficiali (per l'Italia: open data AIFA, 6+ milioni di record da 273 fonti,
licenza CC BY 4.0) ed espone `GET /v1/drugs/barcode?country=it&barcode=<code>`,
pensata esplicitamente per "il codice così come letto dallo scanner".

- Piano gratuito: 10.000 richieste/mese, nessuna carta di credito, tutti gli
  endpoint inclusi. Con una chiamata solo sui prodotti mai visti prima, il
  limite non è praticamente raggiungibile per un uso domestico.
- **Vincolo architetturale**: l'API è pensata per chiamate server-to-server,
  CORS non supportato. La chiave non deve mai arrivare al browser → il
  lookup passa dal backend Fastify dell'add-on, non dal frontend.
- Alternativa (dataset AIFA scaricato e ospitato localmente) scartata:
  valutata e rifiutata esplicitamente dall'utente a favore della chiamata
  online, più semplice da mantenere.

Decisione validata con l'utente il 2026-12-26 dopo verifica dei limiti del
piano gratuito.

## Flusso

1. Scan/digitazione codice → se corrisponde a uno SKU già in inventario,
   comportamento invariato (nessun lookup, nessuna chiamata esterna).
2. Codice senza corrispondenza locale → il frontend mostra un overlay breve
   "Sto cercando il prodotto…" (stesso stile del modale di scan) mentre il
   backend interroga Medifontis per conto dell'utente.
3. Trovata una corrispondenza → si apre "Nuovo prodotto" con SKU, nome,
   produttore, forma e (quando riconoscibile) dosaggio già compilati; tutto
   resta modificabile prima di salvare.
4. Nessuna corrispondenza, chiave non configurata, timeout, o servizio non
   raggiungibile → il form si apre vuoto come oggi, con un piccolo testo
   discreto ("Nessuna corrispondenza trovata, compila i campi"). Il lookup
   **non blocca mai** l'inserimento manuale: qualunque esito diverso da "ho
   trovato questi dati" è trattato come un semplice "non trovato".

## Backend

### Configurazione

Segue il pattern già usato per `log_level`/`expiry_warning_days` in
`config.yaml`:

- Nuova opzione add-on `medifontis_api_key` (schema `password`, mascherata
  nell'interfaccia di Home Assistant, default stringa vuota).
- `run.sh` la traduce in `export MEDIFONTIS_API_KEY="$(bashio::config 'medifontis_api_key')"`.
- `config.ts` espone `config.medifontisApiKey: string` (stringa vuota se non
  impostata — niente eccezioni, il resto del codice tratta "vuota" come
  "lookup disabilitato").

### Rotta

`GET /api/barcode-lookup?code=<codice>` (stesso stile query-string di
`/products?search=`), registrata in un nuovo `routes/barcode.ts`:

- `code` validato come stringa 1-128 caratteri (schema querystring Fastify,
  stesso pattern delle altre rotte).
- Se `config.medifontisApiKey === ''` → risponde subito `{ found: false }`.
  Un avviso ("lookup barcode disabilitato: nessuna chiave configurata") va
  loggato **una sola volta all'avvio del server**, non ad ogni richiesta.
- Altrimenti chiama `https://api.medifontis.com/v1/drugs/barcode?country=it&barcode=<code>`
  con header `Authorization: Bearer <chiave>` e un timeout di 5s via
  `AbortController` (`fetch` nativo di Node ≥22, nessuna dipendenza nuova).
- Qualsiasi esito non "ho un risultato buono" (array `results` vuoto,
  timeout, errore di rete, HTTP 400/401/403/429/503 da Medifontis) →
  risponde comunque `{ found: false }` con HTTP 200. Log server-side:
  `debug` per "nessun risultato", `warn` per errori reali (401/403/429/503,
  rete). **Mai** uno stato 5xx che possa rompere il flusso di creazione
  prodotto lato frontend.
- Esito positivo → prende `results[0]` e lo mappa a
  `{ found: true, name, manufacturer, form?, strength? }`:
  - `name` ← `name` del record.
  - `manufacturer` ← `data.holder`.
  - `form` ← mappatura best-effort da testo libero italiano verso
    `ProductForm` (`PRODUCT_FORMS` in `shared/api.ts`): "sciroppo" → `syrup`,
    "compresse" → `tablet`, "capsule" → `capsule`, "crema" → `cream`,
    "spray" → `spray`, "gocce" → `drops`, "iniettabile"/"soluzione
    iniettabile" → `injection`. Nessun match riconosciuto → campo omesso
    (l'utente sceglie, default resta `other` come oggi).
  - `strength` ← estratto via regex dal `name` del record (Medifontis non
    espone un campo dosaggio strutturato per i record italiani: è annegato
    nel nome commerciale, es. "TACHIPIRINA 500 MG COMPRESSE"). Pattern:
    numero + unità (`mg`, `mcg`, `g`, `ml`, `UI`), anche in forma composta
    ("125 mg/5ml"). Se il regex trova **esattamente un** match non ambiguo
    → usato come `strength`; zero o più match → campo omesso. Stessa
    filosofia del mapping `form`: mai un'ipotesi azzardata, meglio ometterlo
    che sbagliarlo.

## Frontend

- `src/web/api.ts`: nuova funzione `api.lookupBarcode(code)` →
  `GET barcode-lookup?code=...`, tipo di ritorno condiviso in
  `shared/api.ts` (es. `BarcodeLookupResult`).
- `InventoryView.tsx`:
  - Tipo `Editing` esteso: il variante `'new'` porta un oggetto `prefill`
    unico invece di prop sparse:
    ```ts
    type Editing =
      | { kind: 'existing'; product: Product }
      | { kind: 'new'; prefill: { sku?: string; name?: string; manufacturer?: string; form?: ProductForm; strength?: string } }
      | null;
    ```
    (tutti opzionali: lo stato "new" senza scan, dal pulsante "+", resta
    `{ kind: 'new', prefill: {} }`).
  - `handleScanned`: se nessuna corrispondenza locale, mostra lo stato di
    ricerca (riuso di `scanning` o nuovo booleano `lookingUp`), chiama
    `api.lookupBarcode(rawCode)`, e poi imposta `editing` con il `prefill`
    risolto (trovato o vuoto) **solo dopo** che il lookup è concluso — il
    form non deve montarsi prima, perché `useForm` calcola i `defaultValues`
    una sola volta al mount e un aggiornamento successivo delle prop non li
    rimpiazzerebbe.
- `ProductForm.tsx`: prop `initialSku` sostituita da `prefill` (stesso shape
  di cui sopra); `initialState` lo usa per tutti i campi, non solo lo SKU.
  Quando `prefill.name`/`manufacturer`/`form`/`strength` sono assenti, il
  comportamento è identico a oggi (campi vuoti, forma default `other`).
  Se il form si apre dopo un lookup senza risultato, un piccolo testo
  discreto sopra il campo SKU ("Nessuna corrispondenza trovata, compila i
  campi") segnala che la ricerca è stata tentata ma non ha trovato nulla —
  per non dare l'impressione che la funzione sia silenziosamente rotta.

## Fuori perimetro (YAGNI)

- Nessuna cache dei lookup: l'evento è raro (solo su prodotti mai scansionati
  prima), non giustifica la complessità.
- Nessuna distinzione in UI tra "chiave non configurata" ed "effettivamente
  non trovato": per l'utente finale è comunque "compila a mano"; la causa
  (per chi amministra l'add-on) sta nei log.
- Nessun test automatico, coerente con la verifica dell'add-on e con la
  feature scanner originale: progetto senza infrastruttura di test,
  verifica manuale su dispositivo reale.
