import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Product } from '../../shared/api';
import { PRODUCT_FORM_LABELS } from '../../shared/api';
import { api } from '../api';
import { formatDate } from '../format';
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, ScanIcon, SearchIcon } from '../icons';
import { useDeleteProduct, useProducts } from '../queries';
import { BatchPanel } from './BatchPanel';
import { ProductForm, type ProductPrefill } from './ProductForm';

const BarcodeScanView = lazy(() => import('./BarcodeScanView'));

/** `null` = modale chiusa. */
type Editing = { kind: 'existing'; product: Product } | { kind: 'new'; prefill: ProductPrefill } | null;

interface Props {
  onOpenDetail: (product: Product) => void;
}

export function InventoryView({ onOpenDetail }: Props) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [scanning, setScanning] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const products = useProducts(query);
  const deleteProduct = useDeleteProduct();
  // Scansionare un secondo codice prima che il primo finisca di risolversi
  // (listProducts/lookupBarcode sono vere richieste di rete) non deve far sì
  // che l'esito della scansione più vecchia sovrascriva quello della più
  // recente: ogni chiamata controlla di essere ancora quella corrente prima
  // di toccare lo stato.
  const scanSeqRef = useRef(0);

  // Evita una richiesta per ogni tasto premuto.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [search]);

  async function handleDelete(product: Product): Promise<void> {
    const confirmed = window.confirm(`Eliminare "${product.name}" e tutti i suoi lotti?`);
    if (!confirmed) return;

    setActionError(null);
    try {
      await deleteProduct.mutateAsync(product.id);
      if (expandedId === product.id) setExpandedId(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    }
  }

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

  const rows = products.data ?? [];

  return (
    <section className="flex flex-col gap-gutter-lg">
      <section
        aria-label="Ricerca e azioni"
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
      >
        <div className="flex items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center flex-1">
            <span className="sr-only">Cerca per nome o SKU</span>
            <span className="absolute left-3.5 pointer-events-none text-on-surface-muted">
              <SearchIcon className="text-on-surface-muted" size={20} />
            </span>
            <input
              type="search"
              placeholder="Cerca per nome o SKU…"
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-md bg-surface text-on-surface placeholder:text-on-surface-muted border border-outline focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none font-body text-body-md"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              aria-label="Cerca per nome o SKU"
            />
          </label>
          <button
            type="button"
            aria-label="Scansiona codice a barre"
            className="inline-flex items-center justify-center w-[44px] h-[44px] shrink-0 rounded-md bg-surface text-on-surface border border-outline hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
            onClick={() => {
              setScanning(true);
            }}
          >
            <ScanIcon size={20} />
          </button>
        </div>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-md bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-colors duration-state-change shrink-0"
          onClick={() => {
            setEditing({ kind: 'new', prefill: {} });
          }}
        >
          <PlusIcon size={20} />
          <span className="font-body text-body-md font-medium whitespace-nowrap">Nuovo prodotto</span>
        </button>
      </section>

      {actionError !== null && (
        <p className="bg-critical text-on-critical rounded-md px-gutter-md py-gutter-sm">{actionError}</p>
      )}
      {products.error !== null && (
        <p className="bg-critical text-on-critical rounded-md px-gutter-md py-gutter-sm">
          {products.error.message}
        </p>
      )}

      <section aria-label="Elenco prodotti" className="bg-surface border border-outline rounded-lg overflow-hidden">
        <div className="px-gutter-lg py-gutter-md border-b border-divider flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-on-surface">Prodotti in archivio</h2>
          <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
            {`${String(rows.length)} prodotti`}
          </span>
        </div>

        {products.isLoading ? (
          <p className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-muted">Caricamento…</p>
        ) : rows.length === 0 ? (
          <p className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-muted">
            {query === '' ? 'Nessun prodotto in archivio. Creane uno per iniziare.' : 'Nessun risultato.'}
          </p>
        ) : (
          <ul className="divide-y divide-divider">
            {rows.map((product) => {
              const threshold = product.reorderLevel;
              const low = threshold > 0 && product.stock <= threshold;
              const isExpanded = expandedId === product.id;

              return (
                <li key={product.id}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    className="row-toggle w-full text-left px-gutter-lg py-gutter-md hover:bg-background/60 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    onClick={() => {
                      setExpandedId(isExpanded ? null : product.id);
                    }}
                  >
                    <div className="flex items-start justify-between gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <div className="flex items-center gap-gutter-sm flex-wrap">
                          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                            {product.sku}
                          </span>
                          <span className="font-label text-label-sm text-on-surface-muted">
                            {PRODUCT_FORM_LABELS[product.form]}
                          </span>
                          {product.prescriptionRequired && (
                            <span
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent text-on-accent"
                              title="Richiede ricetta"
                            >
                              <span className="font-label text-label-sm font-medium">Rx</span>
                            </span>
                          )}
                        </div>
                        <span className="font-body text-body-md font-medium text-on-surface">
                          {product.name}
                          {product.strength !== null && ` ${product.strength}`}
                        </span>
                        <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                          {`Prossima scadenza: ${formatDate(product.nextExpiry)}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-sm shrink-0 pt-1">
                        <div className="text-right">
                          <span
                            className={`font-body text-body-md font-semibold tabular-nums ${low ? 'text-on-critical' : 'text-on-surface'}`}
                          >
                            {product.stock}
                          </span>
                          <span className="block font-label text-label-sm text-on-surface-muted">
                            {threshold > 0 ? `/ ${String(threshold)}` : 'in giacenza'}
                          </span>
                        </div>
                        {isExpanded ? (
                          <ChevronUpIcon className="text-on-surface-muted" size={20} />
                        ) : (
                          <ChevronDownIcon className="text-on-surface-muted" size={20} />
                        )}
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="flex flex-col">
                      <div className="flex items-center gap-gutter-sm px-gutter-lg pt-gutter-md">
                        <button
                          type="button"
                          className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-md border border-outline bg-surface text-on-surface hover:bg-background"
                          onClick={() => {
                            setEditing({ kind: 'existing', product });
                          }}
                        >
                          Modifica
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-md border border-outline bg-surface text-on-critical hover:bg-critical"
                          onClick={() => {
                            void handleDelete(product);
                          }}
                        >
                          Elimina
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-md text-primary hover:bg-accent/30"
                          onClick={() => {
                            onOpenDetail(product);
                          }}
                        >
                          Bugiardino e domande
                        </button>
                      </div>
                      <BatchPanel product={product} onChanged={() => {}} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editing !== null && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            setEditing(null);
          }}
        >
          <div
            className="contents"
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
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
          </div>
        </div>
      )}

      {scanning && (
        <Suspense fallback={null}>
          <BarcodeScanView
            onDetected={(code) => {
              void handleScanned(code);
            }}
            onClose={() => {
              setScanning(false);
            }}
          />
        </Suspense>
      )}

      {lookingUp && (
        <div className="fixed inset-0 bg-scrim/75 flex items-center justify-center p-gutter-md z-20" role="presentation">
          <div className="w-full max-w-sm bg-surface border border-divider rounded-lg p-gutter-xl flex flex-col items-center gap-gutter-md">
            <p className="font-body text-body-md text-on-surface text-center">Sto cercando il prodotto…</p>
          </div>
        </div>
      )}
    </section>
  );
}
