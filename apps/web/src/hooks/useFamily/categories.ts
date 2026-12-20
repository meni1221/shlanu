import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { CategoryKind, FamilyCategories } from '../../lib/types';
import { categoriesKey } from './keys';

const EMPTY_CATEGORIES: FamilyCategories = { task: [], event: [], expense: [] };

/** The categories this family added on top of the built-in presets. */
export const useFamilyCategories = () => {
  return useQuery({
    queryKey: categoriesKey,
    queryFn: async () =>
      (await api.get<{ data: FamilyCategories }>('/api/v1/families/categories')).data ??
      EMPTY_CATEGORIES,
    staleTime: 5 * 60 * 1000,
  });
};

/** Adds a custom category to the family and makes it available immediately. */
export const useAddCategory = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: { kind: CategoryKind; name: string }) =>
      api.post<{ data: FamilyCategories }>('/api/v1/families/categories', payload),
    onSuccess: (response) => {
      if (response?.data) client.setQueryData(categoriesKey, response.data);
      void client.invalidateQueries({ queryKey: categoriesKey });
    },
  });
};
