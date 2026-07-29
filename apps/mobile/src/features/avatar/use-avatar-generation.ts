import { useCallback, useState } from 'react';
import { createUpload, uploadBytes, completeUpload } from '../wardrobe/capture/api/media-api';
import { createAvatar, regenerateAvatar } from './api/avatar-api';

export type GeneratePhase = 'idle' | 'uploading' | 'creating';

export interface GenerateInput {
  frontUri: string;
  frontType: string;
  /** Optional — a real height gives an accurately-scaled (sizing-ready) twin. */
  heightCm?: number;
  weightKg?: number;
  /** Optional side photo for better depth. */
  sideUri?: string;
  sideType?: string;
  regenerate?: boolean;
}

async function uploadImage(uri: string, contentType: string): Promise<string> {
  const created = await createUpload(contentType);
  await uploadBytes(created.uploadUrl, uri, contentType);
  await completeUpload(created.imageId, {});
  return created.imageId;
}

/**
 * Turns the wizard's inputs into a running generation: uploads the two guided
 * photos (temporary inputs), then starts the async job. Returns the new avatar's
 * id so the Result screen can poll it. Never throws to the UI — failures surface
 * as a friendly `error`.
 */
export function useAvatarGeneration(): {
  phase: GeneratePhase;
  error: string | null;
  generate: (input: GenerateInput) => Promise<string | null>;
} {
  const [phase, setPhase] = useState<GeneratePhase>('idle');
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (input: GenerateInput): Promise<string | null> => {
    setError(null);
    setPhase('uploading');
    try {
      const frontImageId = await uploadImage(input.frontUri, input.frontType);
      const sideImageId =
        input.sideUri !== undefined && input.sideType !== undefined
          ? await uploadImage(input.sideUri, input.sideType)
          : undefined;
      setPhase('creating');
      const body = {
        frontImageId,
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
        ...(sideImageId !== undefined ? { sideImageId } : {}),
      };
      const avatar =
        input.regenerate === true ? await regenerateAvatar(body) : await createAvatar(body);
      return avatar.id;
    } catch {
      setError("Couldn't start your avatar. Check your connection and try again.");
      setPhase('idle');
      return null;
    }
  }, []);

  return { phase, error, generate };
}
