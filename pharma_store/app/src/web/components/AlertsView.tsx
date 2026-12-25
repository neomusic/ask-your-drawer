import { PRODUCT_FORM_LABELS } from '../../shared/api';
import { api } from '../api';
import { formatDate, formatRelativeExpiry } from '../format';
import { useResource } from '../hooks/useResource';

export function AlertsView() {
  const alerts = useResource('alerts', () => api.alerts());

  if (alerts.error !== null) {
    return <p className="notice notice-error">{alerts.error}</p>;
  }
  if (alerts.data === null) {
    return <p className="notice">Caricamento…</p>;
  }

  const { lowStock, expiring, settings } = alerts.data;

  return (
    <div className="stack">
      <div className="toolbar">
        <p className="muted">
          Soglia globale: {settings.lowStockThreshold} pezzi · finestra scadenze:{' '}
          {settings.expiryWarningDays} giorni. Si cambiano nelle opzioni dell'add-on.
        </p>
        <button type="button" className="button button-ghost" onClick={alerts.reload}>
          Aggiorna
        </button>
      </div>

      <section className="stack">
        <h2>Scorte basse ({lowStock.length})</h2>
        {lowStock.length === 0 ? (
          <p className="muted">Nessun prodotto sotto soglia.</p>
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
                  <th scope="col" className="numeric">
                    Soglia
                  </th>
                </tr>
              </thead>
              <tbody>
                {lowStock.map(({ product, threshold }) => (
                  <tr key={product.id}>
                    <td className="mono">{product.sku}</td>
                    <td>{product.name}</td>
                    <td>{PRODUCT_FORM_LABELS[product.form]}</td>
                    <td className="numeric">
                      <span className="stock stock-low">{product.stock}</span>
                    </td>
                    <td className="numeric">{threshold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="stack">
        <h2>Lotti in scadenza ({expiring.length})</h2>
        {expiring.length === 0 ? (
          <p className="muted">Nessun lotto in scadenza nella finestra configurata.</p>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">SKU</th>
                  <th scope="col">Prodotto</th>
                  <th scope="col">Lotto</th>
                  <th scope="col">Scadenza</th>
                  <th scope="col" className="numeric">
                    Quantità
                  </th>
                </tr>
              </thead>
              <tbody>
                {expiring.map((batch) => (
                  <tr key={batch.batchId}>
                    <td className="mono">{batch.sku}</td>
                    <td>{batch.name}</td>
                    <td className="mono">{batch.lotNumber}</td>
                    <td>
                      {formatDate(batch.expiryDate)}{' '}
                      <span className={batch.expired ? 'chip chip-danger' : 'chip chip-warn'}>
                        {formatRelativeExpiry(batch.expiryDate)}
                      </span>
                    </td>
                    <td className="numeric">{batch.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
