import { useCallback, useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import type { ExtractedGarment } from '@persona/types';
import { track } from '../../../lib/analytics';
import { createWardrobeItem, linkImageToItem, verifyWardrobeItem } from '../api/wardrobe-api';
import type { VerifyWardrobeItemInput } from '../api/wardrobe-api';
import { completeUpload, createUpload, uploadBytes } from './api/media-api';
import { extractGarments } from './api/extraction-api';

export type CapturePhase = 'capturing' | 'extracting' | 'review' | 'saving' | 'error';

/** One AI-extracted attribute with the model's confidence. */
export interface ExtractedAttribute<T> {
  value: T;
  confidence: number;
}

/** The structured attributes the analysis pipeline suggests (ADR 0011). */
export interface ExtractedAttributes {
  category?: ExtractedAttribute<string>;
  subcategory?: ExtractedAttribute<string>;
  primaryColorFamily?: ExtractedAttribute<string>;
  pattern?: ExtractedAttribute<string>;
  formality?: ExtractedAttribute<string>;
  colors?: ExtractedAttribute<{ hex?: string; name?: string; family: string }[]>;
  materials?: ExtractedAttribute<{ name: string; percentage?: number }[]>;
  seasons?: ExtractedAttribute<string[]>;
  occasions?: ExtractedAttribute<string[]>;
}

/**
 * A single detected garment the user reviews: its own crop image + suggested
 * attributes, whether it's selected to save, and the (optionally edited) values
 * that will be persisted. Each candidate becomes an INDEPENDENT wardrobe item.
 */
export interface GarmentCandidate {
  key: string;
  cropImageId: string;
  cropUrl: string | null;
  label: string | null;
  confidence: number;
  analysis: ExtractedAttributes;
  edited: VerifyWardrobeItemInput;
  selected: boolean;
}

/** Client-facing stage labels for the extraction animation. */
export const EXTRACT_STAGES = [
  'Uploading photo',
  'Finding garments',
  'Cropping each piece',
  'Cataloguing',
  'Ready',
];

/** Flatten normalised suggestion attributes into an editable/saveable payload. */
function toEdited(a: ExtractedAttributes): VerifyWardrobeItemInput {
  return {
    ...(a.category !== undefined
      ? { category: a.category.value as VerifyWardrobeItemInput['category'] }
      : {}),
    ...(a.subcategory !== undefined ? { subcategory: a.subcategory.value } : {}),
    ...(a.primaryColorFamily !== undefined
      ? { primaryColorFamily: a.primaryColorFamily.value }
      : {}),
    ...(a.pattern !== undefined ? { pattern: a.pattern.value } : {}),
    ...(a.formality !== undefined ? { formality: a.formality.value } : {}),
    ...(a.colors !== undefined ? { colors: a.colors.value } : {}),
    ...(a.materials !== undefined ? { materials: a.materials.value } : {}),
    ...(a.seasons !== undefined ? { seasons: a.seasons.value } : {}),
    ...(a.occasions !== undefined ? { occasions: a.occasions.value } : {}),
  };
}

/**
 * Orchestrates the multi-garment capture journey: pick one photo → upload it as
 * temporary analysis input → the server detects, crops, and catalogues every
 * garment → the user reviews the candidates, deselects wrong ones, and saves the
 * rest as INDEPENDENT wardrobe items (each with its own crop). The source photo
 * is never saved as a wardrobe asset.
 */
export function useGarmentCapture(): {
  phase: CapturePhase;
  sourceUri: string | null;
  stageIndex: number;
  stages: string[];
  error: string | null;
  candidates: GarmentCandidate[];
  selectedCount: number;
  pick: (source: 'camera' | 'gallery') => Promise<void>;
  toggle: (key: string) => void;
  edit: (key: string, patch: VerifyWardrobeItemInput) => void;
  save: () => Promise<number | null>;
  reset: () => void;
} {
  const [phase, setPhase] = useState<CapturePhase>('capturing');
  const [sourceUri, setSourceUri] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<GarmentCandidate[]>([]);

  const keySeq = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const runExtraction = useCallback(async (uri: string, contentType: string): Promise<void> => {
    setPhase('extracting');
    setStageIndex(0);
    try {
      const created = await createUpload(contentType);
      setStageIndex(1);
      await uploadBytes(created.uploadUrl, uri, contentType);
      await completeUpload(created.imageId, {});
      const result = await extractGarments(created.imageId);
      if (!mounted.current) return;

      if (result.rejected !== null) {
        setError(result.rejected[0] ?? "That photo didn't work — try another.");
        setPhase('error');
        return;
      }
      if (result.garments.length === 0) {
        setError('No garments detected in that photo. Try a clearer, full-length shot.');
        setPhase('error');
        return;
      }

      setStageIndex(EXTRACT_STAGES.length);
      setCandidates(
        result.garments.map((g: ExtractedGarment) => {
          keySeq.current += 1;
          const analysis = g.attributes as ExtractedAttributes;
          return {
            key: `g${keySeq.current}`,
            cropImageId: g.cropImageId,
            cropUrl: g.cropUrl,
            label: g.label,
            confidence: g.confidence,
            analysis,
            edited: toEdited(analysis),
            selected: true,
          };
        }),
      );
      setPhase('review');
    } catch {
      if (mounted.current) {
        setError("Couldn't scan that photo. Check your connection and try again.");
        setPhase('error');
      }
    }
  }, []);

  const pick = useCallback(
    async (source: 'camera' | 'gallery'): Promise<void> => {
      setError(null);
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Persona needs permission to add a photo.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      if (asset === undefined) return;
      setSourceUri(asset.uri);
      track('garment_extraction_requested', {});
      void runExtraction(asset.uri, asset.mimeType ?? 'image/jpeg');
    },
    [runExtraction],
  );

  const toggle = useCallback((key: string): void => {
    setCandidates((prev) => prev.map((c) => (c.key === key ? { ...c, selected: !c.selected } : c)));
  }, []);

  const edit = useCallback((key: string, patch: VerifyWardrobeItemInput): void => {
    setCandidates((prev) => prev.map((c) => (c.key === key ? { ...c, edited: patch } : c)));
  }, []);

  /** Persist each selected candidate as its own wardrobe item; returns the count saved. */
  const save = useCallback(async (): Promise<number | null> => {
    const chosen = candidates.filter((c) => c.selected);
    if (chosen.length === 0) return 0;
    setPhase('saving');
    try {
      let saved = 0;
      for (const c of chosen) {
        const category = c.edited.category ?? 'other';
        const item = await createWardrobeItem({ category });
        await verifyWardrobeItem(item.id, { ...c.edited, category });
        await linkImageToItem(item.id, c.cropImageId);
        saved += 1;
      }
      track('garments_saved', { count: saved });
      return saved;
    } catch {
      if (mounted.current) {
        setError('Some garments could not be saved. Please try again.');
        setPhase('review');
      }
      return null;
    }
  }, [candidates]);

  const reset = useCallback((): void => {
    setPhase('capturing');
    setSourceUri(null);
    setStageIndex(0);
    setError(null);
    setCandidates([]);
  }, []);

  return {
    phase,
    sourceUri,
    stageIndex,
    stages: EXTRACT_STAGES,
    error,
    candidates,
    selectedCount: candidates.filter((c) => c.selected).length,
    pick,
    toggle,
    edit,
    save,
    reset,
  };
}
