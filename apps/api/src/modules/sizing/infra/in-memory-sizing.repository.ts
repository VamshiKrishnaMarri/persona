import type { SizeChart } from '@persona/types';
import type {
  SaveBodyProfileInput,
  SavedSize,
  SizingRepository,
  StoredBodyProfile,
} from '../domain/sizing.repository';

/** In-memory {@link SizingRepository} for tests (no database). */
export class InMemorySizingRepository implements SizingRepository {
  private readonly profiles = new Map<string, StoredBodyProfile>();
  private readonly charts = new Map<string, SizeChart>();
  private readonly saved = new Map<string, Record<string, SavedSize>>();

  constructor(charts: SizeChart[] = []) {
    for (const chart of charts) this.charts.set(chart.id, chart);
  }

  async getProfile(userId: string): Promise<StoredBodyProfile | null> {
    return this.profiles.get(userId) ?? null;
  }

  async upsertProfile(userId: string, input: SaveBodyProfileInput): Promise<StoredBodyProfile> {
    const stored: StoredBodyProfile = {
      userId,
      ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
      ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
      measurements: input.measurements,
    };
    this.profiles.set(userId, stored);
    return stored;
  }

  async listCharts(filter?: { garmentCategory?: string }): Promise<SizeChart[]> {
    const all = [...this.charts.values()];
    return filter?.garmentCategory === undefined
      ? all
      : all.filter((c) => c.garmentCategory === filter.garmentCategory);
  }

  async getChart(id: string): Promise<SizeChart | null> {
    return this.charts.get(id) ?? null;
  }

  async saveRecommendedSize(userId: string, chartId: string, saved: SavedSize): Promise<void> {
    const current = this.saved.get(userId) ?? {};
    this.saved.set(userId, { ...current, [chartId]: saved });
  }

  async getSavedSizes(userId: string): Promise<Record<string, SavedSize>> {
    return this.saved.get(userId) ?? {};
  }
}
