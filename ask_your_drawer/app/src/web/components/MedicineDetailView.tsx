import type { Product } from '../../shared/api';
import { PRODUCT_FORM_LABELS } from '../../shared/api';
import { ArrowLeftIcon, SendIcon } from '../icons';

interface Props {
  product: Product;
  onBack: () => void;
}

/**
 * Bugiardino e Q&A non sono ancora collegati a una fonte dati reale: questa
 * vista mostra onestamente lo stato "non disponibile" invece di inventare un
 * testo di foglietto illustrativo o risposte AI finte. Il recupero automatico
 * del bugiardino alla scansione del codice a barre è previsto ma non ancora
 * implementato.
 */
export function MedicineDetailView({ product, onBack }: Props) {
  return (
    <>
      <header className="flex items-start gap-gutter-md pb-gutter-md border-b border-divider">
        <button
          type="button"
          aria-label="Torna all'inventario"
          onClick={onBack}
          className="inline-flex items-center justify-center w-[44px] h-[44px] shrink-0 rounded-md bg-surface text-on-surface border border-outline hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
        >
          <ArrowLeftIcon size={20} />
        </button>

        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <h1 className="font-headline text-headline-lg text-on-surface">{product.name}</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            {[product.strength, PRODUCT_FORM_LABELS[product.form]].filter(Boolean).join(' · ')} ·{' '}
            <span className="font-mono text-mono-sm">{product.sku}</span>
          </p>
        </div>
      </header>

      <main className="flex flex-col gap-gutter-xl">
        <section
          aria-labelledby="leaflet-heading"
          className="bg-surface border border-outline rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs border-b border-divider pb-gutter-md">
            <h2 id="leaflet-heading" className="font-headline text-headline-md text-on-surface">
              Bugiardino
            </h2>
            <p className="font-label text-label-sm text-on-surface-muted">
              Testo ufficiale del foglietto illustrativo — non è un consiglio medico.
            </p>
          </div>

          <div className="rounded-md border border-dashed border-divider bg-background px-gutter-lg py-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
            <p className="font-body text-body-md text-on-surface">Non ancora disponibile per questo prodotto.</p>
            <p className="font-label text-label-sm text-on-surface-muted max-w-prose">
              In un prossimo aggiornamento il bugiardino verrà recuperato automaticamente quando il prodotto viene
              aggiunto tramite scansione del codice a barre.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="qa-heading"
          className="bg-surface border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="border-b border-divider pb-gutter-sm">
            <h2 id="qa-heading" className="font-headline text-headline-md text-on-surface">
              Fai una domanda
            </h2>
          </div>

          <p className="font-label text-label-sm text-on-surface-muted">
            Questa funzione sarà disponibile non appena il bugiardino sarà collegato a una fonte dati. Le risposte
            si baseranno solo sul testo ufficiale, non sostituiscono il parere di un medico o farmacista.
          </p>

          <div className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-divider">
            <label htmlFor="qa-input" className="sr-only">
              Fai una domanda su questo farmaco
            </label>
            <input
              id="qa-input"
              type="text"
              disabled
              placeholder="Disponibile quando il bugiardino sarà collegato…"
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-md bg-background text-on-surface-muted placeholder:text-on-surface-muted border border-outline disabled:cursor-not-allowed font-body text-body-md"
            />
            <button
              type="button"
              disabled
              aria-label="Invia domanda"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-4 py-2.5 rounded-md bg-surface text-on-surface-muted border border-outline disabled:cursor-not-allowed shrink-0"
            >
              <SendIcon size={20} />
            </button>
          </div>
        </section>
      </main>
    </>
  );
}
