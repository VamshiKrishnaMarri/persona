import { TwinGenerationEngine } from './twin-generation.engine';
import { twinApi } from './api/twin-api';
import { twinReferenceStore } from './twin-reference-store';

/**
 * App-wide singleton engine — shared across the start/progress/result screens so
 * a generation started on one screen is observed on another and survives screen
 * remounts (session-scoped restart recovery via the reference store). Wired to
 * the live HTTP API + the default reference store; the UI only ever touches the
 * engine's provider-agnostic state.
 */
export const twinEngine = new TwinGenerationEngine({
  api: twinApi,
  store: twinReferenceStore,
});
