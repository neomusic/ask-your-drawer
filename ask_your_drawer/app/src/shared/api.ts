/**
 * Contratto dell'API, condiviso tra server e frontend.
 *
 * È l'unico file importato da entrambe le parti: se cambi una forma qui, sia
 * `npm run typecheck` del server sia quello del web ti dicono dove aggiornare.
 *
 * Nota sugli import: il server usa la risoluzione NodeNext e importa
 * `../shared/api.js`, il frontend usa quella del bundler e importa
 * `../../shared/api`. Stesso file, due convenzioni di toolchain.
 */

export const PRODUCT_FORMS = [
  'tablet',
  'capsule',
  'syrup',
  'injection',
  'cream',
  'drops',
  'spray',
  'other',
] as const;

export type ProductForm = (typeof PRODUCT_FORMS)[number];

/** Etichette italiane per le forme farmaceutiche. */
export const PRODUCT_FORM_LABELS: Record<ProductForm, string> = {
  tablet: 'Compresse',
  capsule: 'Capsule',
  syrup: 'Sciroppo',
  injection: 'Iniettabile',
  cream: 'Crema',
  drops: 'Gocce',
  spray: 'Spray',
  other: 'Altro',
};

export interface Product {
  id: number;
  sku: string;
  name: string;
  form: ProductForm;
  strength: string | null;
  manufacturer: string | null;
  prescriptionRequired: boolean;
  /** 0 = usa la soglia globale dell'add-on. */
  reorderLevel: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  /** Somma delle quantità di tutti i lotti. */
  stock: number;
  batchCount: number;
  /** Scadenza più vicina tra i lotti con quantità > 0. */
  nextExpiry: string | null;
}

export interface Batch {
  id: number;
  productId: number;
  lotNumber: string;
  /** `YYYY-MM-DD` */
  expiryDate: string;
  quantity: number;
  createdAt: string;
}

export interface ProductInput {
  sku: string;
  name: string;
  form?: ProductForm;
  strength?: string | null;
  manufacturer?: string | null;
  prescriptionRequired?: boolean;
  reorderLevel?: number;
  notes?: string | null;
}

export type ProductPatch = Partial<ProductInput>;

export interface BatchInput {
  lotNumber: string;
  expiryDate: string;
  quantity: number;
}

export interface LowStockAlert {
  product: Product;
  /** Soglia effettivamente applicata a questo prodotto. */
  threshold: number;
}

export interface ExpiringBatch {
  batchId: number;
  productId: number;
  sku: string;
  name: string;
  lotNumber: string;
  expiryDate: string;
  quantity: number;
  expired: boolean;
}

export interface Settings {
  expiryWarningDays: number;
  lowStockThreshold: number;
}

export interface Alerts {
  lowStock: LowStockAlert[];
  expiring: ExpiringBatch[];
  settings: Settings;
}

export interface IngressUserInfo {
  id: string | null;
  username: string | null;
  displayName: string | null;
}

export interface SystemInfo {
  version: string;
  user: IngressUserInfo;
  settings: Settings;
}

export interface ApiErrorBody {
  error: string;
}

export interface BarcodeLookupResult {
  found: boolean;
  name?: string;
  manufacturer?: string;
  form?: ProductForm;
  strength?: string;
}
