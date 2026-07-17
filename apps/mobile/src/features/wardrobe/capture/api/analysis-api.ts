import { apiFetch } from '../../../../lib/api-client';

export interface AnalysisAccepted {
  itemId: string;
  imageId: string;
  status: string;
}

/**
 * Queue AI garment analysis for an item image (feature-flagged, async — ADR
 * 0011). Returns 202; the client then polls the item for `aiMetadata.status`.
 */
export const requestAnalysis = (itemId: string, imageId: string): Promise<AnalysisAccepted> =>
  apiFetch<AnalysisAccepted>('/analysis/garment', {
    method: 'POST',
    body: JSON.stringify({ itemId, imageId }),
  });
