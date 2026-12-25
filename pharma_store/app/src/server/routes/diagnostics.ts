import type { FastifyInstance } from 'fastify';

// DIAGNOSTICA TEMPORANEA — rimuovere dopo la verifica dello Step 0 (vedi piano scanner barcode).
const CAMERA_TEST_HTML = `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Test fotocamera</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 1rem; background: #111; color: #eee; }
    video { width: 100%; max-width: 480px; border-radius: 8px; background: #000; }
    pre { white-space: pre-wrap; word-break: break-word; background: #222; padding: 0.75rem; border-radius: 6px; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; }
  </style>
</head>
<body>
  <h1>Test fotocamera</h1>
  <dl id="context-info"></dl>
  <video id="preview" autoplay playsinline muted></video>
  <pre id="result">In corso…</pre>
  <script>
    function describe(key, value) {
      var dt = document.createElement('dt');
      dt.textContent = key;
      var dd = document.createElement('dd');
      dd.textContent = String(value);
      document.getElementById('context-info').append(dt, dd);
    }

    describe('isSecureContext', window.isSecureContext);
    describe('self !== top (dentro un iframe)', window.self !== window.top);

    var resultEl = document.getElementById('result');
    var videoEl = document.getElementById('preview');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      resultEl.textContent = 'API non disponibile: navigator.mediaDevices.getUserMedia non esiste in questo contesto.';
    } else {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' } })
        .then(function (stream) {
          videoEl.srcObject = stream;
          resultEl.textContent = 'OK: stream ricevuto, vedi anteprima sopra.';
        })
        .catch(function (error) {
          resultEl.textContent = 'Errore: ' + error.name + '\\n' + error.message;
        });
    }
  </script>
</body>
</html>
`;

/** Pagina diagnostica standalone per verificare se getUserMedia funziona sotto l'ingress di Home Assistant. */
export function registerDiagnosticsRoutes(app: FastifyInstance): void {
  app.get('/diag/camera-test', async (_request, reply) =>
    reply.type('text/html; charset=utf-8').send(CAMERA_TEST_HTML),
  );
}
