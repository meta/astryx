// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useHiddenRegionMotion.ts
 * @input A region's committed hidden state, its edge reports and elements
 * @output Exports `useHiddenRegionMotion`: plays a shell region's hide or
 *   show after the commit, puts back its scroll on a show, and pauses it
 *   once its hide has ended
 * @position Internal to Core, not exported from the AppShell entry. AppShell
 *   calls it once for the top nav and once for the side nav with the phone
 *   bar.
 */

import {useLayoutEffect, type RefObject} from 'react';

import {scrollToOffsets, type ScrollOffsets} from '../motion/scrollOffsets';
import {HasActivity} from './appShellActivity';

type Region = RefObject<HTMLElement | null>;

/** The part of an edge report this hook plays after the commit. */
interface EdgeMotion {
  animate(): void;
}

/**
 * Calls `pause` once every motion running on `elements` has ended, or at
 * once when none runs. Returns a cancel for a change that comes first.
 */
function pauseAfterMotion(
  elements: ReadonlyArray<HTMLElement | null>,
  pause: () => void,
): (() => void) | undefined {
  if (!HasActivity) {
    return;
  }
  const running = elements.flatMap(element => element?.getAnimations?.() ?? []);
  if (running.length === 0) {
    pause();
    return;
  }
  let isCancelled = false;
  void Promise.allSettled(
    running.map(async animation => animation.finished),
  ).then(() => {
    if (!isCancelled) {
      pause();
    }
  });
  return () => {
    isCancelled = true;
  };
}

/** Puts back the offsets read before a hide, once. */
function restoreScroll(scrollRef: {current: ScrollOffsets}): void {
  scrollToOffsets(scrollRef.current);
  scrollRef.current = [];
}

/**
 * Plays a region's edge motion after its hidden state commits. On a show it
 * puts back the scroll offsets read before the hide, because the pause
 * dropped them. On a hide it pauses the region once the motion ends.
 */
export function useHiddenRegionMotion(
  isHidden: boolean,
  scrollRef: {current: ScrollOffsets},
  onPaused: (isPaused: true) => void,
  edge: EdgeMotion,
  region: Region,
  otherEdge?: EdgeMotion,
  otherRegion?: Region,
): void {
  // Effect: synchronizes a shell region's edge motion, scroll offsets and pause with its committed hidden state. Not a callback, ref callback or CSS because hiddenRegions is a controlled prop that changes with no callback, and the motion starts after the commit.
  useLayoutEffect(() => {
    edge.animate();
    otherEdge?.animate();
    if (!isHidden) {
      restoreScroll(scrollRef);
      return;
    }
    return pauseAfterMotion(
      [region.current, otherRegion?.current ?? null],
      () => onPaused(true),
    );
  }, [isHidden, scrollRef, onPaused, edge, region, otherEdge, otherRegion]);
}
