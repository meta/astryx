// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useDrawerSectionReveal.ts
 * @input Whether a TopNav drawer section is expanded
 * @output Exports useDrawerSectionReveal: the section's region ref, the
 *   callback that measures a change before it commits, and whether the region
 *   is hidden
 * @position Internal to TopNav; TopNavMenu and TopNavMegaMenu use it in drawer
 *   mode
 */

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  createAnimatedLayout,
  holdLayoutExit,
  playLayoutChange,
  releaseLayoutExit,
  reportLayoutChange,
} from '../motion/animatedLayout';

export interface DrawerSectionReveal {
  /** The section's items region. */
  regionRef: RefObject<HTMLDivElement | null>;
  /** Pass to `LayoutChangeSnapshot` with `isExpanded` as its value. */
  measureBefore: () => void;
  /** True once a collapse has played its exit. */
  isHidden: boolean;
}

/**
 * A per-frame height change would lay out every section below on every frame.
 * The shared reveal lays them out once and glides them there, and the region
 * reveals or conceals by its edge. The area is the drawer dialog, or the nav,
 * that holds the section, so every section that moves is in it.
 */
export function useDrawerSectionReveal(
  isExpanded: boolean,
): DrawerSectionReveal {
  const regionRef = useRef<HTMLDivElement>(null);
  const layout = useMemo(
    () =>
      createAnimatedLayout(
        () =>
          regionRef.current?.parentElement?.closest(
            'dialog, [role="dialog"], nav',
          ) ?? null,
      ),
    [],
  );
  const change = useMemo(() => reportLayoutChange(layout, regionRef), [layout]);
  const measureBefore = useCallback(() => change.measureBefore(), [change]);
  // A collapse keeps the region rendered while it plays its exit, then hides
  // it. Derived during render, so the collapsing commit already keeps it.
  const [renderedIsExpanded, setRenderedIsExpanded] = useState(isExpanded);
  const [isExiting, setIsExiting] = useState(false);
  if (renderedIsExpanded !== isExpanded) {
    setRenderedIsExpanded(isExpanded);
    setIsExiting(!isExpanded);
  }
  const endExit = useCallback(() => {
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- holdLayoutExit decides from layout read in the collapsing commit; an exit it does not hold hides the region before the frame paints
    setIsExiting(false);
  }, []);
  const wasExpandedRef = useRef(isExpanded);
  // Effect: syncs the shared reveal's Web Animations with the section's open
  // state, after the commit that changes it.
  useLayoutEffect(() => {
    if (wasExpandedRef.current === isExpanded) {
      return;
    }
    wasExpandedRef.current = isExpanded;
    const region = regionRef.current;
    if (region == null) {
      return;
    }
    // A change that was not measured lands at once.
    const isMeasured = change.animate();
    if (isExpanded) {
      releaseLayoutExit(region);
      if (isMeasured) {
        playLayoutChange(layout, region);
      }
      return;
    }
    const isHeld =
      isExiting && isMeasured && holdLayoutExit(layout, region, endExit);
    if (isExiting && !isHeld) {
      endExit();
    }
  }, [isExpanded, isExiting, change, layout, endExit]);
  // Effect: syncs the exit's inline styles with the hidden region.
  useLayoutEffect(() => {
    if (!isExpanded && !isExiting && regionRef.current != null) {
      // Hidden again after its exit: drop the exit's inline values.
      releaseLayoutExit(regionRef.current);
    }
  }, [isExpanded, isExiting]);
  return {regionRef, measureBefore, isHidden: !isExpanded && !isExiting};
}
