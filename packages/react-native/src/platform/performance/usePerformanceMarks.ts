// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/performance/usePerformanceMarks.ts
 * @input The recorder's options (optional), from the component that opts the app in — the app root, a Labs screen
 * @output Recording on while the component is mounted (`AstryxPerformance.start()` / its stop), and the recorder's
 *   state as hook state: `isEnabled`, `isAvailable`, `hasEventTiming`, `hasLongTasks`
 * @position The declarative way in; `AstryxPerformance` is the object underneath (the Labs screen uses both: the hook
 *   to record, the object to take the entries). Two mounted hooks keep recording until both are gone.
 */
import {useEffect, useMemo, useSyncExternalStore} from 'react';
import {AstryxPerformance} from './marks';
import type {AstryxPerformanceOptions} from './marks';

export type PerformanceMarksState = Readonly<{
  /** Whether marks are being recorded now. */
  isEnabled: boolean;
  /** Whether this runtime has `performance.mark` / `performance.measure`. */
  isAvailable: boolean;
  /** Whether the runtime reports Event Timing (`event` entries), the source of `astryx.interaction.tap-to-frame`. */
  hasEventTiming: boolean;
  /** Whether the runtime reports Long Tasks (`longtask` entries), the source of `astryx.runtime.long-task`. */
  hasLongTasks: boolean;
}>;

/** Records the library's performance marks while mounted; options change restarts the recorder with them. */
export function usePerformanceMarks(
  options?: AstryxPerformanceOptions,
): PerformanceMarksState {
  // Options are data: the same values never restart the recorder.
  const key = JSON.stringify(options ?? null);
  useEffect(
    () => AstryxPerformance.start(options), // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the options' identity
    [key],
  );
  const isEnabled = useSyncExternalStore(
    AstryxPerformance.subscribe,
    AstryxPerformance.isEnabled,
    AstryxPerformance.isEnabled,
  );
  return useMemo(
    () => ({
      isEnabled,
      isAvailable: AstryxPerformance.isAvailable(),
      hasEventTiming: AstryxPerformance.hasEventTiming(),
      hasLongTasks: AstryxPerformance.hasLongTasks(),
    }),
    [isEnabled],
  );
}
