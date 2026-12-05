// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useLayoutReveal.ts
 * @input An open state, an `animatedLayout` handle, and the ref of the region
 *   that opens and closes
 * @output Exports useLayoutReveal: the callback that measures an open-state
 *   change before it commits, a ref callback to merge into the region's ref,
 *   and whether the region is still playing its exit
 * @position Private to Collapsible, which reveals and conceals its content
 *   region through it, on the shared motion (motion/animatedLayout.ts)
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
  holdLayoutExit,
  playLayoutChange,
  releaseLayoutExit,
  reportLayoutChange,
  type AnimatedLayout,
} from '../motion/animatedLayout';

export interface LayoutReveal {
  /**
   * Measures the change before it commits. Pass it to `LayoutChangeSnapshot`
   * with the open state as its value.
   */
  measureBefore: () => void;
  /**
   * Merge it into the region's `ref`, beside the ref the owner passed.
   */
  trackRegion: (element: HTMLElement | null) => void;
  /**
   * True while a close plays its exit. The region stays rendered until it is
   * false, then hides.
   */
  isExiting: boolean;
}

/**
 * Reveals the region on open and conceals it on close through
 * `animatedLayout`: the content after it in the handle's area glides, and the
 * region plays its edge reveal on the same motion. Without a handle, nothing
 * moves and the change lands at once.
 */
export function useLayoutReveal(
  isOpen: boolean,
  animatedLayout: AnimatedLayout | null | undefined,
  regionRef: RefObject<HTMLElement | null>,
): LayoutReveal {
  const layoutChange = useMemo(
    () => reportLayoutChange(animatedLayout, regionRef),
    [animatedLayout, regionRef],
  );
  const measureBefore = useCallback(
    () => layoutChange.measureBefore(),
    [layoutChange],
  );
  // A close with a handle keeps the region rendered while it plays its exit
  // (the exit makes it inert and gives up its space), then hides it. Derived
  // from the open state as it changes, during render, so the closing commit
  // already keeps it.
  const [renderedIsOpen, setRenderedIsOpen] = useState(isOpen);
  const [isExiting, setIsExiting] = useState(false);
  if (renderedIsOpen !== isOpen) {
    setRenderedIsOpen(isOpen);
    setIsExiting(!isOpen && animatedLayout != null);
  }
  const endExit = useCallback(() => {
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- holdLayoutExit decides from layout read in the closing commit (the region's place in the area's visible part, Reduce Motion, and whether an end margin frees its space); an exit it does not hold hides the region before the frame paints
    setIsExiting(false);
  }, []);
  // A region removed mid-exit has no exit left to finish. Ending it here
  // keeps the region hidden when it renders again.
  const trackRegion = useCallback((element: HTMLElement | null) => {
    if (element == null) {
      setIsExiting(false);
    }
  }, []);
  const wasOpenRef = useRef(isOpen);
  // Effect: syncs the shared reveal's Web Animations with the open state,
  // after the commit that changes it.
  useLayoutEffect(() => {
    if (wasOpenRef.current === isOpen) {
      return;
    }
    wasOpenRef.current = isOpen;
    const region = regionRef.current;
    if (region == null) {
      // A close while the region is not rendered has no exit to play.
      if (isExiting) {
        endExit();
      }
      return;
    }
    // A change that was not measured (no handle) lands at once, entrance and
    // exit included, so the region and what follows stay in step.
    const isMeasured = layoutChange.animate();
    if (isOpen) {
      // Opened again mid-exit: the region takes its place in flow.
      releaseLayoutExit(region);
      if (isMeasured) {
        playLayoutChange(animatedLayout, region);
      }
      return;
    }
    const isHeld =
      isExiting &&
      isMeasured &&
      holdLayoutExit(animatedLayout, region, endExit);
    if (isExiting && !isHeld) {
      // An exit holdLayoutExit did not hold (unmeasured, out of view, an
      // immediate Reduce Motion change, or no margin frees its space): hide
      // the region before this frame paints.
      endExit();
    }
  }, [isOpen, isExiting, layoutChange, animatedLayout, regionRef, endExit]);
  // Effect: syncs the exit's inline styles with the hidden region.
  useLayoutEffect(() => {
    if (!isOpen && !isExiting && regionRef.current != null) {
      releaseLayoutExit(regionRef.current);
    }
  }, [isOpen, isExiting, regionRef]);
  return {measureBefore, trackRegion, isExiting};
}
