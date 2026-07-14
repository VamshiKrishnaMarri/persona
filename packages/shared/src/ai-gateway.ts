import type { AiCapability, AiProviderName } from '@persona/types';

/**
 * The provider-agnostic AI boundary.
 *
 * Persona Core and every service depend ONLY on this interface — never on a
 * concrete SDK (Gemini/Claude/OpenAI). Swapping providers is a configuration
 * change behind an implementation of this interface (see docs/0007-ai.md).
 *
 * This file is deliberately interface-only in M0: no provider adapters exist
 * yet. It exists so downstream code can be written against a stable contract.
 */

/** A single text-generation request, independent of provider. */
export interface AiTextRequest {
  /** The user/task prompt. */
  readonly prompt: string;
  /** Optional system instruction. */
  readonly system?: string;
  /** Upper bound on generated tokens. */
  readonly maxTokens?: number;
}

/** The result of a text-generation request. */
export interface AiTextResponse {
  readonly text: string;
  /** Which provider actually served the request (for observability). */
  readonly provider: AiProviderName;
}

/**
 * The capability-typed gateway. Callers ask for a capability; the gateway
 * resolves the concrete provider from configuration and handles fallback.
 */
export interface IAiGateway {
  /** Capabilities this gateway instance can currently serve. */
  readonly capabilities: readonly AiCapability[];

  /** Generate free-form text. */
  generateText(request: AiTextRequest): Promise<AiTextResponse>;
}

/** DI token for the gateway. Bound to a concrete adapter when adapters land (Sprint 3). */
export const AI_GATEWAY = Symbol('AI_GATEWAY');
