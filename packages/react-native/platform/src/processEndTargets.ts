// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The mounted native web views a test can script a content process ending on (web view revision 13, `/testing`'s
 * `emitWebContentProcessEnded`). Core keeps the registry so `/testing` reaches it without importing the web capability:
 * the web capability's views register here while `/testing` is loaded, and only then (an app's views never join).
 */

/** A mounted native web view as a test scripts it: its testID, whether it reloads by itself, and its host event handler. */
export interface ProcessEndTarget {
  readonly testID: string | undefined;
  readonly reloads: () => boolean;
  readonly deliver: (nativeEvent: {
    url: string;
    reason: string;
    willReload: boolean;
  }) => void;
}

const mounted = new Set<ProcessEndTarget>();
/** Whether `/testing` is loaded: only then do mounted views register (an app's views never join the set). */
let isTracking = false;
const NOTHING = (): void => undefined;

/** @internal `/testing` turns the registry on when it loads (views mounted from then on can be scripted). */
export function trackProcessEndTargetsForTesting(): void {
  isTracking = true;
}

/** @internal A mounted view registers itself while `/testing` is loaded (the returned function forgets it). */
export function registerProcessEndTarget(target: ProcessEndTarget): () => void {
  if (!isTracking) {
    return NOTHING;
  }
  mounted.add(target);
  return () => {
    mounted.delete(target);
  };
}

/** @internal The mounted native web views (all, or the ones with `testID`). */
export function processEndTargets(
  testID?: string,
): readonly ProcessEndTarget[] {
  return [...mounted].filter(
    target => testID === undefined || target.testID === testID,
  );
}
