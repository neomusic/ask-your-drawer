import { lazy, Suspense, useEffect, useState } from 'react';
import type { Product } from '../../shared/api';
import { PRODUCT_FORM_LABELS } from '../../shared/api';
import { api } from '../api';
import { formatDate } from '../format';
import { useResource } from '../hooks/useResource';
import { BatchPanel } from './BatchPanel';
import { ProductForm } from './ProductForm';

const BarcodeScanView = lazy(() => import('./BarcodeScanView'));

/** `null` = modale chiusa. */
type Editing = { kind: 'existing'; product: Product } | { kind: 'new'; sku?: string } | null;

export function InventoryView() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [scanning, setScanning] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const products = useResource(`products:${query}`, () => api.listProducts(query));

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
      await api.deleteProduct(product.id);
      if (expandedId === product.id) setExpandedId(null);
      products.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    }
  }

  /** Codice letto dalla fotocamera o digitato manualmente nel modale di scan. */
  async function handleScanned(rawCode: string): Promise<void> {
    setScanning(false);
    setActionError(null);

    try {
      const matches = await api.listProducts(rawCode);
      // L'endpoint fa substring match su sku/nome: il filtro esatto va fatto qui.
      const existing = matches.find((product) => product.sku === rawCode);

      if (existing !== undefined) {
        setSearch(rawCode);
        setQuery(rawCode);
        setExpandedId(existing.id);
      } else {
        setEditing({ kind: 'new', sku: rawCode });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    }
  }

  const rows = products.data ?? [];

  return (
    <section className="stack">
      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Cerca per nome o SKU…"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
          aria-label="Cerca prodotti"
        />
        <button
          type="button"
          className="button button-ghost"
          onClick={() => {
            setScanning(true);
          }}
        >
          Scansiona codice
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            setEditing({ kind: 'new' });
          }}
        >
          Nuovo prodotto
        </button>
      </div>

      {actionError !== null && <p className="notice notice-error">{actionError}</p>}
      {products.error !== null && <p className="notice notice-error">{products.error}</p>}

      {products.loading && products.data === null ? (
        <p className="notice">Caricamento…</p>
      ) : rows.length === 0 ? (
        <p className="notice">
          {query === '' ? 'Nessun prodotto in archivio. Creane uno per iniziare.' : 'Nessun risultato.'}
        </p>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Prodotto</th>
                <th scope="col">Forma</th>
                <th scope="col" className="numeric">
                  Scorta
                </th>
                <th scope="col">Prossima scadenza</th>
                <th scope="col">
                  <span className="sr-only">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((product) => {
                const threshold = product.reorderLevel;
                const low = threshold > 0 && product.stock <= threshold;
                const isExpanded = expandedId === product.id;

                return [
                  <tr key={product.id} className={isExpanded ? 'row-expanded' : undefined}>
                    <td className="mono">{product.sku}</td>
                    <td>
                      <button
                        type="button"
                        className="link"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setExpandedId(isExpanded ? null : product.id);
                        }}
                      >
                        {product.name}
                      </button>
                      {product.strength !== null && <span className="muted"> {product.strength}</span>}
                      {product.prescriptionRequired && (
                        <span className="chip" title="Richiede ricetta">
                          Rx
                        </span>
                      )}
                    </td>
                    <td>{PRODUCT_FORM_LABELS[product.form]}</td>
                    <td className="numeric">
                      <span className={low ? 'stock stock-low' : 'stock'}>{product.stock}</span>
                      {threshold > 0 && <span className="muted"> / {threshold}</span>}
                    </td>
                    <td>{formatDate(product.nextExpiry)}</td>
                    <td className="actions">
                      <button
                        type="button"
                        className="button button-ghost"
                        onClick={() => {
                          setEditing({ kind: 'existing', product });
                        }}
                      >
                        Modifica
                      </button>
                      <button
                        type="button"
                        className="button button-ghost button-danger"
                        onClick={() => {
                          void handleDelete(product);
                        }}
                      >
                        Elimina
                      </button>
                    </td>
                  </tr>,
                  isExpanded ? (
                    <tr key={`${String(product.id)}-batches`} className="row-detail">
                      <td colSpan={6}>
                        <BatchPanel
                          product={product}
                          onChanged={() => {
                            products.reload();
                          }}
                        />
                      </td>
                    </tr>
                  ) : null,
                ];
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing !== null && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            setEditing(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={editing.kind === 'new' ? 'Nuovo prodotto' : 'Modifica prodotto'}
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
            <ProductForm
              key={editing.kind === 'new' ? (editing.sku ?? 'new') : editing.product.id}
              product={editing.kind === 'existing' ? editing.product : null}
              initialSku={editing.kind === 'new' ? editing.sku : undefined}
              onSaved={() => {
                setEditing(null);
                products.reload();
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
    </section>
  );
}
