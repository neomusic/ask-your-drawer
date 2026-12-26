import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BatchInput, ProductInput, ProductPatch } from '../shared/api';
import { api } from './api';

export const queryKeys = {
  info: ['info'] as const,
  alerts: ['alerts'] as const,
  products: (search: string) => ['products', search] as const,
  batches: (productId: number) => ['batches', productId] as const,
};

export function useSystemInfo() {
  return useQuery({ queryKey: queryKeys.info, queryFn: api.info });
}

export function useAlerts() {
  return useQuery({ queryKey: queryKeys.alerts, queryFn: api.alerts });
}

export function useProducts(search: string) {
  return useQuery({ queryKey: queryKeys.products(search), queryFn: () => api.listProducts(search) });
}

export function useBatches(productId: number) {
  return useQuery({ queryKey: queryKeys.batches(productId), queryFn: () => api.listBatches(productId) });
}

/**
 * Lo stock e la prossima scadenza di un prodotto sono derivati dai suoi lotti:
 * ogni mutazione di lotti invalida anche l'elenco prodotti, non solo i lotti.
 * Centralizzato qui perche' nessun componente deve ricordarsi di farlo.
 */
function useInvalidateProductsAndAlerts() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.alerts });
  };
}

export function useCreateProduct() {
  const invalidate = useInvalidateProductsAndAlerts();
  return useMutation({
    mutationFn: (input: ProductInput) => api.createProduct(input),
    onSuccess: invalidate,
  });
}

export function useUpdateProduct() {
  const invalidate = useInvalidateProductsAndAlerts();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: ProductPatch }) => api.updateProduct(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteProduct() {
  const invalidate = useInvalidateProductsAndAlerts();
  return useMutation({
    mutationFn: (id: number) => api.deleteProduct(id),
    onSuccess: invalidate,
  });
}

export function useCreateBatch(productId: number) {
  const queryClient = useQueryClient();
  const invalidateProducts = useInvalidateProductsAndAlerts();
  return useMutation({
    mutationFn: (input: BatchInput) => api.createBatch(productId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.batches(productId) });
      invalidateProducts();
    },
  });
}

export function useDeleteBatch(productId: number) {
  const queryClient = useQueryClient();
  const invalidateProducts = useInvalidateProductsAndAlerts();
  return useMutation({
    mutationFn: (batchId: number) => api.deleteBatch(batchId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.batches(productId) });
      invalidateProducts();
    },
  });
}
