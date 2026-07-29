import { useQuery } from '@tanstack/react-query';
import type { AdviceRequest, AdviceResult } from '@persona/types';
import { requestAdvice } from './advisor-api';

/**
 * Run an advice request. Keyed on the full request (including `avoid`) so
 * rejecting a look and re-asking produces a fresh call while identical asks stay
 * cached; `retry` rides out the free-tier's bursty 429s.
 */
export function useAdvice(request: AdviceRequest | null) {
  return useQuery<AdviceResult>({
    queryKey: ['advisor', request],
    queryFn: () => requestAdvice(request as AdviceRequest),
    enabled: request !== null,
    staleTime: 5 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 2,
    refetchOnWindowFocus: false,
  });
}
