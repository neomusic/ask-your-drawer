import { useState, type FormEvent } from 'react';
import type { Product, ProductForm as Form, ProductInput } from '../../shared/api';
import { PRODUCT_FORMS, PRODUCT_FORM_LABELS } from '../../shared/api';
import { api } from '../api';

interface Props {
  /** `null` per creare un nuovo prodotto. */
  product: Product | null;
  /** SKU da precompilare alla creazione, es. dopo una scansione senza prodotto corrispondente. */
  initialSku?: string;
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

function initialState(product: Product | null, initialSku?: string): FormState {
  if (product === null) {
    return {
      sku: initialSku ?? '',
      name: '',
      form: 'other',
      strength: '',
      manufacturer: '',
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

export function ProductForm({ product, initialSku, onSaved, onCancel }: Props) {
  const [state, setState] = useState<FormState>(() => initialState(product, initialSku));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function update(patch: Partial<FormState>): void {
    setState((previous) => ({ ...previous, ...patch }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const payload: ProductInput = {
      sku: state.sku.trim(),
      name: state.name.trim(),
      form: state.form,
      strength: emptyToNull(state.strength),
      manufacturer: emptyToNull(state.manufacturer),
      prescriptionRequired: state.prescriptionRequired,
      reorderLevel: Number.parseInt(state.reorderLevel, 10) || 0,
      notes: emptyToNull(state.notes),
    };

    try {
      if (product === null) {
        await api.createProduct(payload);
      } else {
        await api.updateProduct(product.id, payload);
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setSaving(false);
    }
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      <h2>{product === null ? 'Nuovo prodotto' : `Modifica ${product.name}`}</h2>

      {error !== null && <p className="notice notice-error">{error}</p>}

      <div className="field-grid">
        <label className="field">
          <span>SKU</span>
          <input
            className="input"
            required
            maxLength={64}
            value={state.sku}
            onChange={(event) => {
              update({ sku: event.target.value });
            }}
          />
        </label>

        <label className="field field-wide">
          <span>Nome</span>
          <input
            className="input"
            required
            maxLength={200}
            value={state.name}
            onChange={(event) => {
              update({ name: event.target.value });
            }}
          />
        </label>

        <label className="field">
          <span>Forma</span>
          <select
            className="input"
            value={state.form}
            onChange={(event) => {
              update({ form: event.target.value as Form });
            }}
          >
            {PRODUCT_FORMS.map((value) => (
              <option key={value} value={value}>
                {PRODUCT_FORM_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Dosaggio</span>
          <input
            className="input"
            maxLength={64}
            placeholder="es. 500 mg"
            value={state.strength}
            onChange={(event) => {
              update({ strength: event.target.value });
            }}
          />
        </label>

        <label className="field">
          <span>Produttore</span>
          <input
            className="input"
            maxLength={120}
            value={state.manufacturer}
            onChange={(event) => {
              update({ manufacturer: event.target.value });
            }}
          />
        </label>

        <label className="field">
          <span>Soglia di riordino</span>
          <input
            className="input"
            type="number"
            min={0}
            step={1}
            value={state.reorderLevel}
            onChange={(event) => {
              update({ reorderLevel: event.target.value });
            }}
          />
          <small className="muted">0 = usa la soglia globale dell'add-on</small>
        </label>

        <label className="field field-checkbox">
          <input
            type="checkbox"
            checked={state.prescriptionRequired}
            onChange={(event) => {
              update({ prescriptionRequired: event.target.checked });
            }}
          />
          <span>Richiede ricetta</span>
        </label>

        <label className="field field-wide">
          <span>Note</span>
          <textarea
            className="input"
            rows={3}
            maxLength={2000}
            value={state.notes}
            onChange={(event) => {
              update({ notes: event.target.value });
            }}
          />
        </label>
      </div>

      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel} disabled={saving}>
          Annulla
        </button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Salvataggio…' : 'Salva'}
        </button>
      </div>
    </form>
  );
}
