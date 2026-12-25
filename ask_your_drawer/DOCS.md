# Ask Your Drawer

Gestione di prodotti, lotti, scorte e scadenze, con interfaccia integrata in
Home Assistant tramite ingress.

## Come funziona

Ogni **prodotto** (SKU, nome, forma farmaceutica, dosaggio, produttore) ha uno
o più **lotti**, ciascuno con numero di lotto, data di scadenza e quantità.

La scorta di un prodotto non è un campo da aggiornare a mano: è la somma delle
quantità dei suoi lotti. Eliminando un prodotto si eliminano anche i suoi lotti.

Nella scheda **Inventario**, cliccando sul nome di un prodotto si apre il
pannello dei lotti, dove si aggiungono ed eliminano.

Nella scheda **Avvisi** trovi:

- **Scorte basse** — prodotti la cui scorta totale è pari o inferiore alla
  soglia applicabile: quella del prodotto, se impostata, altrimenti
  `low_stock_threshold`.
- **Lotti in scadenza** — lotti con quantità maggiore di zero che scadono entro
  `expiry_warning_days` giorni, inclusi quelli già scaduti.

## Opzioni

```yaml
log_level: info
expiry_warning_days: 60
low_stock_threshold: 10
```

### `log_level`

Verbosità del log dell'add-on: `trace`, `debug`, `info`, `notice`, `warning`,
`error`, `fatal`. Con `debug` viene registrata ogni richiesta HTTP.

### `expiry_warning_days`

Numero di giorni entro i quali un lotto è considerato "in scadenza" e compare
negli avvisi. Da 1 a 730.

### `low_stock_threshold`

Soglia di scorta minima usata per i prodotti che hanno **Soglia di riordino**
a `0`. Un prodotto con una propria soglia di riordino usa quella.

## Dati e backup

Il database è il file `/data/ask-your-drawer.db` dentro l'add-on. È incluso nei
backup di Home Assistant.

L'add-on è configurato con `backup: cold`: durante un backup viene **fermato
per qualche secondo**. È voluto — una copia a caldo di un file SQLite può
cogliere una scrittura a metà e produrre uno snapshot inconsistente.

Lo schema viene creato e aggiornato automaticamente all'avvio. Le migrazioni
applicate sono registrate nella tabella `_migrations`.

## API HTTP

L'add-on espone un'API REST sotto il path di ingress, usata dalla sua stessa
interfaccia.

| Metodo   | Endpoint                      | Descrizione                                |
| -------- | ----------------------------- | ------------------------------------------ |
| `GET`    | `/api/health`                 | Stato del servizio                         |
| `GET`    | `/api/info`                   | Versione, utente HA e opzioni attive       |
| `GET`    | `/api/products?search=`       | Elenco prodotti con scorta aggregata       |
| `POST`   | `/api/products`               | Crea un prodotto                           |
| `GET`    | `/api/products/:id`           | Dettaglio prodotto                         |
| `PATCH`  | `/api/products/:id`           | Modifica parziale                          |
| `DELETE` | `/api/products/:id`           | Elimina prodotto e lotti                   |
| `GET`    | `/api/products/:id/batches`   | Lotti del prodotto                         |
| `POST`   | `/api/products/:id/batches`   | Aggiunge un lotto                          |
| `PATCH`  | `/api/batches/:id`            | Modifica un lotto                          |
| `DELETE` | `/api/batches/:id`            | Elimina un lotto                           |
| `GET`    | `/api/alerts`                 | Scorte basse e lotti in scadenza           |

L'add-on accetta connessioni **solo dal proxy ingress del Supervisor**
(`172.30.32.2`): l'API non è raggiungibile da altri client della rete Docker
interna. Per chiamarla da fuori servirebbe esporre una porta in `config.yaml`,
cosa che questa configurazione deliberatamente non fa.

## Estendere l'add-on

### Parlare con Home Assistant

Non è abilitato di default. Per leggere o scrivere entità, aggiungi in
`config.yaml`:

```yaml
homeassistant_api: true
```

Il Supervisor inietta allora la variabile `SUPERVISOR_TOKEN` nel container, e
l'API di Home Assistant risponde su `http://supervisor/core/api`:

```ts
const response = await fetch('http://supervisor/core/api/states/sensor.esempio', {
  headers: { authorization: `Bearer ${process.env.SUPERVISOR_TOKEN ?? ''}` },
});
```

### Sapere chi sta usando l'interfaccia

Il Supervisor passa gli header `X-Remote-User-Id`, `X-Remote-User-Name` e
`X-Remote-User-Display-Name`. Sono già letti da `src/server/lib/ingress.ts` ed
esposti da `GET /api/info`.

### Aggiungere un watchdog

`config.yaml` non definisce `watchdog` perché l'add-on non espone porte sul
host. Se ne aggiungi una, puoi far controllare al Supervisor l'endpoint
`/api/health`.

## Risoluzione dei problemi

**L'interfaccia resta bianca.** Guarda il log dell'add-on (Impostazioni →
Add-on → Ask Your Drawer → Log). Se compare `Frontend non compilato`, l'immagine è
stata costruita senza lo step `npm run build:web`.

**L'add-on non si installa.** Impostazioni → Sistema → Log, voce **Supervisor**
dal menu a tendina. L'errore più frequente è un'immagine GHCR ancora privata.

**Il database sembra vuoto dopo un aggiornamento.** Non dovrebbe succedere:
`/data` è persistente. Verifica nel log la riga `Database pronto: /data/...`.
