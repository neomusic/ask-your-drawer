import { useForm } from '@tanstack/react-form';
import type { Product, ProductForm as Form, ProductInput } from '../../shared/api';
import { PRODUCT_FORMS, PRODUCT_FORM_LABELS } from '../../shared/api';
import { CloseIcon } from '../icons';
import { useCreateProduct, useUpdateProduct } from '../queries';

export interface ProductPrefill {
  sku?: string;
  name?: string;
  manufacturer?: string;
  form?: Form;
  strength?: string;
  /** true solo se è stato tentato un lookup da barcode e non ha trovato nulla. */
  lookupMiss?: boolean;
}

interface Props {
  /** `null` per creare un nuovo prodotto. */
  product: Product | null;
  /** Dati da precompilare alla creazione, es. dopo una scansione (con o senza lookup riuscito). */
  prefill?: ProductPrefill;
  onSaved: () => void;
  onCancel: () => void;
}

interface FormState {
  sku: string;
  name: string;
  form: Form;
  strength: string;
  manufacturer: string;
  prescriptionRequired: boolean;
  reorderLevel: string;
  notes: string;
}

function initialState(product: Product | null, prefill?: ProductPrefill): FormState {
  if (product === null) {
    return {
      sku: prefill?.sku ?? '',
      name: prefill?.name ?? '',
      form: prefill?.form ?? 'other',
      strength: prefill?.strength ?? '',
      manufacturer: prefill?.manufacturer ?? '',
      prescriptionRequired: false,
      reorderLevel: '0',
      notes: '',
    };
  }
  return {
    sku: product.sku,
    name: product.name,
    form: product.form,
    strength: product.strength ?? '',
    manufacturer: product.manufacturer ?? '',
    prescriptionRequired: product.prescriptionRequired,
    reorderLevel: String(product.reorderLevel),
    notes: product.notes ?? '',
  };
}

/** I campi di testo vuoti vanno salvati come NULL, non come stringa vuota. */
function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

const inputClassName =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-md bg-surface text-on-surface placeholder:text-on-surface-muted border border-outline focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none font-body text-body-md';

export function ProductForm({ product, prefill, onSaved, onCancel }: Props) {
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const form = useForm({
    defaultValues: initialState(product, prefill),
    onSubmit: async ({ value }) => {
      const payload: ProductInput = {
        sku: value.sku.trim(),
        name: value.name.trim(),
        form: value.form,
        strength: emptyToNull(value.strength),
        manufacturer: emptyToNull(value.manufacturer),
        prescriptionRequired: value.prescriptionRequired,
        reorderLevel: Number.parseInt(value.reorderLevel, 10) || 0,
        notes: emptyToNull(value.notes),
      };

      if (product === null) {
        await createProduct.mutateAsync(payload);
      } else {
        await updateProduct.mutateAsync({ id: product.id, patch: payload });
      }
      onSaved();
    },
  });

  const error = createProduct.error ?? updateProduct.error;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
      className="w-full max-w-lg bg-surface border border-outline rounded-lg overflow-hidden my-auto"
    >
      <div className="px-gutter-lg py-gutter-md border-b border-divider flex items-center justify-between gap-gutter-md">
        <h1 id="modal-product-title" className="font-headline text-headline-md text-on-surface">
          {product === null ? 'Nuovo prodotto' : `Modifica ${product.name}`}
        </h1>
        <button
          type="button"
          aria-label="Chiudi"
          onClick={onCancel}
          className="inline-flex items-center justify-center w-[40px] h-[40px] rounded-md bg-surface text-on-surface border border-outline hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
        >
          <CloseIcon size={20} />
        </button>
      </div>

      <form
        className="p-gutter-lg flex flex-col gap-gutter-lg"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        {error !== null && error !== undefined && (
          <p className="notice notice-error">{error.message}</p>
        )}

        {product === null && prefill?.lookupMiss === true && (
          <p className="font-label text-label-sm text-on-surface-muted">
            Nessuna corrispondenza trovata per questo codice: compila i campi manualmente.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
          <form.Field name="sku">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">SKU</span>
                <input
                  type="text"
                  placeholder="es. MED-0104"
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

          <form.Field name="name">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">Nome</span>
                <input
                  type="text"
                  placeholder="es. Ibuprofene"
                  required
                  maxLength={200}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={inputClassName}
                />
              </label>
            )}
          </form.Field>

          <form.Field name="form">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">Forma</span>
                <select
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value as Form);
                  }}
                  onBlur={field.handleBlur}
                  className={inputClassName}
                >
                  {PRODUCT_FORMS.map((value) => (
                    <option key={value} value={value}>
                      {PRODUCT_FORM_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </form.Field>

          <form.Field name="strength">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">Dosaggio</span>
                <input
                  type="text"
                  placeholder="es. 500 mg"
                  maxLength={64}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={inputClassName}
                />
              </label>
            )}
          </form.Field>

          <form.Field name="manufacturer">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">Produttore</span>
                <input
                  type="text"
                  maxLength={120}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={inputClassName}
                />
              </label>
            )}
          </form.Field>

          <form.Field name="reorderLevel">
            {(field) => (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md uppercase text-on-surface-muted">
                  Soglia di riordino
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  onBlur={field.handleBlur}
                  className={`${inputClassName} tabular-nums`}
                />
                <small className="font-label text-label-sm text-on-surface-muted">
                  0 = usa la soglia globale dell'add-on
                </small>
              </label>
            )}
          </form.Field>
        </div>

        <form.Field name="prescriptionRequired">
          {(field) => (
            <label className="flex items-center justify-between gap-gutter-md min-h-[44px] cursor-pointer select-none">
              <span className="font-body text-body-md text-on-surface">Richiede ricetta</span>
              <span className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  role="switch"
                  checked={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.checked);
                  }}
                  onBlur={field.handleBlur}
                  className="sr-only peer"
                />
                <span className="w-11 h-6 rounded-full bg-background border border-outline transition-colors duration-state-change peer-checked:bg-primary peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:w-[18px] after:h-[18px] after:rounded-full after:bg-on-surface-muted after:transition-transform after:duration-state-change peer-checked:after:translate-x-5 peer-checked:after:bg-on-primary" />
              </span>
            </label>
          )}
        </form.Field>

        <form.Field name="notes">
          {(field) => (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md uppercase text-on-surface-muted">Note</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={field.state.value}
                onChange={(event) => {
                  field.handleChange(event.target.value);
                }}
                onBlur={field.handleBlur}
                className="w-full px-3.5 py-2.5 rounded-md bg-surface text-on-surface placeholder:text-on-surface-muted border border-outline focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none font-body text-body-md"
              />
            </label>
          )}
        </form.Field>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm pt-gutter-sm border-t border-divider">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-md bg-surface text-on-surface border border-outline hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
          >
            Annulla
          </button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <button
                type="submit"
                disabled={isSubmitting || createProduct.isPending || updateProduct.isPending}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-md bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              >
                {isSubmitting ? 'Salvataggio…' : 'Salva'}
              </button>
            )}
          </form.Subscribe>
        </div>
      </form>
    </div>
  );
}
