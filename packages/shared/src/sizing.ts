import type {
  FitNote,
  FitStyle,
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
 * recommended size, a confidence score, and human-readable fit notes plus a
 * natural-language explanation. It is a transparent rule engine — no ML — and
 * works with measurements of ANY provenance: hand-entered today, AI-estimated
 * as that matures. The `recommendSize` facade is the seam a future ML model can
 * slot behind unchanged.
 *
 * Fit style (slim / regular / relaxed) shifts WHICH size we prefer when a body
 * fits inside more than one size's ranges — it never overrides a size that
 * genuinely fits over one that doesn't. All measurements are centimetres.
 */

/** A too-small (tight) miss hurts wearability more than a too-big (loose) one. */
const TIGHT_WEIGHT = 1.5;
/** Out-of-range misses always dominate ranking over in-range fit preference. */
const OUT_WEIGHT = 10;
/** Runner-up within this rank gap of the winner ⇒ "between sizes". */
const BORDERLINE_GAP = 0.2;
/** Fraction of a range's span near each edge that reads as snug / relaxed. */
const EDGE_BAND = 0.2;

/** Where in a size's range each fit style wants the body to sit (0 = min … 1 = max). */
const FIT_TARGET: Record<FitStyle, number> = { slim: 0.85, regular: 0.5, relaxed: 0.2 };

interface KeyFit {
  fit: SizeFit;
  inRange: boolean;
  pos: number;
  outMiss: number;
  bias: number;
}

interface ScoredSize {
  entry: SizeChartEntry;
  index: number;
  rankScore: number;
  outAvg: number;
  tightCount: number;
  notes: FitNote[];
}

/** Evaluate one measurement against one size's range, for a given fit target. */
function evaluate(value: number, minCm: number, maxCm: number, target: number): KeyFit {
  const span = Math.max(maxCm - minCm, 0.0001);
  if (value > maxCm) {
    return {
      fit: 'tight',
      inRange: false,
      pos: 1,
      outMiss: ((value - maxCm) / span) * TIGHT_WEIGHT,
      bias: 1,
    };
  }
  if (value < minCm) {
    return { fit: 'loose', inRange: false, pos: 0, outMiss: (minCm - value) / span, bias: 1 };
  }
  const pos = (value - minCm) / span;
  const fit: SizeFit = pos >= 1 - EDGE_BAND ? 'snug' : pos <= EDGE_BAND ? 'relaxed' : 'ideal';
  return { fit, inRange: true, pos, outMiss: 0, bias: Math.abs(pos - target) };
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

/** A clause describing where a measurement lands, for the explanation. */
function phraseFor(kf: KeyFit): string {
  switch (kf.fit) {
    case 'tight':
      return 'sits just beyond the range for a snug fit';
    case 'loose':
      return 'sits below the range for a relaxed fit';
    case 'snug':
      return 'sits near the upper limit';
    case 'relaxed':
      return 'sits near the lower end';
    case 'ideal':
      return 'fits comfortably within the range';
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const fitWord = (fit: FitStyle): string => fit;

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

/** Natural-language reason referencing the one or two most telling measurements. */
function buildExplanation(
  size: string,
  fit: FitStyle,
  entry: SizeChartEntry,
  byKey: Map<MeasurementKey, Measurement>,
  usedKeys: MeasurementKey[],
  target: number,
): string {
  const described = usedKeys
    .map((key) => {
      const range = entry.ranges.find((r) => r.key === key);
      const m = byKey.get(key);
      if (range === undefined || m === undefined) return undefined;
      return { key, kf: evaluate(m.value, range.minCm, range.maxCm, target) };
    })
    .filter((d): d is { key: MeasurementKey; kf: KeyFit } => d !== undefined);

  // Lead with the most telling measurements: out-of-range, then edges, then ideal.
  const priority = (fitLabel: SizeFit): number =>
    fitLabel === 'tight' || fitLabel === 'loose'
      ? 0
      : fitLabel === 'snug' || fitLabel === 'relaxed'
        ? 1
        : 2;
  described.sort((a, b) => priority(a.kf.fit) - priority(b.kf.fit));

  const phrases = described
    .slice(0, 2)
    .map((d) => `your ${MEASUREMENT_LABELS[d.key]} ${phraseFor(d.kf)}`);
  const lead = `We recommend ${size} for a ${fitWord(fit)} fit`;
  if (phrases.length === 0) return `${lead}.`;
  if (phrases.length === 1) return `${lead} because ${phrases[0]}.`;
  return `${lead} because ${phrases[0]} while ${phrases[1]}.`;
}

const emptyResult = (fit: FitStyle, summary: string): SizeRecommendation => ({
  recommendedSize: null,
  fit,
  confidence: 0,
  fitNotes: [],
  usedKeys: [],
  summary,
  explanation: summary,
});

/** Options controlling how a recommendation is computed. */
export interface RecommendOptions {
  /** Desired fit style; defaults to `regular`. */
  fit?: FitStyle;
}

/**
 * The default strategy: score each size by how well the measurements fall
 * within its ranges (out-of-range dominates), then, among sizes that fit,
 * prefer the one placing the body nearest the fit style's target position.
 */
function rangeStrategy(
  measurements: readonly Measurement[],
  chart: SizeChart,
  options?: RecommendOptions,
): SizeRecommendation {
  const fit = options?.fit ?? 'regular';
  const target = FIT_TARGET[fit];

  const byKey = new Map<MeasurementKey, Measurement>();
  for (const m of measurements) byKey.set(m.key, m);

  const chartKeys = new Set<MeasurementKey>();
  for (const entry of chart.entries) for (const r of entry.ranges) chartKeys.add(r.key);
  const usedKeys = [...chartKeys].filter((k) => byKey.has(k));

  if (chart.entries.length === 0) return emptyResult(fit, 'This size chart has no sizes yet.');
  if (usedKeys.length === 0) {
    return emptyResult(fit, 'Add your measurements to get a size recommendation.');
  }

  const scored: ScoredSize[] = chart.entries.map((entry, index) => {
    const notes: FitNote[] = [];
    let outSum = 0;
    let biasSum = 0;
    let evaluated = 0;
    let tightCount = 0;
    for (const key of usedKeys) {
      const range = entry.ranges.find((r) => r.key === key);
      const m = byKey.get(key);
      if (range === undefined || m === undefined) continue;
      const kf = evaluate(m.value, range.minCm, range.maxCm, target);
      notes.push({ key, fit: kf.fit, message: messageFor(key, kf.fit) });
      outSum += kf.outMiss;
      biasSum += kf.bias;
      evaluated += 1;
      if (kf.fit === 'tight') tightCount += 1;
    }
    const outAvg = evaluated > 0 ? outSum / evaluated : Number.POSITIVE_INFINITY;
    const biasAvg = evaluated > 0 ? biasSum / evaluated : Number.POSITIVE_INFINITY;
    return { entry, index, rankScore: outAvg * OUT_WEIGHT + biasAvg, outAvg, tightCount, notes };
  });

  const ranked = [...scored].sort(
    (a, b) => a.rankScore - b.rankScore || a.tightCount - b.tightCount || a.index - b.index,
  );
  const best = ranked[0];
  if (best === undefined)
    return emptyResult(fit, 'Add your measurements to get a size recommendation.');
  const runnerUp = ranked[1];

  const alternateSize =
    runnerUp !== undefined && runnerUp.rankScore - best.rankScore <= BORDERLINE_GAP
      ? runnerUp.entry.label
      : undefined;

  // Confidence = coverage × fit quality (out-of-range only) × estimation trust × decisiveness.
  const coverage = usedKeys.length / chartKeys.size;
  const fitQuality = 1 - Math.min(best.outAvg, 1);
  const estConf = usedKeys.reduce((min, key) => {
    const m = byKey.get(key);
    const c = m === undefined || m.source !== 'estimated' ? 1 : (m.confidence ?? 0.5);
    return Math.min(min, c);
  }, 1);
  const margin = runnerUp !== undefined ? runnerUp.rankScore - best.rankScore : 1;
  const marginFactor = Math.min(1, 0.7 + margin);
  const confidence = round2(coverage * fitQuality * estConf * marginFactor);

  return {
    recommendedSize: best.entry.label,
    ...(alternateSize !== undefined ? { alternateSize } : {}),
    fit,
    confidence,
    fitNotes: best.notes,
    usedKeys,
    summary: buildSummary(best.entry.label, alternateSize, best.notes),
    explanation: buildExplanation(best.entry.label, fit, best.entry, byKey, usedKeys, target),
  };
}

/** A pluggable sizing strategy — a brand can supply bespoke logic. */
export type SizingStrategy = (
  measurements: readonly Measurement[],
  chart: SizeChart,
  options?: RecommendOptions,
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
 * (confidence 0) when there is nothing to go on.
 */
export function recommendSize(
  measurements: readonly Measurement[],
  chart: SizeChart,
  options?: RecommendOptions,
): SizeRecommendation {
  const strategy = STRATEGIES.get(chart.strategy ?? 'range') ?? rangeStrategy;
  return strategy(measurements, chart, options);
}
