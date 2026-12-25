# Immagine base ufficiale Home Assistant: Alpine + s6-overlay + bashio.
# È già multi-arch (linux/amd64 + linux/arm64), quindi non serve il vecchio
# meccanismo BUILD_FROM/build.yaml: la CI builda su runner nativi per ogni arch.
ARG BASE_IMAGE=ghcr.io/home-assistant/base:3.23

# ---------------------------------------------------------------------------
# Stage di build: compila il frontend React e il server TypeScript.
# Usa la stessa immagine base del runtime, così il Node che compila è lo stesso
# che poi esegue, e gli artefatti nativi sono sicuramente caricabili.
# ---------------------------------------------------------------------------
FROM ${BASE_IMAGE} AS build

# python3/make/g++ servono davvero: better-sqlite3 contiene un binding.gyp, e
# npm invoca `node-gyp rebuild` durante l'install. Senza toolchain l'install
# fallisce — anche se poi, a runtime, il modulo caricato è il binario musl
# pre-compilato incluso nel pacchetto. Questi pacchetti restano confinati nello
# stage di build e non finiscono nell'immagine finale.
RUN apk add --no-cache \
      nodejs \
      npm \
      python3 \
      make \
      g++

WORKDIR /app

# Layer separato per le dipendenze: cambia solo quando cambiano i manifest.
COPY app/package.json app/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY app/ ./
RUN npm run build \
    && npm prune --omit=dev \
    && npm cache clean --force

# ---------------------------------------------------------------------------
# Stage runtime: solo Node + artefatti compilati.
# ---------------------------------------------------------------------------
FROM ${BASE_IMAGE}

RUN apk add --no-cache nodejs

WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json

COPY run.sh /run.sh
RUN chmod a+x /run.sh

ENV NODE_ENV=production

ARG BUILD_VERSION=dev
ARG BUILD_DESCRIPTION="Ask Your Drawer Home Assistant add-on"
LABEL \
  io.hass.type="addon" \
  io.hass.version="${BUILD_VERSION}" \
  org.opencontainers.image.title="Ask Your Drawer" \
  org.opencontainers.image.description="${BUILD_DESCRIPTION}" \
  org.opencontainers.image.licenses="MIT"

CMD ["/run.sh"]
