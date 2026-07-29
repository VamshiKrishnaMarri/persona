import type {
  AvatarGenerationRequest,
  AvatarGenerationResult,
  AvatarProvider,
} from './avatar-provider.interface';
import { AvatarProviderError } from './avatar-provider.interface';

export interface InstantMeshConfig {
  readonly endpoint?: string;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * InstantMesh {@link AvatarProvider} (self-hosted / Replicate-style inference).
 * Provider-specific transport is encapsulated here; the rest of Persona is
 * unaware. Given a configured inference endpoint it posts the front image and
 * receives a GLB + preview. Unconfigured or failing calls raise
 * {@link AvatarProviderError} so the pipeline records `failed`, never a 500.
 *
 * A second real provider exists mainly to prove the abstraction: enabling it is
 * a config switch (AVATAR_PROVIDER=instantmesh), no business-logic change.
 */
export class InstantMeshAvatarProvider implements AvatarProvider {
  readonly name = 'instantmesh';
  private readonly timeoutMs: number;

  constructor(private readonly config: InstantMeshConfig) {
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async generateAvatar(input: AvatarGenerationRequest): Promise<AvatarGenerationResult> {
    if (this.config.endpoint === undefined) {
      throw new AvatarProviderError(
        'InstantMesh is not configured (INSTANTMESH_ENDPOINT).',
        'unavailable',
      );
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await fetch(`${this.config.endpoint}/generate`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            image: input.frontImage.toString('base64'),
            export_format: 'glb',
          }),
          signal: controller.signal,
        });
        if (res.status === 429)
          throw new AvatarProviderError('InstantMesh rate-limited.', 'rate_limited');
        if (!res.ok) throw new AvatarProviderError(`InstantMesh HTTP ${String(res.status)}.`);
        const data = (await res.json()) as { meshUrl?: string; previewUrl?: string };
        if (data.meshUrl === undefined)
          throw new AvatarProviderError('InstantMesh returned no mesh.');
        const [meshGlb, previewPng] = await Promise.all([
          fetchBytes(data.meshUrl),
          data.previewUrl !== undefined
            ? fetchBytes(data.previewUrl)
            : Promise.resolve(Buffer.alloc(0)),
        ]);
        return { meshGlb, previewPng, format: 'glb', metadata: { provider: this.name } };
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      if (err instanceof AvatarProviderError) throw err;
      if ((err as Error).name === 'AbortError') {
        throw new AvatarProviderError('InstantMesh timed out.', 'timeout');
      }
      throw new AvatarProviderError(
        `InstantMesh generation failed: ${(err as Error).message}`,
        'unavailable',
      );
    }
  }
}

async function fetchBytes(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok)
    throw new AvatarProviderError(`InstantMesh asset download failed (${String(res.status)}).`);
  return Buffer.from(await res.arrayBuffer());
}
