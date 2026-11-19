import { createShare, fetchSharedPack } from '@/utils/api';
import type { SharedPack } from '@bt/types';
import { skipToken, useMutation, useQuery, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';

export function useCreateShare(): UseMutationResult<string, Error, SharedPack> {
  return useMutation({ mutationFn: createShare });
}

export function useSharedPack(code: string | undefined): UseQueryResult<SharedPack, Error> {
  return useQuery({
    queryKey: ['shared-pack', code],
    queryFn: code ? ({ signal }): Promise<SharedPack> => fetchSharedPack(code, signal) : skipToken,
    staleTime: Infinity,
    retry: false,
  });
}
