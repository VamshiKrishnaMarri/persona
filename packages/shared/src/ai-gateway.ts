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

/** A minimal, provider-agnostic JSON Schema for structured output. */
export type JsonSchema = Record<string, unknown>;

/**
 * A stored image the gateway adapter resolves server-side. The API never
 * streams client bytes; the adapter fetches from storage via a signed URL
 * (docs/0010-security.md, ADR 0011).
 */
export interface AiImageRef {
  readonly storageKey: string;
  readonly contentType: string;
}

/**
 * A structured request from a *text* prompt (no image) — the `text` +
 * `structured` reasoning path. The AI Stylist uses this to reason over the
 * wardrobe and return outfits as JSON. Prompt + schema live above the gateway.
 */
export interface AiStructuredTextRequest {
  /** The task prompt (e.g. the wardrobe inventory + styling brief). */
  readonly prompt: string;
  readonly system?: string;
  /** Provider-agnostic JSON Schema the structured result must satisfy. */
  readonly schema: JsonSchema;
  readonly maxTokens?: number;
}

/** A structured, image-conditioned request (the `vision` + `structured` path). */
export interface AiVisionRequest {
  readonly images: readonly AiImageRef[];
  /** Prompt text (resolved from the prompt registry by name@version). */
  readonly prompt: string;
  readonly system?: string;
  /** Provider-agnostic JSON Schema the structured result must satisfy. */
  readonly schema: JsonSchema;
  readonly maxTokens?: number;
}

/** Token/usage accounting for a request (cost observability at the choke point). */
export interface AiUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly imageUnits?: number;
}

/** The result of a structured request, with provenance for auditing. */
export interface AiStructuredResponse<T> {
  /** Provider output. Callers MUST normalize + validate before persisting (ADR 0011). */
  readonly data: T;
  /** Which provider actually served the request. */
  readonly provider: AiProviderName;
  /** Concrete model identifier (e.g. `gemini-2.5-flash`, `stub-vision-v0`). */
  readonly model: string;
  readonly usage: AiUsage;
  readonly latencyMs: number;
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

  /**
   * Structured reasoning over a text prompt (the `text` + `structured`
   * capability). Returns validated structured data plus provenance. Prompts and
   * schemas live above the gateway; only adapters import a vendor SDK. The AI
   * Stylist uses this to turn a wardrobe + brief into outfits.
   */
  generateStructured<T>(request: AiStructuredTextRequest): Promise<AiStructuredResponse<T>>;

  /**
   * Structured understanding of one or more images (the `vision` + `structured`
   * capability). Returns validated structured data plus provenance. The garment
   * schema/prompt live above the gateway; only adapters import a vendor SDK.
   */
  analyzeImage<T>(request: AiVisionRequest): Promise<AiStructuredResponse<T>>;
}

/** DI token for the gateway. Bound to a concrete adapter when adapters land (Sprint 3). */
export const AI_GATEWAY = Symbol('AI_GATEWAY');
