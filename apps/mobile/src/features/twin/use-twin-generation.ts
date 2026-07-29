import { useEffect, useState } from 'react';
import type { CreateTwinInput } from './api/twin-api';
import { twinEngine } from './twin-engine.instance';
import type { TwinEngineState } from './twin-generation.engine';

/**
 * Thin React binding over the singleton {@link twinEngine}. All flow logic lives
 * in the (framework-free, unit-tested) engine; this just mirrors its state for
 * the screens. Provider- and transport-agnostic by construction.
 */
export function useTwinGeneration(): {
  state: TwinEngineState;
  start: (input: CreateTwinInput) => Promise<void>;
  resume: () => Promise<boolean>;
  cancel: () => void;
} {
  const [state, setState] = useState<TwinEngineState>(twinEngine.getState());
  useEffect(() => twinEngine.subscribe(setState), []);
  return {
    state,
    start: (input) => twinEngine.start(input),
    resume: () => twinEngine.resume(),
    cancel: () => twinEngine.cancel(),
  };
}
