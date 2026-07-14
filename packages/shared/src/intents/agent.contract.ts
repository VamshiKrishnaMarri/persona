import { z } from 'zod';
import { INTENT_NAMES } from '@persona/types';

/**
 * Runtime contract for the orchestration endpoint (`POST /agent`).
 *
 * The client sends an intent envelope; the backend orchestrates and returns a
 * render-ready response. In M0 these are schema stubs — the payloads gain real
 * fields when `prepare_my_day` is implemented (Sprint 7). Defining the envelope
 * now lets both apps share one validated contract.
 */

/** The generic request envelope every intent shares. */
export const agentRequestSchema = z.object({
  intent: z.enum(INTENT_NAMES),
  payload: z.record(z.unknown()).default({}),
});

export type AgentRequest = z.infer<typeof agentRequestSchema>;

/** The generic response envelope. `blocks` are opaque, render-ready UI units. */
export const agentResponseSchema = z.object({
  intent: z.enum(INTENT_NAMES),
  blocks: z.array(z.unknown()),
});

export type AgentResponse = z.infer<typeof agentResponseSchema>;
