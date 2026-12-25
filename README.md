# Ask Your Drawer — repository di add-on per Home Assistant

Base di partenza per un add-on Home Assistant con **interfaccia React**, **API
Fastify** e **database SQLite persistente**, già predisposto perché altre
persone possano installarlo aggiungendo questo repository al loro Add-on Store.

L'impianto segue la struttura descritta in
[questa guida](https://blog.michal.pawlik.dev/posts/smarthome/home-assistant-addons/),
aggiornata alle API attuali (immagini base multi-arch e nuove action di build —
vedi [Scelte tecniche](#scelte-tecniche)).

---

## 1. Configurazione iniziale

Il repository contiene il placeholder `YOUR_GITHUB_USERNAME` nei punti in cui
serve il tuo utente/organizzazione GitHub. Sostituiscilo ovunque:

```bash
./scripts/init-repo.sh <tuo-utente-github>
```

> Il nome utente deve essere **tutto minuscolo** nelle URL delle immagini: GHCR
> non accetta maiuscole. Se il tuo utente ha maiuscole, usa la versione
> minuscola nello script e verifica `ask_your_drawer/config.yaml`.

Poi crea il repository su GitHub e fai il primo push:

```bash
git init
git add .
git commit -m "Base add-on Ask Your Drawer"
git branch -M main
git remote add origin git@github.com:<tuo-utente-github>/ask-your-drawer.git
git push -u origin main
```

Il push su `main` fa partire il workflow **Build add-on**, che pubblica le
immagini su GHCR.

### Rendi pubblico il package GHCR (obbligatorio)

Al primo push le immagini su GHCR nascono **private**, e il Supervisor di chi
installa l'add-on non riuscirà a scaricarle. Dopo la prima build andata a buon
fine, per ciascun package `amd64-ask-your-drawer`, `aarch64-ask-your-drawer` e
`ask-your-drawer`:

GitHub → il tuo profilo → **Packages** → package → **Package settings** →
**Change visibility** → **Public**.

È un passaggio da fare una sola volta.

---

## 2. Come lo installano gli altri

1. Home Assistant → **Impostazioni → Add-on → Add-on Store**
2. Menu ⋮ in alto a destra → **Repositories**
3. Incollano `https://github.com/<tuo-utente-github>/ask-your-drawer` → **Add**
4. Il nuovo repository compare nello store: **Ask Your Drawer → Installa → Avvia**
5. L'interfaccia si apre dalla barra laterale (ingress): nessuna porta da
   aprire, nessun login aggiuntivo.

Perché funzioni, il repository GitHub deve essere **pubblico**.

---

## 3. Struttura

```
.
├── repository.yaml               # rende il repo un Add-on Store
├── scripts/init-repo.sh          # sostituisce il placeholder dell'owner
├── .github/workflows/
│   ├── build.yml                 # build multi-arch e push su GHCR
│   └── ci.yml                    # typecheck, build e validazione metadati
└── ask_your_drawer/               # ← l'add-on (una cartella per add-on)
    ├── config.yaml               # metadati, ingress, opzioni, schema
    ├── Dockerfile                # build multi-stage (web + server)
    ├── run.sh                    # entrypoint bashio: opzioni → env → node
    ├── icon.png
    ├── DOCS.md                   # scheda "Documentazione" dentro HA
    ├── CHANGELOG.md
    ├── translations/{en,it}.yaml # etichette delle opzioni nella UI di HA
    └── app/
        ├── index.html
        ├── vite.config.ts
        ├── drizzle.config.ts
        └── src/
            ├── shared/api.ts     # contratto API condiviso server ⇄ web
            ├── server/           # Fastify + Drizzle + SQLite
            │   ├── index.ts      # bootstrap, ingress guard, SPA, shutdown
            │   ├── config.ts     # env → configurazione tipizzata
            │   ├── db/           # schema, migrazioni, query
            │   ├── lib/ingress.ts
            │   └── routes/
            └── web/              # React 19
                ├── App.tsx
                ├── api.ts        # client HTTP ingress-safe
                └── components/
```

Per aggiungere un secondo add-on, basta creare un'altra cartella allo stesso
livello di `ask_your_drawer/` con il suo `config.yaml` e `Dockerfile`.

---

## 4. Sviluppo locale

Serve Node ≥ 22.12 (il container usa la 24 LTS di Alpine).

```bash
cd ask_your_drawer/app
npm ci
npm run dev        # Vite su :5173 + Fastify su :8099
```

> `better-sqlite3` ha un `binding.gyp`, quindi npm lancia `node-gyp` durante
> l'install: servono Python 3 e un compilatore C++ (su macOS, gli Xcode Command
> Line Tools). Se node-gyp non trova Python, indicaglielo esplicitamente:
> `npm_config_python=/usr/bin/python3 npm ci`.

`npm run dev` avvia entrambi i processi: Vite fa da proxy di `/api` verso
Fastify, e il database di sviluppo finisce in `ask_your_drawer/app/.data/`
(ignorato da git). Fuori da Home Assistant l'ingress guard è disattivato e
`X-Ingress-Path` non c'è, quindi il `<base href>` vale `/`.

### Con Docker Compose

Alternativa a Node/npm sull'host: utile soprattutto se la toolchain nativa
locale (Python/compilatore C++ per `node-gyp`) non è affidabile, perché
`better-sqlite3` viene compilato dentro un container Linux invece che sull'host.

```bash
docker compose up --build
```

Apre Vite su `http://localhost:5173` e Fastify su `http://localhost:8099`.
`ask_your_drawer/app` è montato nel container, quindi le modifiche ai sorgenti
fanno ripartire Vite/`tsx watch` come in locale; il database resta in
`ask_your_drawer/app/.data/` sull'host.

Se cambi `package.json` e i moduli non sembrano aggiornati dopo un `--build`,
ricrea anche il volume anonimo dei `node_modules` del container:

```bash
docker compose up --build -V
```

Altri comandi:

| Comando             | Cosa fa                                                   |
| ------------------- | --------------------------------------------------------- |
| `npm run typecheck` | `tsc --noEmit` su frontend e server                        |
| `npm run build`     | compila `dist/web` (Vite) e `dist/server` (tsc)            |
| `npm start`         | avvia la build compilata                                   |
| `npm run db:studio` | browser del database locale (drizzle-kit)                  |
| `npm run db:diff`   | genera in `./drizzle` l'SQL del diff rispetto a `schema.ts` |

### Provare l'immagine reale

```bash
docker build -t ask-your-drawer:dev ask_your_drawer

docker run --rm -p 8099:8099 -v "$PWD/.docker-data:/data" \
  -e DATA_DIR=/data -e PORT=8099 -e INGRESS_ONLY=false \
  --entrypoint node ask-your-drawer:dev dist/server/index.js
```

Poi `http://localhost:8099`. Serve `--entrypoint node` perché il CMD normale è
`run.sh`, che richiede bashio e il Supervisor: fuori da Home Assistant si lancia
il server direttamente, passando a mano le variabili che `run.sh` ricaverebbe
dalle opzioni dell'add-on.

Per simulare l'ingress basta aggiungere l'header:

```bash
curl -s -H 'X-Ingress-Path: /api/hassio_ingress/tok' http://localhost:8099/ | grep '<base'
# <base href="/api/hassio_ingress/tok/" />
```

---

## 5. Rilasciare una nuova versione

1. Aggiorna `version` in `ask_your_drawer/config.yaml`
2. Aggiungi una voce in `ask_your_drawer/CHANGELOG.md`
3. Push su `main`

Il workflow builda `amd64` e `aarch64` su runner nativi, firma le immagini con
cosign e pubblica i tag `<versione>` e `latest`. Chi ha già l'add-on installato
vede l'aggiornamento nello store.

`skip-existing` è impostato sulla versione: ri-eseguire il workflow senza aver
alzato `version` non ripubblica nulla.

---

## Scelte tecniche

**Niente `build.yaml`.** La guida di riferimento usa `build.yaml` con un
`BUILD_FROM` per architettura, necessario quando le immagini base erano
pubblicate una per arch. Oggi `ghcr.io/home-assistant/base` è un'unica immagine
multi-arch e le nuove action di build girano su runner nativi (`ubuntu-24.04` e
`ubuntu-24.04-arm`), quindi il `FROM` è fisso nel Dockerfile. La vecchia action
`home-assistant/builder` è deprecata: qui si usano le action composable
(`prepare-multi-arch-matrix`, `build-image`, `publish-multi-arch-manifest`).

**Stessa immagine base per build e runtime.** Il Node che compila è lo stesso
che esegue (24.18 da Alpine 3.23), quindi gli artefatti nativi sono sicuramente
caricabili. Lo stage di build installa anche `python3`, `make` e `g++`: non
sono opzionali, perché `better-sqlite3` ha un `binding.gyp` e npm lancia
`node-gyp rebuild` durante l'install — senza toolchain la build fallisce.
A runtime viene poi caricato il binario musl pre-compilato incluso nel
pacchetto, e la toolchain resta confinata nello stage di build.

**Migrazioni a mano, Drizzle per le query.** Lo schema vive in `schema.ts` e le
query sono tipizzate con Drizzle, ma le migrazioni applicate all'avvio sono i
blocchi SQL in `src/server/db/migrations.ts`, eseguiti da un runner di una
trentina di righe. Così l'add-on crea lo schema al primo avvio senza dipendere
da artefatti generati, e le migrazioni restano leggibili nel diff.

**`backup: cold`.** Durante un backup di Home Assistant l'add-on viene fermato.
È l'unico modo per avere uno snapshot SQLite garantito consistente: una copia a
caldo del file può cogliere una scrittura a metà.

## Licenza

MIT — vedi [LICENSE](LICENSE).
