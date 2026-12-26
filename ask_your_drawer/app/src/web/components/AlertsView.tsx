import { PRODUCT_FORM_LABELS } from '../../shared/api';
import { formatDate } from '../format';
import { CheckIcon, RefreshIcon } from '../icons';
import { useAlerts } from '../queries';

export function AlertsView() {
  const { data, error, isFetching, refetch } = useAlerts();

  if (error !== null) {
    return (
      <p className="bg-critical text-on-critical rounded-md px-gutter-md py-gutter-sm">
        {error.message}
      </p>
    );
  }

  if (data === undefined) {
    return <p className="font-body text-body-md text-on-surface-muted">Caricamento…</p>;
  }

  const { lowStock, expiring, settings } = data;
  const isEmpty = lowStock.length === 0 && expiring.length === 0;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-sm text-on-surface-muted">
          {isFetching ? 'Aggiornamento…' : 'Aggiornato'}
        </span>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md text-primary hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
          onClick={() => {
            refetch();
          }}
        >
          <RefreshIcon size={18} />
          <span className="font-body text-body-md font-medium">Aggiorna</span>
        </button>
      </div>

      <p className="font-label text-label-sm text-on-surface-muted">
        Soglia globale: {settings.lowStockThreshold} pezzi · finestra scadenze:{' '}
        {settings.expiryWarningDays} giorni. Si cambiano nelle opzioni dell'add-on.
      </p>

      {isEmpty ? (
        <section className="bg-surface border border-outline rounded-lg px-gutter-xl py-section text-center flex flex-col items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-success text-on-success">
            <CheckIcon size={22} />
          </span>
          <p className="font-body text-body-md text-on-surface">Nessun avviso al momento</p>
        </section>
      ) : (
        <>
          {lowStock.length > 0 && (
            <section
              aria-labelledby="low-stock-heading"
              className="bg-surface border border-outline rounded-lg overflow-hidden"
            >
              <div className="px-gutter-lg py-gutter-md border-b border-divider flex items-center justify-between">
                <h2 id="low-stock-heading" className="font-headline text-headline-md text-on-surface">
                  Scorte basse
                </h2>
                <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                  {lowStock.length} prodotti
                </span>
              </div>
              <ul className="divide-y divide-divider">
                {lowStock.map(({ product, threshold }) => (
                  <li
                    key={product.id}
                    className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-gutter-sm flex-wrap">
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {product.sku}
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
                        {product.strength ? ` ${product.strength}` : ''}
                      </span>
                      <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                        Soglia: {threshold} ({PRODUCT_FORM_LABELS[product.form]})
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-body text-body-md font-semibold text-on-critical tabular-nums">
                        {product.stock}
                      </span>
                      <span className="block font-label text-label-sm text-on-surface-muted">
                        rimasti
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {expiring.length > 0 && (
            <section
              aria-labelledby="expiring-heading"
              className="bg-surface border border-outline rounded-lg overflow-hidden"
            >
              <div className="px-gutter-lg py-gutter-md border-b border-divider flex items-center justify-between">
                <h2 id="expiring-heading" className="font-headline text-headline-md text-on-surface">
                  Lotti in scadenza
                </h2>
                <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                  {expiring.length} lotti
                </span>
              </div>
              <ul className="divide-y divide-divider">
                {expiring.map((batch) => (
                  <li
                    key={batch.batchId}
                    className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-gutter-sm flex-wrap">
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {batch.lotNumber}
                        </span>
                        {batch.expired ? (
                          <span
                            role="status"
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-critical text-on-critical"
                          >
                            <span className="font-label text-label-sm font-medium whitespace-nowrap">
                              Scaduto
                            </span>
                          </span>
                        ) : (
                          <span
                            role="status"
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning text-on-warning"
                          >
                            <span className="font-label text-label-sm font-medium whitespace-nowrap">
                              In scadenza
                            </span>
                          </span>
                        )}
                      </div>
                      <span className="font-body text-body-md font-medium text-on-surface">
                        {batch.name}
                      </span>
                      <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                        Scad. {formatDate(batch.expiryDate)} · Qtà {batch.quantity}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
