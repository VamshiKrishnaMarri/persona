import { Inject, Injectable } from '@nestjs/common';
import {
  AVATAR_PROVIDER,
  type AvatarGenerationRequest,
  type AvatarGenerationResult,
  type AvatarProvider,
} from '../providers/avatar-provider.interface';

/**
 * Stage 3 — reconstruction. The one place the pipeline touches the generation
 * provider, entirely through the {@link AvatarProvider} port. Isolating it here
 * means the rest of the pipeline (validation, preprocessing, optimisation,
 * storage) is completely unaware of which backend produced the mesh — swapping
 * providers is a DI binding change, nothing more.
 */
@Injectable()
export class AvatarReconstructionService {
  constructor(@Inject(AVATAR_PROVIDER) private readonly provider: AvatarProvider) {}

  /** The active provider's stable name (recorded on the avatar for provenance). */
  get providerName(): string {
    return this.provider.name;
  }

  reconstruct(request: AvatarGenerationRequest): Promise<AvatarGenerationResult> {
    return this.provider.generateAvatar(request);
  }
}
