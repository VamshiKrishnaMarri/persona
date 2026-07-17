# Golden evaluation dataset

Ground-truth labels the [`VisionBenchmark`](../vision-benchmark.ts) scores
providers against, so the production vision provider is chosen **by data** (ADR
0011, Phase 1) and prompt changes are gated by measured accuracy.

## Format

A JSON array of samples; `parseGoldenDataset` validates it:

```json
{
  "id": "unique-sample-id",
  "imageStorageKey": "golden/<file>.jpg",
  "contentType": "image/jpeg",
  "expected": {
    "category": "top",
    "subcategory": "oxford shirt",
    "primaryColorFamily": "blue",
    "colors": ["blue"],
    "pattern": "solid",
    "formality": "smart_casual",
    "seasons": ["all_season"],
    "occasions": ["work", "casual"]
  }
}
```

- All `expected` fields are optional; only the fields present are scored.
- Values use the **canonical RFC 0002 vocabulary** (what the normalization layer
  emits) — scalars are exact-match, `colors`/`seasons`/`occasions` are set-match.
- `imageStorageKey` points at an R2 object the gateway adapter reads; the images
  themselves are stored outside the repo (they are user-style photos).

## Running

Construct a `VisionBenchmark` with the detection/extraction/normalization stages
wired to a candidate provider's gateway adapter and call `run(dataset)`. Compare
the `BenchmarkReport` (per-attribute accuracy, latency, token cost) across
providers before locking the production choice. `example.golden.json` is a tiny
illustrative set; the real set grows with diverse, labeled photos.
