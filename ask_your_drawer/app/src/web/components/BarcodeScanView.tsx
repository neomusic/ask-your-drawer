import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BarcodeFormat, BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { DecodeHintType, NotFoundException } from '@zxing/library';
import { ScanIcon } from '../icons';

interface Props {
  onDetected: (code: string) => void;
  onClose: () => void;
}

type CameraStatus = 'idle' | 'requesting' | 'active' | 'unavailable';

/** Solo formati lineari: le confezioni hanno anche un DataMatrix 2D da ignorare. */
const POSSIBLE_FORMATS = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E];

export function BarcodeScanView({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  // Guard "già rilevato" condiviso tra il callback della fotocamera e il submit
  // manuale: senza questo, uno scan riuscito seguito a ruota da un submit manuale
  // (o viceversa) chiamerebbe onDetected due volte prima che il genitore smonti il modale.
  const firedRef = useRef(false);

  const [manualCode, setManualCode] = useState('');
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (!window.isSecureContext || navigator.mediaDevices?.getUserMedia === undefined) {
      setCameraStatus('unavailable');
      return;
    }

    setCameraStatus('requesting');

    // Variabili locali alla chiusura di questo singolo effetto (non ref condivisi):
    // in StrictMode l'effetto viene montato/smontato/rimontato una volta in sviluppo,
    // e un ref condiviso tra le due esecuzioni farebbe perdere lo stop() della prima
    // decodeFromConstraints se risolve dopo che la seconda è già partita.
    let cancelled = false;
    let lastCode: string | null = null;
    let controls: IScannerControls | null = null;

    const hints = new Map<DecodeHintType, BarcodeFormat[]>([[DecodeHintType.POSSIBLE_FORMATS, POSSIBLE_FORMATS]]);
    const reader = new BrowserMultiFormatReader(hints);

    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, videoRef.current ?? undefined, (result, error) => {
        if (cancelled || firedRef.current) return;

        if (result !== undefined) {
          const text = result.getText();
          // Accetta un codice solo dopo due letture consecutive identiche: una sola
          // lettura può essere un EAN-13 inquadrato parzialmente e letto come EAN-8/UPC-E.
          if (lastCode === text) {
            firedRef.current = true;
            onDetectedRef.current(text);
          } else {
            lastCode = text;
          }
          return;
        }

        // NotFoundException arriva a ogni frame senza barcode nell'inquadratura: è il
        // caso normale (quasi ogni frame), non un errore da mostrare.
        if (error !== undefined && !(error instanceof NotFoundException)) {
          setCameraError(error.message);
        }
      })
      .then((scannerControls) => {
        if (cancelled) {
          scannerControls.stop();
          return;
        }
        controls = scannerControls;
        setCameraStatus('active');
      })
      .catch((error: unknown) => {
        if (cancelled) {
          // Il getUserMedia può essere andato a buon fine (stream acceso) anche se poi
          // l'attach al video o il setup del reader falliscono dopo che il componente è
          // già stato smontato: senza questo, lo stream resterebbe acceso orfano.
          BrowserMultiFormatReader.releaseAllStreams();
          return;
        }
        setCameraStatus('unavailable');
        setCameraError(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
      });

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, []);

  function handleManualSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (firedRef.current) return;
    const trimmed = manualCode.trim();
    if (trimmed === '') return;
    firedRef.current = true;
    onDetected(trimmed);
  }

  return (
    <div className="fixed inset-0 bg-scrim/75 flex items-center justify-center p-gutter-md z-20" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scansiona codice a barre"
        className="w-full max-w-md bg-surface border border-divider rounded-lg overflow-hidden flex flex-col"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <header className="px-page-margin py-gutter-md border-b border-divider flex items-center justify-between gap-gutter-md bg-surface">
          <div className="flex items-center gap-gutter-sm">
            <ScanIcon size={22} className="text-primary" />
            <h2 className="font-headline text-headline-md text-on-surface">Scansiona codice a barre</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-md bg-surface text-on-surface border border-outline hover:bg-background transition-colors duration-state-change"
          >
            Annulla
          </button>
        </header>

        <main className="flex-1 flex flex-col justify-between p-page-margin gap-gutter-lg">
          {cameraStatus === 'unavailable' ? (
            <p className="rounded-sm bg-critical text-on-critical px-gutter-md py-gutter-sm font-label text-label-sm">
              Fotocamera non disponibile{cameraError !== null ? `: ${cameraError}` : '.'} Usa il campo manuale qui
              sotto.
            </p>
          ) : (
            <div className="flex-1 min-h-[280px] rounded-lg bg-scrim border border-outline relative flex flex-col items-center justify-center p-gutter-xl overflow-hidden">
              <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover" />
              <div className="w-full max-w-[260px] h-[140px] rounded-md border-2 border-accent relative z-10" aria-hidden="true" />
              <p className="relative z-10 mt-gutter-lg font-body text-body-md text-on-surface text-center">
                Inquadra il codice a barre
              </p>
            </div>
          )}

          {cameraStatus === 'requesting' && (
            <p className="font-label text-label-sm text-on-surface-muted text-center">Richiesta accesso alla fotocamera…</p>
          )}
          {cameraError !== null && cameraStatus === 'active' && (
            <p className="rounded-sm bg-critical text-on-critical px-gutter-md py-gutter-sm font-label text-label-sm">
              {cameraError}
            </p>
          )}

          <form
            onSubmit={(event) => {
              handleManualSubmit(event);
            }}
            className="bg-background border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
          >
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md uppercase text-on-surface-muted">Oppure digita il codice</span>
              <input
                type="text"
                value={manualCode}
                onChange={(event) => {
                  setManualCode(event.target.value);
                }}
                placeholder="Digita o incolla il codice (SKU)"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-md bg-surface text-on-surface placeholder:text-on-surface-muted border border-outline focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none font-mono text-mono-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-md bg-surface text-on-surface border border-outline hover:bg-background transition-colors duration-state-change"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-md bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change"
              >
                Conferma
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}

export default BarcodeScanView;
