import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * In produzione l'HTML viene servito sotto un path di ingress che cambia a ogni
 * installazione (`/api/hassio_ingress/<token>/`). Per questo `index.html`
 * contiene il placeholder `__BASE_HREF__`, che il server sostituisce a runtime
 * leggendo l'header `X-Ingress-Path`.
 *
 * Durante `vite dev` non c'è nessun ingress, quindi il placeholder va risolto
 * subito in `/`, altrimenti il browser non troverebbe gli asset.
 */
const devBaseHref: Plugin = {
  name: 'dev-base-href',
  apply: 'serve',
  transformIndexHtml(html) {
    return html.replace('__BASE_HREF__', '/');
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), devBaseHref],

  // Asset con URL relativi, così si risolvono contro il <base href> iniettato.
  base: './',

  build: {
    outDir: 'dist/web',
    emptyOutDir: true,
  },

  server: {
    port: 5173,
    // Senza questo, Vite si lega solo a localhost: dentro un container
    // (docker-compose) la porta pubblicata non raggiungerebbe il processo.
    host: true,
    proxy: {
      // Il server Fastify gira a parte durante lo sviluppo (npm run dev:server).
      '/api': 'http://127.0.0.1:8099',
    },
  },
});
