import { apiFetch } from '../../../lib/api-client';
import type { BodyProfile, Measurement, SizeChart, SizeRecommendation } from '@persona/types';

/** The caller's stored body profile. */
export interface StoredBodyProfile extends BodyProfile {
  userId: string;
}

/** Writable body-profile fields. */
export interface SaveBodyProfileInput {
  heightCm?: number;
  weightKg?: number;
  measurements: Measurement[];
}

export const getBodyProfile = (): Promise<StoredBodyProfile> =>
  apiFetch<StoredBodyProfile>('/sizing/profile');

export const saveBodyProfile = (input: SaveBodyProfileInput): Promise<StoredBodyProfile> =>
  apiFetch<StoredBodyProfile>('/sizing/profile', { method: 'PUT', body: JSON.stringify(input) });

export const listSizeCharts = (garmentCategory?: string): Promise<SizeChart[]> =>
  apiFetch<SizeChart[]>(
    `/sizing/charts${garmentCategory !== undefined ? `?garmentCategory=${encodeURIComponent(garmentCategory)}` : ''}`,
  );

export const recommendSize = (
  chartId: string,
  measurements?: Measurement[],
): Promise<SizeRecommendation> =>
  apiFetch<SizeRecommendation>('/sizing/recommend', {
    method: 'POST',
    body: JSON.stringify(measurements !== undefined ? { chartId, measurements } : { chartId }),
  });
