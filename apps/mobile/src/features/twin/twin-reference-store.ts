import type { TwinReference } from '@persona/types';

/**
 * Persistence boundary for the in-flight {@link TwinReference} — lets the app
 * reconnect + resume polling after a restart. An abstraction so the backing can
 * change without touching the flow: the default is in-memory (survives screen
 * remounts + navigation within a session); swap in an AsyncStorage/SecureStore
 * implementation for true cross-process persistence (a native module → one build).
 */
export interface TwinReferenceStore {
  save(ref: TwinReference): Promise<void>;
  load(): Promise<TwinReference | null>;
  clear(): Promise<void>;
}

/** Module-singleton in-memory store (session-scoped). */
export class InMemoryTwinReferenceStore implements TwinReferenceStore {
  private ref: TwinReference | null = null;
  async save(ref: TwinReference): Promise<void> {
    this.ref = ref;
  }
  async load(): Promise<TwinReference | null> {
    return this.ref;
  }
  async clear(): Promise<void> {
    this.ref = null;
  }
}

/** The app-wide store instance (session persistence). */
export const twinReferenceStore: TwinReferenceStore = new InMemoryTwinReferenceStore();
