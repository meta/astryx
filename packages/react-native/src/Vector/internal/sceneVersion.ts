// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The scene version a registered vector view draws (Vector's caller checked the view): the binary's report
 * (`AstryxVectorInfo`, its `version` constant). When the report module is there but its version is missing or unreadable
 * (a host that serves the module without filling its report), scene version 1,
 * which every vector view reads, and development warns once naming the inconsistency, never a silent blank chart.
 * Without a report module (an older binary) nothing is drawn. Read once per Vector mount.
 */
import {AstryxVectorInfo} from '../../../platform/src/vector/vectorInfo';

/** The scene version every vector view reads: what a registered view draws when its report gives no version. */
export const BASELINE_SCENE_VERSION = 1;
let warned = false;

/** The highest scene version this binary's vector view reads (0: draw nothing, no report module). */
export function binarySceneVersion(): number {
  let available = false;
  let version: number | null = null;
  try {
    available = AstryxVectorInfo.isAvailable();
    version = AstryxVectorInfo.version();
  } catch {
    version = null;
  }
  if (version !== null && Number.isInteger(version) && version > 0) {
    return version;
  }
  if (!available) {
    return 0;
  }
  if (__DEV__ && !warned) {
    warned = true;
    console.warn(
      `Vector: the vector view is registered but AstryxVectorInfo reports no scene version (${String(version)}); drawing scene version ${BASELINE_SCENE_VERSION}. A host that does not fill the report, or a capability this project was not granted.`,
    );
  }
  return BASELINE_SCENE_VERSION;
}

/** Tests: the once-only warning may fire again. */
export function resetSceneVersionWarningForTesting(): void {
  warned = false;
}
