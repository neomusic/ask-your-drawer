import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BarcodeFormat, BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { DecodeHintType, NotFoundException } from '@zxing/library';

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
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal stack"
        role="dialog"
        aria-modal="true"
        aria-label="Scansiona codice a barre"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <h2>Scansiona codice a barre</h2>

        {cameraStatus === 'unavailable' ? (
          <p className="notice notice-error">
            Fotocamera non disponibile{cameraError !== null ? `: ${cameraError}` : '.'} Usa il campo manuale qui
            sotto.
          </p>
        ) : (
          <div className="scan-viewport">
            <video ref={videoRef} className="scan-video" autoPlay playsInline muted />
            <div className="scan-overlay" aria-hidden="true" />
          </div>
        )}

        {cameraStatus === 'requesting' && <p className="notice">Richiesta accesso alla fotocamera…</p>}
        {cameraError !== null && cameraStatus === 'active' && <p className="notice notice-error">{cameraError}</p>}

        <form
          className="inline-form"
          onSubmit={(event) => {
            handleManualSubmit(event);
          }}
        >
          <label className="field field-wide">
            <span>Codice (SKU)</span>
            <input
              className="input"
              value={manualCode}
              onChange={(event) => {
                setManualCode(event.target.value);
              }}
              placeholder="Digita o incolla il codice"
            />
          </label>
          <button type="submit" className="button button-primary">
            Conferma
          </button>
        </form>

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
}

export default BarcodeScanView;
