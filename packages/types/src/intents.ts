/**
 * Reasoning intents handled by the orchestration layer (`POST /agent`).
 *
 * CRUD stays REST (see docs/0009-api.md). Only orchestration/reasoning flows
 * are expressed as intents. The MVP ships exactly one.
 */
export const INTENT_NAMES = ['prepare_my_day'] as const;

export type IntentName = (typeof INTENT_NAMES)[number];

/** Every intent request the client sends carries this envelope. */
export interface IntentEnvelope<TPayload = unknown> {
  readonly intent: IntentName;
  readonly payload: TPayload;
}
