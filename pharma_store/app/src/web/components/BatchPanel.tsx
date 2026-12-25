import { useState, type FormEvent } from 'react';
import type { Batch, Product } from '../../shared/api';
import { api } from '../api';
import { daysUntil, formatDate, formatRelativeExpiry, todayIso } from '../format';
import { useResource } from '../hooks/useResource';

interface Props {
  product: Product;
  /** Chiamata dopo ogni modifica: la scorta del prodotto va ricalcolata. */
  onChanged: () => void;
}

export function BatchPanel({ product, onChanged }: Props) {
  const batches = useResource(`batches:${String(product.id)}`, () => api.listBatches(product.id));

  const [lotNumber, setLotNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState(todayIso);
  const [quantity, setQuantity] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleAdd(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await api.createBatch(product.id, {
        lotNumber: lotNumber.trim(),
        expiryDate,
        quantity: Number.parseInt(quantity, 10) || 0,
      });
      setLotNumber('');
      setQuantity('0');
      batches.reload();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(batch: Batch): Promise<void> {
    setError(null);
    try {
      await api.deleteBatch(batch.id);
      batches.reload();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  const rows = batches.data ?? [];

  return (
    <div className="panel stack">
      <h3>Lotti di {product.name}</h3>

      {error !== null && <p className="notice notice-error">{error}</p>}
      {batches.error !== null && <p className="notice notice-error">{batches.error}</p>}

      {batches.loading && batches.data === null ? (
        <p className="muted">Caricamento lotti…</p>
      ) : rows.length === 0 ? (
        <p className="muted">Nessun lotto registrato.</p>
      ) : (
        <table className="table table-compact">
          <thead>
            <tr>
              <th scope="col">Lotto</th>
              <th scope="col">Scadenza</th>
              <th scope="col" className="numeric">
                Quantità
              </th>
              <th scope="col">
                <span className="sr-only">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((batch) => {
              const days = daysUntil(batch.expiryDate);
              return (
                <tr key={batch.id}>
                  <td className="mono">{batch.lotNumber}</td>
                  <td>
                    {formatDate(batch.expiryDate)}{' '}
                    <span className={days < 0 ? 'chip chip-danger' : days <= 30 ? 'chip chip-warn' : 'muted'}>
                      {formatRelativeExpiry(batch.expiryDate)}
                    </span>
                  </td>
                  <td className="numeric">{batch.quantity}</td>
                  <td className="actions">
                    <button
                      type="button"
                      className="button button-ghost button-danger"
                      onClick={() => {
                        void handleDelete(batch);
                      }}
                    >
                      Elimina
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <form
        className="inline-form"
        onSubmit={(event) => {
          void handleAdd(event);
        }}
      >
        <label className="field">
          <span>Numero lotto</span>
          <input
            className="input"
            required
            maxLength={64}
            value={lotNumber}
            onChange={(event) => {
              setLotNumber(event.target.value);
            }}
          />
        </label>
        <label className="field">
          <span>Scadenza</span>
          <input
            className="input"
            type="date"
            required
            value={expiryDate}
            onChange={(event) => {
              setExpiryDate(event.target.value);
            }}
          />
        </label>
        <label className="field">
          <span>Quantità</span>
          <input
            className="input"
            type="number"
            min={0}
            step={1}
            required
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Aggiunta…' : 'Aggiungi lotto'}
        </button>
      </form>
    </div>
  );
}
