/**
 * Provider-agnostic AI vocabulary.
 *
 * The rest of the system references providers only through these names and
 * capabilities — never a concrete SDK. The switch between providers is a
 * configuration change (see docs/0007-ai.md).
 */
export const AI_PROVIDERS = ['gemini', 'claude', 'openai', 'local', 'stub'] as const;

export type AiProviderName = (typeof AI_PROVIDERS)[number];

/** Capabilities the gateway can be asked for, independent of provider. */
export const AI_CAPABILITIES = ['text', 'vision', 'structured'] as const;

export type AiCapability = (typeof AI_CAPABILITIES)[number];
