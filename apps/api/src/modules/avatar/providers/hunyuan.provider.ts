import type {
  AvatarGenerationRequest,
  AvatarGenerationResult,
  AvatarProvider,
} from './avatar-provider.interface';
import { AvatarProviderError } from './avatar-provider.interface';

export interface HunyuanConfig {
  readonly apiKey?: string;
  readonly endpoint?: string;
  /** Overall wall-clock budget for a generation, in ms. */
  readonly timeoutMs?: number;
}

const DEFAULT_ENDPOINT = 'https://hunyuan.tencentcloudapi.com';
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 4000;

interface SubmitResponse {
  jobId?: string;
}
interface StatusResponse {
  status?: string;
  meshUrl?: string;
  previewUrl?: string;
}

/**
 * Tencent Hunyuan3D {@link AvatarProvider}. Everything provider-specific —
 * auth, the submit → poll → download job lifecycle, endpoints, timeouts — is
 * encapsulated here; the rest of Persona only sees the interface. Expected
 * failures (missing credentials, provider down, timeout) surface as
 * {@link AvatarProviderError} so the pipeline records `failed`, never a 500.
 *
 * NOTE: the concrete request/response shapes below follow Hunyuan3D's async
 * image-to-3D job API; confirm field names against the current API when
 * enabling with a live key (AVATAR_PROVIDER=hunyuan + HUNYUAN_API_KEY).
 */
export class HunyuanAvatarProvider implements AvatarProvider {
  readonly name = 'hunyuan';
  private readonly endpoint: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: HunyuanConfig) {
    this.endpoint = config.endpoint ?? DEFAULT_ENDPOINT;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async generateAvatar(input: AvatarGenerationRequest): Promise<AvatarGenerationResult> {
    if (this.config.apiKey === undefined) {
      throw new AvatarProviderError(
        'Hunyuan3D is not configured (HUNYUAN_API_KEY).',
        'unavailable',
      );
    }
    const deadline = Date.now() + this.timeoutMs;
    try {
      const jobId = await this.submit(input);
      const done = await this.poll(jobId, deadline);
      const [meshGlb, previewPng] = await Promise.all([
        this.download(done.meshUrl),
        this.download(done.previewUrl),
      ]);
      return {
        meshGlb,
        previewPng,
        format: 'glb',
        metadata: { provider: this.name, jobId },
      };
    } catch (err) {
      if (err instanceof AvatarProviderError) throw err;
      throw new AvatarProviderError(
        `Hunyuan3D generation failed: ${(err as Error).message}`,
        'unavailable',
      );
    }
  }

  private async submit(input: AvatarGenerationRequest): Promise<string> {
    const res = await this.call('/v1/image-to-3d/jobs', {
      method: 'POST',
      body: JSON.stringify({
        front: input.frontImage.toString('base64'),
        ...(input.sideImage !== undefined ? { side: input.sideImage.toString('base64') } : {}),
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
        outputFormat: 'glb',
      }),
    });
    const data = (await res.json()) as SubmitResponse;
    if (data.jobId === undefined) throw new AvatarProviderError('Hunyuan3D returned no job id.');
    return data.jobId;
  }

  private async poll(
    jobId: string,
    deadline: number,
  ): Promise<Required<Pick<StatusResponse, 'meshUrl' | 'previewUrl'>>> {
    for (;;) {
      if (Date.now() > deadline) throw new AvatarProviderError('Hunyuan3D timed out.', 'timeout');
      const res = await this.call(`/v1/image-to-3d/jobs/${jobId}`, { method: 'GET' });
      const data = (await res.json()) as StatusResponse;
      if (
        data.status === 'succeeded' &&
        data.meshUrl !== undefined &&
        data.previewUrl !== undefined
      ) {
        return { meshUrl: data.meshUrl, previewUrl: data.previewUrl };
      }
      if (data.status === 'failed')
        throw new AvatarProviderError('Hunyuan3D reported a failed job.');
      await sleep(POLL_INTERVAL_MS);
    }
  }

  private async call(path: string, init: RequestInit): Promise<Response> {
    const res = await fetch(`${this.endpoint}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.config.apiKey ?? ''}`,
        ...(init.headers ?? {}),
      },
    });
    if (res.status === 429)
      throw new AvatarProviderError('Hunyuan3D rate-limited.', 'rate_limited');
    if (!res.ok) throw new AvatarProviderError(`Hunyuan3D HTTP ${String(res.status)}.`);
    return res;
  }

  private async download(url: string): Promise<Buffer> {
    const res = await fetch(url);
    if (!res.ok)
      throw new AvatarProviderError(`Hunyuan3D asset download failed (${String(res.status)}).`);
    return Buffer.from(await res.arrayBuffer());
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
