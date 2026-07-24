import { useMutation, useQuery } from '@tanstack/react-query';
import type { Measurement, SizeRecommendation } from '@persona/types';
import { getBodyProfile, listSizeCharts, recommendSize, saveBodyProfile } from './sizing-api';
import type { SaveBodyProfileInput } from './sizing-api';

export const sizingKeys = {
  all: ['sizing'] as const,
  profile: () => [...sizingKeys.all, 'profile'] as const,
  charts: () => [...sizingKeys.all, 'charts'] as const,
};

export function useSizeCharts() {
  return useQuery({ queryKey: sizingKeys.charts(), queryFn: () => listSizeCharts() });
}

export function useBodyProfile() {
  return useQuery({ queryKey: sizingKeys.profile(), queryFn: getBodyProfile });
}

/**
 * Save the profile, then recommend a size against `chartId` in one step — the
 * measurements the person entered are persisted and immediately scored. When
 * AI estimation lands, only the source of `input.measurements` changes.
 */
export function useSaveAndRecommend() {
  return useMutation<SizeRecommendation, Error, { chartId: string; input: SaveBodyProfileInput }>({
    mutationFn: async ({ chartId, input }) => {
      await saveBodyProfile(input);
      return recommendSize(chartId, input.measurements);
    },
  });
}

export type { Measurement };
