import type { AiImageRef } from '@persona/shared';
import type { AttributeExtractor } from '../attribute-extractor';
import type { AttributeNormalizer } from '../attribute-normalizer';
import type { GarmentDetector } from '../garment-detector';
import type { GoldenDataset } from './golden-dataset';
import { scoreSample } from './scorer';

/** Accuracy for a single attribute across the dataset. */
export interface AttributeAccuracy {
  readonly attribute: string;
  readonly correct: number;
  readonly total: number;
  readonly accuracy: number;
}

/** The result of benchmarking one provider against the golden dataset. */
export interface BenchmarkReport {
  readonly provider: string;
  readonly model: string;
  readonly sampleCount: number;
  readonly overallAccuracy: number;
  readonly perAttribute: AttributeAccuracy[];
  readonly avgLatencyMs: number;
  readonly totalInputTokens: number;
  readonly totalOutputTokens: number;
}

/**
 * Runs the detection → extraction → normalization stages over a golden dataset
 * and scores the normalized output against expectations, reporting per-attribute
 * accuracy, latency, and token cost (ADR 0011, Phase 1 — provider selection by
 * data). Provider-agnostic: point the injected stages at any gateway adapter to
 * compare candidates; nothing here is provider-specific, so the production
 * choice stays open until the numbers are in.
 */
export class VisionBenchmark {
  constructor(
    private readonly detector: GarmentDetector,
    private readonly extractor: AttributeExtractor,
    private readonly normalizer: AttributeNormalizer,
  ) {}

  async run(dataset: GoldenDataset): Promise<BenchmarkReport> {
    const correct = new Map<string, number>();
    const total = new Map<string, number>();
    let provider = 'unknown';
    let model = 'unknown';
    let latencySum = 0;
    let inputTokens = 0;
    let outputTokens = 0;

    for (const sample of dataset) {
      const ref: AiImageRef = {
        storageKey: sample.imageStorageKey,
        contentType: sample.contentType,
      };
      const detection = await this.detector.detect(ref);
      const extraction = await this.extractor.extract(ref);
      const normalized = this.normalizer.normalize(extraction.data);

      provider = extraction.provider;
      model = extraction.model;
      latencySum += detection.latencyMs + extraction.latencyMs;
      inputTokens += detection.usage.inputTokens + extraction.usage.inputTokens;
      outputTokens += detection.usage.outputTokens + extraction.usage.outputTokens;

      const score = scoreSample(sample.expected, normalized.attributes);
      for (const [field, ok] of Object.entries(score)) {
        total.set(field, (total.get(field) ?? 0) + 1);
        if (ok) correct.set(field, (correct.get(field) ?? 0) + 1);
      }
    }

    const perAttribute: AttributeAccuracy[] = [...total.entries()]
      .map(([attribute, t]) => {
        const c = correct.get(attribute) ?? 0;
        return { attribute, correct: c, total: t, accuracy: t === 0 ? 0 : c / t };
      })
      .sort((a, b) => a.attribute.localeCompare(b.attribute));

    const totalCorrect = [...correct.values()].reduce((s, n) => s + n, 0);
    const totalScored = [...total.values()].reduce((s, n) => s + n, 0);

    return {
      provider,
      model,
      sampleCount: dataset.length,
      overallAccuracy: totalScored === 0 ? 0 : totalCorrect / totalScored,
      perAttribute,
      avgLatencyMs: dataset.length === 0 ? 0 : latencySum / dataset.length,
      totalInputTokens: inputTokens,
      totalOutputTokens: outputTokens,
    };
  }
}
