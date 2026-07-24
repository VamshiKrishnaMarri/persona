import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@persona/shared';
import { recommendSize } from '@persona/shared';
import type { FitStyle, Measurement, SizeChart, SizeRecommendation } from '@persona/types';
import { SIZING_REPOSITORY } from './domain/sizing.repository';
import type {
  SaveBodyProfileInput,
  SavedSize,
  SizingRepository,
  StoredBodyProfile,
} from './domain/sizing.repository';

/**
 * Sizing application service (Phase 2). Owns body-profile persistence and turns
 * measurements + a brand size chart into a recommendation by delegating to the
 * shared engine (Agent 4). No provider or estimation logic here — measurements
 * arrive already resolved (manual today, AI-estimated later), so the flow is
 * identical whatever their source.
 */
@Injectable()
export class SizingService {
  constructor(@Inject(SIZING_REPOSITORY) private readonly repo: SizingRepository) {}

  async getProfile(userId: string): Promise<StoredBodyProfile> {
    const profile = await this.repo.getProfile(userId);
    return profile ?? { userId, measurements: [] };
  }

  saveProfile(userId: string, input: SaveBodyProfileInput): Promise<StoredBodyProfile> {
    return this.repo.upsertProfile(userId, input);
  }

  listCharts(garmentCategory?: string): Promise<SizeChart[]> {
    return this.repo.listCharts(garmentCategory !== undefined ? { garmentCategory } : undefined);
  }

  async getChart(id: string): Promise<SizeChart> {
    const chart = await this.repo.getChart(id);
    if (chart === null) throw new NotFoundError('Size chart not found');
    return chart;
  }

  /**
   * Recommend a size against `chartId`. Uses the supplied `measurements` when
   * present, otherwise the caller's saved profile — so manual and profile-based
   * flows share one path.
   */
  async recommend(
    userId: string,
    chartId: string,
    measurements?: Measurement[],
    fit?: FitStyle,
  ): Promise<SizeRecommendation> {
    const chart = await this.getChart(chartId);
    const resolved = measurements ?? (await this.repo.getProfile(userId))?.measurements ?? [];
    return recommendSize(resolved, chart, fit !== undefined ? { fit } : undefined);
  }

  /** Save a recommended size onto the caller's profile; returns all saved sizes. */
  async saveRecommendation(
    userId: string,
    saved: { chartId: string; chartName: string; size: string; fit: FitStyle; confidence: number },
    savedAt: string,
  ): Promise<Record<string, SavedSize>> {
    const { chartId, chartName, size, fit, confidence } = saved;
    await this.repo.saveRecommendedSize(userId, chartId, {
      size,
      fit,
      confidence,
      chartName,
      savedAt,
    });
    return this.repo.getSavedSizes(userId);
  }
}
