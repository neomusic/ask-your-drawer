import { useForm } from '@tanstack/react-form';
import type { Batch, Product } from '../../shared/api';
import { daysUntil, formatDate, formatRelativeExpiry, todayIso } from '../format';
import { TrashIcon } from '../icons';
import { useBatches, useCreateBatch, useDeleteBatch } from '../queries';

interface Props {
  product: Product;
  /** Chiamata dopo ogni modifica: la scorta del prodotto va ricalcolata. */
  onChanged: () => void;
}

const inputClassName =
  'w-full min-h-[44px] px-3 py-2 rounded-md bg-surface text-on-surface placeholder:text-on-surface-muted border border-outline focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none font-body text-body-md';

export function BatchPanel({ product, onChanged }: Props) {
  const batches = useBatches(product.id);
  const createBatch = useCreateBatch(product.id);
  const deleteBatch = useDeleteBatch(product.id);

  const form = useForm({
    defaultValues: { lotNumber: '', expiryDate: todayIso(), quantity: '0' },
    onSubmit: async ({ value }) => {
      await createBatch.mutateAsync({
        lotNumber: value.lotNumber.trim(),
        expiryDate: value.expiryDate,
        quantity: Number.parseInt(value.quantity, 10) || 0,
      });
      form.reset();
      onChanged();
    },
  });

  async function handleDelete(batch: Batch): Promise<void> {
    await deleteBatch.mutateAsync(batch.id);
    onChanged();
  }

  const rows = batches.data ?? [];
  const mutationError = createBatch.error ?? deleteBatch.error;

  return (
    <div className="bg-background border-t border-divider px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      <h3 className="font-label text-label-md uppercase text-on-surface-muted">Lotti di {product.name}</h3>

      {mutationError !== null && mutationError !== undefined && (
        <p className="bg-critical text-on-critical rounded-md px-gutter-md py-gutter-sm">{mutationError.message}</p>
      )}
      {batches.error !== null && batches.error !== undefined && (
        <p className="bg-critical text-on-critical rounded-md px-gutter-md py-gutter-sm">{batches.error.message}</p>
      )}

      {rows.length === 0 ? (
        <p className="font-label text-label-sm text-on-surface-muted">Nessun lotto registrato.</p>
      ) : (
        <div className="bg-surface border border-divider rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-divider bg-background/40">
                <th scope="col" className="py-2.5 px-3 font-label text-label-sm uppercase text-on-surface-muted">
                  Lotto
                </th>
                <th scope="col" className="py-2.5 px-2 font-label text-label-sm uppercase text-on-surface-muted">
                  Scadenza
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-2 font-label text-label-sm uppercase text-on-surface-muted text-right"
                >
                  Qtà
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-2 font-label text-label-sm uppercase text-on-surface-muted text-right"
                >
                  <span className="sr-only">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {rows.map((batch) => {
                const days = daysUntil(batch.expiryDate);
                return (
                  <tr key={batch.id}>
                    <td className="py-3 px-3 align-middle">
                      <span className="font-mono text-mono-sm text-on-surface tabular-nums block">
                        {batch.lotNumber}
                      </span>
                      {days < 0 ? (
                        <span
                          role="status"
                          className="inline-flex items-center mt-1 px-2.5 py-0.5 rounded-full bg-critical text-on-critical"
                        >
                          <span className="font-label text-label-sm font-medium whitespace-nowrap">Scaduto</span>
                        </span>
                      ) : days <= 30 ? (
                        <span
                          role="status"
                          className="inline-flex items-center mt-1 px-2.5 py-0.5 rounded-full bg-warning text-on-warning"
                        >
                          <span className="font-label text-label-sm font-medium whitespace-nowrap">In scadenza</span>
                        </span>
                      ) : (
                        <span className="font-label text-label-sm text-on-surface-muted block mt-0.5">
                          {formatRelativeExpiry(batch.expiryDate)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 align-middle font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
                      {formatDate(batch.expiryDate)}
                    </td>
                    <td className="py-3 px-2 align-middle font-body text-body-md text-on-surface tabular-nums text-right">
                      {batch.quantity}
                    </td>
                    <td className="py-3 px-2 align-middle text-right">
                      <button
                        type="button"
                        aria-label={`Elimina lotto ${batch.lotNumber}`}
                        onClick={() => {
                          void handleDelete(batch);
                        }}
                        className="inline-flex items-center justify-center w-[36px] h-[36px] rounded-sm text-on-critical hover:bg-critical focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-critical transition-colors duration-state-change"
                      >
                        <TrashIcon size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="bg-surface border border-divider rounded-lg p-gutter-md flex flex-col gap-gutter-md"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <span className="font-label text-label-md uppercase text-on-surface-muted">Aggiungi un lotto</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          <form.Field name="lotNumber">
            {(field) => (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-muted">Numero lotto</span>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={`${inputClassName} font-mono text-mono-sm`}
                />
              </label>
            )}
          </form.Field>

          <form.Field name="expiryDate">
            {(field) => (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-muted">Scadenza</span>
                <input
                  type="date"
                  required
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={`${inputClassName} tabular-nums`}
                />
              </label>
            )}
          </form.Field>

          <form.Field name="quantity">
            {(field) => (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-muted">Quantità</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={`${inputClassName} tabular-nums`}
                />
              </label>
            )}
          </form.Field>
        </div>
        <div className="flex justify-end">
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <button
                type="submit"
                disabled={isSubmitting || createBatch.isPending}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-md bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              >
                {isSubmitting ? 'Aggiunta…' : 'Aggiungi lotto'}
              </button>
            )}
          </form.Subscribe>
        </div>
      </form>
    </div>
  );
}
