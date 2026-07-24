import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  BodyProfile as PrismaBodyProfile,
  SizeChart as PrismaSizeChart,
} from '@prisma/client';
import type { Measurement, SizeChart, SizeChartEntry } from '@persona/types';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type {
  SaveBodyProfileInput,
  SavedSize,
  SizingRepository,
  StoredBodyProfile,
} from '../domain/sizing.repository';

/** Prisma-backed {@link SizingRepository} (ADR 0006). */
@Injectable()
export class PrismaSizingRepository implements SizingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<StoredBodyProfile | null> {
    const row = await this.prisma.bodyProfile.findFirst({ where: { userId, deletedAt: null } });
    return row === null ? null : toProfile(row);
  }

  async upsertProfile(userId: string, input: SaveBodyProfileInput): Promise<StoredBodyProfile> {
    const data = {
      heightCm: input.heightCm !== undefined ? Math.round(input.heightCm) : null,
      weightKg: input.weightKg ?? null,
      measurements: input.measurements as unknown as Prisma.InputJsonValue,
    };
    const row = await this.prisma.bodyProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return toProfile(row);
  }

  async listCharts(filter?: { garmentCategory?: string }): Promise<SizeChart[]> {
    const rows = await this.prisma.sizeChart.findMany({
      where: { deletedAt: null, garmentCategory: filter?.garmentCategory },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toChart);
  }

  async getChart(id: string): Promise<SizeChart | null> {
    const row = await this.prisma.sizeChart.findFirst({ where: { id, deletedAt: null } });
    return row === null ? null : toChart(row);
  }

  async saveRecommendedSize(userId: string, chartId: string, saved: SavedSize): Promise<void> {
    const existing = await this.prisma.bodyProfile.findFirst({ where: { userId } });
    const sizes = { ...((existing?.sizes as Record<string, unknown>) ?? {}), [chartId]: saved };
    await this.prisma.bodyProfile.upsert({
      where: { userId },
      create: { userId, sizes: sizes as Prisma.InputJsonValue },
      update: { sizes: sizes as Prisma.InputJsonValue },
    });
  }

  async getSavedSizes(userId: string): Promise<Record<string, SavedSize>> {
    const row = await this.prisma.bodyProfile.findFirst({
      where: { userId },
      select: { sizes: true },
    });
    return (row?.sizes as unknown as Record<string, SavedSize>) ?? {};
  }
}

function toProfile(row: PrismaBodyProfile): StoredBodyProfile {
  return {
    userId: row.userId,
    ...(row.heightCm !== null ? { heightCm: row.heightCm } : {}),
    ...(row.weightKg !== null ? { weightKg: row.weightKg } : {}),
    measurements: (row.measurements as unknown as Measurement[]) ?? [],
  };
}

function toChart(row: PrismaSizeChart): SizeChart {
  return {
    id: row.id,
    name: row.name,
    garmentCategory: row.garmentCategory,
    ...(row.brandId !== null ? { brandId: row.brandId } : {}),
    ...(row.brandName !== null ? { brandName: row.brandName } : {}),
    ...(row.accentColor !== null ? { accentColor: row.accentColor } : {}),
    ...(row.fitPhilosophy !== null ? { fitPhilosophy: row.fitPhilosophy } : {}),
    ...(row.strategy !== null ? { strategy: row.strategy } : {}),
    entries: (row.entries as unknown as SizeChartEntry[]) ?? [],
  };
}
