// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useComponentRevision(name)`: the behaviour revision of a native component in this binary, as `AstryxPlatformInfo`
 * reports it (`components`), for a feature a component only has from some revision on — the pattern every
 * revision-gated option in the library uses (the zoom pager's `panRequiresTwoFingers`, `doubleTapCenters`). The answer
 * is synchronous where the binary carries the revisions in the info module's constants (PlatformInfo 3+): the first
 * render already knows. An older binary answers null until the hook has asked `AstryxPlatformInfo.get()` once, then
 * re-renders with the revision; null also without the module, for a component this binary does not have, under the
 * provider's `isPlatformEnabled={false}`, and while `isEnabled` is false (a view the caller has already found absent:
 * then the info module is not asked at all).
 *
 *   const revision = useComponentRevision('AstryxZoomPager');   // 2, or null while unknown
 *   const hasTwoFingerPan = revision !== null && revision >= 2;
 */
import React from 'react';
import {AstryxPlatformInfo} from '../../../platform/src/platformInfo/platformInfo';
import {usePlatformEnabled} from './context';
import {meetsRevision} from '../../../platform/src/revisionEpoch';
import {capabilityRevision} from '../../../platform/src/capabilityRevision';

export interface UseComponentRevisionOptions {
  /** False: answer null and ask nothing (the caller already knows the view is absent here). Default true. */
  readonly isEnabled?: boolean;
}

/** The revision as the platform knows it now, or null (no module, unknown yet, a component this binary lacks, or a throwing module). */
function readRevision(name: string): number | null {
  try {
    return AstryxPlatformInfo.componentRevision(name);
  } catch {
    return null;
  }
}

/** The PlatformInfo module revision whose constants carry the component revisions (a synchronous, final answer). */
const REVISIONS_IN_CONSTANTS = 3;

/** Whether a null answer is final: no module, or a binary whose constants already list the components. */
function isFinal(): boolean {
  try {
    const version = capabilityRevision(AstryxPlatformInfo);
    return version === null || meetsRevision(version, REVISIONS_IN_CONSTANTS);
  } catch {
    return true;
  }
}

export function useComponentRevision(
  name: string,
  {isEnabled = true}: UseComponentRevisionOptions = {},
): number | null {
  const isPlatformEnabled = usePlatformEnabled();
  const active = isPlatformEnabled && isEnabled;
  const [known, setKnown] = React.useState<number | null>(() =>
    active ? readRevision(name) : null,
  );
  React.useEffect(() => {
    if (!active) {
      setKnown(null);
      return undefined;
    }
    const now = readRevision(name);
    setKnown(now);
    // The constants answered (or the component is simply not there on a binary that lists them): nothing to wait for.
    if (now !== null || isFinal()) {
      return undefined;
    }
    // An older binary: one `get()` fills the platform's cache, and `componentRevision` reads it from then on.
    let live = true;
    AstryxPlatformInfo.get().then(() => {
      if (live) {
        setKnown(readRevision(name));
      }
    });
    return () => {
      live = false;
    };
  }, [active, name]);
  return active ? known : null;
}
