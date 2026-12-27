// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useHiddenRegionMotion.ts
 * @input A region's committed hidden state, its edge reports and elements
 * @output Exports `useHiddenRegionMotion`: plays the shell regions' hide or
 *   show after the commit, puts back a region's scroll on a show, and pauses
 *   it once its hide has ended
 * @position Internal to Core, not exported from the AppShell entry. AppShell
 *   calls it once, for the top nav and for the side nav with the phone bar.
 */

import {useLayoutEffect, type RefObject} from 'react';

import {useCommittedRef} from '../hooks/useCommittedRef';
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
 * One shell region the motion plays for: whether it is hidden in this commit,
 * the scroll offsets read before its hide, the setter that pauses it once its
 * hide has ended, the edge reports measured before its change, and its
 * elements, whose motion the pause waits for.
 */
export type HiddenRegion = readonly [
  isHidden: boolean,
  scrollRef: {current: ScrollOffsets},
  onPaused: (isPaused: true) => void,
  edges: ReadonlyArray<EdgeMotion>,
  elements: ReadonlyArray<Region>,
];

/**
 * Plays each region's edge motion after its hidden state commits. An edge
 * that measured nothing before the commit plays nothing, so only a region
 * that changed moves. On a show it puts back the scroll offsets read before
 * the hide, because the pause dropped them. On a hide it pauses the region
 * once the motion ends.
 */
export function useHiddenRegionMotion(
  topNav: HiddenRegion,
  sideNav: HiddenRegion,
): void {
  const regionsRef = useCommittedRef([topNav, sideNav]);
  const [isTopNavHidden] = topNav;
  const [isSideNavHidden] = sideNav;
  // Effect: synchronizes the shell regions' edge motion, scroll offsets and pause with their committed hidden state. Not a callback, ref callback or CSS because hiddenRegions is a controlled prop that changes with no callback, and the motion starts after the commit.
  useLayoutEffect(() => {
    const cancels = regionsRef.current.map(
      ([isHidden, scrollRef, onPaused, edges, elements]) => {
        edges.forEach(edge => edge.animate());
        if (!isHidden) {
          restoreScroll(scrollRef);
          return undefined;
        }
        return pauseAfterMotion(
          elements.map(element => element.current),
          () => onPaused(true),
        );
      },
    );
    return () => cancels.forEach(cancel => cancel?.());
  }, [isTopNavHidden, isSideNavHidden, regionsRef]);
}
