import type {
  FitNote,
  Measurement,
  MeasurementKey,
  SizeChart,
  SizeChartEntry,
  SizeFit,
  SizeRecommendation,
} from '@persona/types';
import { MEASUREMENT_LABELS } from '@persona/types';

/**
 * Size recommendation engine (Agent 4).
 *
 * Maps a person's body measurements against a brand's size chart to a single
 * recommended size, a confidence score, and human-readable fit notes. It is a
 * transparent rule engine — no ML — and works with measurements of ANY
 * provenance: hand-entered today, AI-estimated as that matures. The interface
 * (`recommendSize`) is the seam a future ML model can slot behind unchanged.
 *
 * All measurements are centimetres.
 */

/** A too-small (tight) miss hurts wearability more than a too-big (loose) one. */
const TIGHT_WEIGHT = 1.5;
/** Runner-up within this average-penalty gap of the winner ⇒ "between sizes". */
const BORDERLINE_GAP = 0.15;
/** Fraction of a range's span near each edge that reads as snug / relaxed. */
const EDGE_BAND = 0.2;

interface ScoredSize {
  entry: SizeChartEntry;
  index: number;
  avgPenalty: number;
  tightCount: number;
  notes: FitNote[];
}

/** How one measurement fits within a size's range, plus a misfit penalty. */
function fitFor(value: number, minCm: number, maxCm: number): { fit: SizeFit; penalty: number } {
  const span = Math.max(maxCm - minCm, 0.0001);
  if (value > maxCm) return { fit: 'tight', penalty: ((value - maxCm) / span) * TIGHT_WEIGHT };
  if (value < minCm) return { fit: 'loose', penalty: (minCm - value) / span };
  const pos = (value - minCm) / span; // 0 at min … 1 at max
  if (pos >= 1 - EDGE_BAND) return { fit: 'snug', penalty: 0 };
  if (pos <= EDGE_BAND) return { fit: 'relaxed', penalty: 0 };
  return { fit: 'ideal', penalty: 0 };
}

function messageFor(key: MeasurementKey, fit: SizeFit): string {
  const label = MEASUREMENT_LABELS[key];
  switch (fit) {
    case 'tight':
      return `Tight around the ${label}`;
    case 'snug':
      return `Snug across the ${label}`;
    case 'ideal':
      return `Fits well at the ${label}`;
    case 'relaxed':
      return `A little roomy at the ${label}`;
    case 'loose':
      return `Loose around the ${label}`;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildSummary(size: string, alternate: string | undefined, notes: FitNote[]): string {
  const notable =
    notes.find((n) => n.fit === 'tight') ??
    notes.find((n) => n.fit === 'loose') ??
    notes.find((n) => n.fit === 'snug') ??
    notes.find((n) => n.fit === 'relaxed');
  const detail = notable !== undefined ? notable.message.toLowerCase() : '';
  if (alternate !== undefined) {
    return `You're between ${size} and ${alternate} — we suggest ${size}${
      detail !== '' ? ` (${detail})` : ''
    }.`;
  }
  if (detail !== '') return `We recommend ${size} — ${detail}.`;
  return `We recommend ${size} — a clean fit.`;
}

const emptyResult = (summary: string): SizeRecommendation => ({
  recommendedSize: null,
  confidence: 0,
  fitNotes: [],
  usedKeys: [],
  summary,
});

/**
 * The default strategy: score each size by how well the measurements fall
 * within its ranges. Registered as `'range'`; brands can register their own.
 */
function rangeStrategy(measurements: readonly Measurement[], chart: SizeChart): SizeRecommendation {
  const byKey = new Map<MeasurementKey, Measurement>();
  for (const m of measurements) byKey.set(m.key, m);

  const chartKeys = new Set<MeasurementKey>();
  for (const entry of chart.entries) for (const r of entry.ranges) chartKeys.add(r.key);

  const usedKeys = [...chartKeys].filter((k) => byKey.has(k));

  if (chart.entries.length === 0) return emptyResult('This size chart has no sizes yet.');
  if (usedKeys.length === 0) {
    return emptyResult('Add your measurements to get a size recommendation.');
  }

  const scored: ScoredSize[] = chart.entries.map((entry, index) => {
    const notes: FitNote[] = [];
    let penaltySum = 0;
    let evaluated = 0;
    let tightCount = 0;
    for (const key of usedKeys) {
      const range = entry.ranges.find((r) => r.key === key);
      const m = byKey.get(key);
      if (range === undefined || m === undefined) continue;
      const { fit, penalty } = fitFor(m.value, range.minCm, range.maxCm);
      notes.push({ key, fit, message: messageFor(key, fit) });
      penaltySum += penalty;
      evaluated += 1;
      if (fit === 'tight') tightCount += 1;
    }
    const avgPenalty = evaluated > 0 ? penaltySum / evaluated : Number.POSITIVE_INFINITY;
    return { entry, index, avgPenalty, tightCount, notes };
  });

  const ranked = [...scored].sort(
    (a, b) => a.avgPenalty - b.avgPenalty || a.tightCount - b.tightCount || a.index - b.index,
  );
  const best = ranked[0];
  if (best === undefined) return emptyResult('Add your measurements to get a size recommendation.');
  const runnerUp = ranked[1];

  const alternateSize =
    runnerUp !== undefined && runnerUp.avgPenalty - best.avgPenalty <= BORDERLINE_GAP
      ? runnerUp.entry.label
      : undefined;

  // Confidence = coverage × fit quality × estimation trust × decisiveness.
  // The margin factor drops confidence when the runner-up is nearly as good
  // (a genuine "between sizes" call) and leaves a clear winner untouched.
  const coverage = usedKeys.length / chartKeys.size;
  const fitQuality = 1 - Math.min(best.avgPenalty, 1);
  const estConf = usedKeys.reduce((min, key) => {
    const m = byKey.get(key);
    const c = m === undefined || m.source !== 'estimated' ? 1 : (m.confidence ?? 0.5);
    return Math.min(min, c);
  }, 1);
  const margin = runnerUp !== undefined ? runnerUp.avgPenalty - best.avgPenalty : 1;
  const marginFactor = Math.min(1, 0.7 + margin);
  const confidence = round2(coverage * fitQuality * estConf * marginFactor);

  return {
    recommendedSize: best.entry.label,
    ...(alternateSize !== undefined ? { alternateSize } : {}),
    confidence,
    fitNotes: best.notes,
    usedKeys,
    summary: buildSummary(best.entry.label, alternateSize, best.notes),
  };
}

/** A pluggable sizing strategy — a brand can supply bespoke logic. */
export type SizingStrategy = (
  measurements: readonly Measurement[],
  chart: SizeChart,
) => SizeRecommendation;

const STRATEGIES = new Map<string, SizingStrategy>([['range', rangeStrategy]]);

/**
 * Register a named sizing strategy. A {@link SizeChart} selects it via its
 * `strategy` field, so new brand logic plugs in without touching the engine.
 */
export function registerSizingStrategy(name: string, strategy: SizingStrategy): void {
  STRATEGIES.set(name, strategy);
}

/**
 * Recommend a size from `measurements` against `chart`, dispatching to the
 * chart's chosen strategy (default `'range'`). Returns a null-size result
 * (confidence 0) when there is nothing to go on — no sizes, or no overlap
 * between the person's measurements and the chart's.
 */
export function recommendSize(
  measurements: readonly Measurement[],
  chart: SizeChart,
): SizeRecommendation {
  const strategy = STRATEGIES.get(chart.strategy ?? 'range') ?? rangeStrategy;
  return strategy(measurements, chart);
}
