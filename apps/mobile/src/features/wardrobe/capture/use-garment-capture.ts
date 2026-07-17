import { useCallback, useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { track } from '../../../lib/analytics';
import { createWardrobeItem, getWardrobeItem, linkImageToItem } from '../api/wardrobe-api';
import { completeUpload, createUpload, uploadBytes } from './api/media-api';
import { requestAnalysis } from './api/analysis-api';

export type PhotoSlot = 'front' | 'back' | 'detail';
export type PhotoStatus = 'uploading' | 'uploaded' | 'failed';
export type CapturePhase = 'capturing' | 'analyzing' | 'done' | 'error';

export interface CapturePhoto {
  key: string;
  slot: PhotoSlot;
  uri: string;
  contentType: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  status: PhotoStatus;
  imageId?: string;
}

/** Client-facing stage labels for the analysis animation (mirrors ADR 0011). */
export const CAPTURE_STAGES = [
  'Checking photo',
  'Detecting garment',
  'Extracting details',
  'Organising',
  'Ready',
];

/** The fixed photo slots (front/back/detail), rendered by the capture screen. */
export const CAPTURE_SLOTS: { slot: PhotoSlot; label: string }[] = [
  { slot: 'front', label: 'Front' },
  { slot: 'back', label: 'Back' },
  { slot: 'detail', label: 'Detail' },
];

const POLL_INTERVAL_MS = 700;
const POLL_MAX_TRIES = 40;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface AiMetaShape {
  status?: string;
}

/**
 * Orchestrates the Garment Capture journey — pick (camera/gallery) → resilient
 * upload → draft item + link → analyze → poll to a terminal state. Feature-
 * specific logic lives here; the screen only composes shared UI. Uploads (and
 * the draft item) survive an analysis failure so the user retries analysis
 * without re-uploading.
 */
export function useGarmentCapture(): {
  photos: CapturePhoto[];
  phase: CapturePhase;
  stageIndex: number;
  stages: string[];
  error: string | null;
  canAnalyze: boolean;
  pick: (source: 'camera' | 'gallery', slot: PhotoSlot) => Promise<void>;
  retry: (key: string) => void;
  analyze: () => Promise<void>;
  backToCapture: () => void;
  reset: () => void;
} {
  const [photos, setPhotos] = useState<CapturePhoto[]>([]);
  const [phase, setPhase] = useState<CapturePhase>('capturing');
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const draftItemId = useRef<string | null>(null);
  const keySeq = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const patch = useCallback((key: string, next: Partial<CapturePhoto>): void => {
    setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, ...next } : p)));
  }, []);

  const ensureDraft = useCallback(async (): Promise<string> => {
    if (draftItemId.current !== null) return draftItemId.current;
    const item = await createWardrobeItem({ category: 'other' });
    draftItemId.current = item.id;
    return item.id;
  }, []);

  const runUpload = useCallback(
    async (photo: CapturePhoto): Promise<void> => {
      try {
        const created = await createUpload(photo.contentType);
        await uploadBytes(created.uploadUrl, photo.uri, photo.contentType);
        await completeUpload(created.imageId, {
          sizeBytes: photo.sizeBytes,
          width: photo.width,
          height: photo.height,
        });
        const itemId = await ensureDraft();
        await linkImageToItem(itemId, created.imageId);
        if (!mounted.current) return;
        patch(photo.key, { status: 'uploaded', imageId: created.imageId });
        track('photo_uploaded', {});
      } catch {
        if (mounted.current) patch(photo.key, { status: 'failed' });
      }
    },
    [ensureDraft, patch],
  );

  const pick = useCallback(
    async (source: 'camera' | 'gallery', slot: PhotoSlot): Promise<void> => {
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
      keySeq.current += 1;
      const photo: CapturePhoto = {
        key: `p${keySeq.current}`,
        slot,
        uri: asset.uri,
        contentType: asset.mimeType ?? 'image/jpeg',
        width: asset.width,
        height: asset.height,
        sizeBytes: asset.fileSize,
        status: 'uploading',
      };
      setPhotos((prev) => [...prev.filter((p) => p.slot !== slot), photo]);
      void runUpload(photo);
    },
    [runUpload],
  );

  const retry = useCallback(
    (key: string): void => {
      setPhotos((prev) => {
        const target = prev.find((p) => p.key === key);
        if (target !== undefined) void runUpload({ ...target, status: 'uploading' });
        return prev.map((p) => (p.key === key ? { ...p, status: 'uploading' } : p));
      });
    },
    [runUpload],
  );

  const analyze = useCallback(async (): Promise<void> => {
    const first = photos.find((p) => p.status === 'uploaded' && p.imageId !== undefined);
    const itemId = draftItemId.current;
    if (first?.imageId === undefined || itemId === null) {
      setError('Add at least one photo first.');
      return;
    }
    setError(null);
    setPhase('analyzing');
    setStageIndex(0);
    track('garment_analysis_requested', {});
    try {
      await requestAnalysis(itemId, first.imageId);
      for (let i = 0; i < POLL_MAX_TRIES; i += 1) {
        if (!mounted.current) return;
        setStageIndex((s) => Math.min(s + 1, CAPTURE_STAGES.length - 2));
        await sleep(POLL_INTERVAL_MS);
        const item = await getWardrobeItem(itemId);
        const status = (item.aiMetadata as AiMetaShape | null)?.status;
        if (status === 'suggested' || status === 'verified') {
          if (!mounted.current) return;
          setStageIndex(CAPTURE_STAGES.length);
          setPhase('done');
          return;
        }
        if (status === 'failed' || status === 'rejected_quality') {
          if (!mounted.current) return;
          setError(
            status === 'rejected_quality'
              ? "This photo wasn't clear enough. Try another."
              : "Analysis didn't finish. Your photos are saved — try again.",
          );
          setPhase('error');
          return;
        }
      }
      if (mounted.current) {
        setError('Analysis is taking longer than expected. Your photos are saved.');
        setPhase('error');
      }
    } catch {
      if (mounted.current) {
        setError("Couldn't reach analysis. Your photos are saved — try again.");
        setPhase('error');
      }
    }
  }, [photos]);

  const backToCapture = useCallback((): void => {
    setError(null);
    setPhase('capturing');
  }, []);

  const reset = useCallback((): void => {
    draftItemId.current = null;
    setPhotos([]);
    setStageIndex(0);
    setError(null);
    setPhase('capturing');
  }, []);

  const canAnalyze = photos.some((p) => p.status === 'uploaded');

  return {
    photos,
    phase,
    stageIndex,
    stages: CAPTURE_STAGES,
    error,
    canAnalyze,
    pick,
    retry,
    analyze,
    backToCapture,
    reset,
  };
}
