import type {
  Alerts,
  BarcodeLookupResult,
  Batch,
  BatchInput,
  Product,
  ProductInput,
  ProductPatch,
  SystemInfo,
} from '../shared/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * `document.baseURI` riflette il `<base href>` che il server inietta con il
 * path di ingress corrente. Costruendo le URL da lì, le chiamate restano
 * dentro il path dell'add-on senza che il frontend debba conoscerlo.
 */
function endpoint(path: string): string {
  return new URL(`api/${path}`, document.baseURI).toString();
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;

  const response = await fetch(endpoint(path), {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const payload: unknown = text === '' ? null : JSON.parse(text);

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload !== null && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Richiesta fallita (HTTP ${response.status})`;
    throw new ApiError(response.status, message);
  }

  return payload as T;
}

export const api = {
  info: () => request<SystemInfo>('info'),
  alerts: () => request<Alerts>('alerts'),

  listProducts: (search?: string) =>
    request<Product[]>(
      search === undefined || search === '' ? 'products' : `products?search=${encodeURIComponent(search)}`,
    ),
  createProduct: (input: ProductInput) => request<Product>('products', { method: 'POST', body: input }),
  updateProduct: (id: number, patch: ProductPatch) =>
    request<Product>(`products/${id}`, { method: 'PATCH', body: patch }),
  deleteProduct: (id: number) => request<void>(`products/${id}`, { method: 'DELETE' }),

  listBatches: (productId: number) => request<Batch[]>(`products/${productId}/batches`),
  createBatch: (productId: number, input: BatchInput) =>
    request<Batch>(`products/${productId}/batches`, { method: 'POST', body: input }),
  deleteBatch: (id: number) => request<void>(`batches/${id}`, { method: 'DELETE' }),

  lookupBarcode: (code: string) => request<BarcodeLookupResult>(`barcode-lookup?code=${encodeURIComponent(code)}`),
};
