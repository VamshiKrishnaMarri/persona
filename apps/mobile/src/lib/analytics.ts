/**
 * Typed client analytics. Central so events match the catalog
 * (docs/validation/0002-wardrobe-analytics-events.md + docs/product/wardrobe.md).
 * A sink is injected when the PostHog adapter + `analytics` consent are wired;
 * until then `track` is a safe no-op (never blocks the UI, never sends PII).
 */
export type AnalyticsEvent =
  | 'wardrobe_opened'
  | 'wardrobe_search'
  | 'wardrobe_filter_changed'
  | 'wardrobe_item_favorited'
  | 'wardrobe_item_deleted'
  | 'wardrobe_item_updated'
  | 'item_create_started'
  | 'photo_uploaded'
  | 'garment_analysis_requested'
  | 'garment_extraction_requested'
  | 'garments_saved';

export type AnalyticsProps = Record<string, string | number | boolean>;

type Sink = (event: AnalyticsEvent, props: AnalyticsProps) => void;

let sink: Sink | null = null;

/** Wire the concrete analytics backend (PostHog) once consent is granted. */
export function setAnalyticsSink(next: Sink | null): void {
  sink = next;
}

/** Emit an event. PII-free by contract — pass only enums, counts, booleans. */
export function track(event: AnalyticsEvent, props: AnalyticsProps = {}): void {
  sink?.(event, props);
}
