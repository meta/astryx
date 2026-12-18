// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file sheetCloseWait.ts
 * @input A standalone sheet's refs (SheetWaitParts), from useSheetGestures
 * @output createSheetCloseWait and refusalWaitOffset: the wait at the peek
 *   while the sheet asks before a close (`renderConfirmation`), its move
 *   there and back from the release of the swipe it continues, and its
 *   follow of a resize, a rotation and a new sheet height
 * @position Internal to BottomSheet. useSheetGestures creates one for a
 *   sheet that takes `renderConfirmation`. The confirmation's modal layer
 *   holds the sheet's input, so the wait holds none.
 *
 * SYNC: When useSheetGestures' drag state or refs change, update
 * SheetWaitParts.
 */

import {animatorFor, type SpringTransition} from '../motion/animator';
import {sheet} from '../motion/uikit/sheet';
import {springs} from '../motion/uikit/springs';
import {PEEK_MAX_HEIGHT_RATIO} from './snapOffsets';

/**
 * What the wait reads, from useSheetGestures, in one list: the sheet's
 * panel, its fully open height, its detents, the surface it keeps below the
 * screen, the offset of the detent it rests at, whether a drag is in flight,
 * and the release of the swipe that last asked to close the sheet.
 */
export type SheetWaitParts = readonly [
  panel: {readonly current: HTMLElement | null},
  measureHeight: () => number,
  resolveDetents: (height: number) => {readonly peekOffset: number | null},
  offscreenInset: {readonly current: number},
  activeOffset: {readonly current: number},
  drag: {readonly current: unknown},
  release: {current: SheetRelease | null},
];

export interface SheetCloseWait {
  /**
   * Moves the sheet to its peek, back, or nowhere, for its owner's open
   * state and whether it waits (open, uncovered and asking). The sheet syncs
   * after each commit that can move it, the one that starts asking included.
   */
  readonly sync: (isOpen: boolean, isWaiting: boolean) => void;
  /** Drops the wait at once, for a sheet that is hidden or unmounted. */
  readonly clear: () => void;
}

/**
 * The offset a sheet waits at while it asks before a close.
 * A sheet with a peek detent waits at that detent. Any other sheet keeps a
 * quarter of its fully open visible height in view, the measure that makes a
 * stop a peek, and never less than `grabberBand`, the band that holds its
 * grabber. The wait never shows more of the sheet than the sheet has.
 */
export function refusalWaitOffset(
  peekOffset: number | null,
  visibleSheetHeight: number,
  grabberBand: number,
): number {
  if (peekOffset != null) {
    return peekOffset;
  }
  const shown = Math.min(
    visibleSheetHeight,
    Math.max(PEEK_MAX_HEIGHT_RATIO * visibleSheetHeight, grabberBand),
  );
  return Math.max(0, visibleSheetHeight - shown);
}

/** The release of a swipe that asked to close the sheet. */
export interface SheetRelease {
  /** Where the finger let go, px below the tallest detent. */
  readonly offset: number;
  /** The release velocity, px/s, positive toward closed. */
  readonly velocity: number;
  readonly isTouch: boolean;
}

/**
 * The animator cross-fades a wait's move under Reduce Motion, and clears the
 * opacity it wrote a frame or more after the fade ends. The panel's own CSS
 * opacity transition stays off until then, at most this many frames.
 * Otherwise WebKit runs that transition again from the value the fade wrote.
 */
const MAX_FADE_RETIRE_FRAMES = 10;

/** The wait for one sheet, from useSheetGestures' refs. */
export function createSheetCloseWait([
  panelRef,
  measureHeight,
  resolveDetents,
  insetRef,
  activeRef,
  dragRef,
  releaseRef,
]: SheetWaitParts): SheetCloseWait {
  let phase: 'none' | 'waiting' | 'leaving' = 'none';
  let wait: {
    element: HTMLElement;
    distance: number;
    grabberBand: number;
  } | null = null;
  let opacityHold: {
    element: HTMLElement;
    transitionProperty: string;
    fades: number;
  } | null = null;

  // The geometry the wait reads; null before the sheet is measured, or while
  // a drag runs.
  const readGeometry = () => {
    const element = panelRef.current;
    const height = measureHeight();
    if (element == null || height <= 0 || dragRef.current != null) {
      return null;
    }
    return {
      element,
      peekOffset: resolveDetents(height).peekOffset,
      visibleHeight: Math.max(0, height - insetRef.current),
      activeOffset: activeRef.current,
    };
  };
  const distanceFor = (
    geometry: NonNullable<ReturnType<typeof readGeometry>>,
    grabberBand: number,
  ) =>
    Math.max(
      0,
      refusalWaitOffset(
        geometry.peekOffset,
        geometry.visibleHeight,
        grabberBand,
      ) - geometry.activeOffset,
    );

  const holdOpacityTransition = (
    element: HTMLElement,
    finished: Promise<boolean>,
  ) => {
    let current = opacityHold;
    if (current == null) {
      current = {
        element,
        transitionProperty: element.style.transitionProperty,
        fades: 0,
      };
      opacityHold = current;
      element.style.transitionProperty = 'transform';
    }
    const hold = current;
    hold.fades += 1;
    void finished.then(() => {
      hold.fades -= 1;
      let frames = 0;
      const restore = () => {
        if (hold.fades > 0 || opacityHold !== hold) {
          return;
        }
        if (
          hold.element.style.opacity !== '' &&
          frames < MAX_FADE_RETIRE_FRAMES
        ) {
          frames += 1;
          requestAnimationFrame(restore);
          return;
        }
        opacityHold = null;
        // The cleared opacity is styled before the transition comes back.
        void getComputedStyle(hold.element).opacity;
        hold.element.style.transitionProperty = hold.transitionProperty;
      };
      restore();
    });
  };

  const move = (
    element: HTMLElement,
    y: number,
    transition: SpringTransition,
    options?: {touchRelease: boolean},
  ) => {
    const animator = animatorFor(element);
    const isCrossFade = animator.reducedMotion(options) === 'crossfade';
    const handle = animator.animate({y}, transition, options);
    if (isCrossFade) {
      holdOpacityTransition(element, handle.finished);
    }
  };

  // A resize, a rotation or a new sheet height moves the peek, and the waiting
  // sheet takes the new place. The sheet syncs after the commit its new
  // height makes, so the geometry is never read in the resize task.
  const follow = () => {
    if (wait == null || phase !== 'waiting') {
      return;
    }
    const geometry = readGeometry();
    if (geometry == null) {
      return;
    }
    const distance = distanceFor(geometry, wait.grabberBand);
    if (Math.abs(distance - wait.distance) <= 0.5) {
      return;
    }
    wait.distance = distance;
    animatorFor(wait.element).set({y: distance});
  };

  // Whether the wait started. It does not start before the sheet is
  // measured, or while a drag runs; the sheet syncs again when the drag ends.
  const start = (release: SheetRelease | null): boolean => {
    const geometry = readGeometry();
    if (geometry == null) {
      return false;
    }
    const {element} = geometry;
    // The panel's first child is its grab handle; its band reaches from the
    // panel's top to the handle's bottom. It is read once, so the follow
    // reads no layout.
    const top = element.getBoundingClientRect().top;
    const grabberBand =
      (element.firstElementChild?.getBoundingClientRect().bottom ?? top) - top;
    const distance = distanceFor(geometry, grabberBand);
    wait = {element, distance, grabberBand};
    if (release == null) {
      move(element, distance, {spring: springs.sheetDetent});
      return true;
    }
    // The release sent the sheet back toward its detent from where the
    // finger let go, in the same task. The wait continues the release
    // from there instead, so that return never shows.
    for (const animation of element.getAnimations?.() ?? []) {
      if ((animation as CSSTransition).transitionProperty === 'transform') {
        animation.cancel();
      }
    }
    animatorFor(element).set({y: release.offset - geometry.activeOffset});
    move(
      element,
      distance,
      {
        spring:
          Math.abs(release.velocity) >= sheet.release.fastSpeed
            ? springs.sheetReleaseFast
            : springs.sheetDetent,
        velocity: {y: release.velocity},
      },
      {touchRelease: release.isTouch},
    );
    return true;
  };

  return {
    sync(isOpen, isWaiting) {
      // The commit that starts asking spends the release that asked; any
      // other commit drops it.
      const spent = releaseRef.current;
      releaseRef.current = null;
      if (isWaiting) {
        if (phase === 'waiting') {
          follow();
          return;
        }
        if (start(spent)) {
          phase = 'waiting';
        }
      } else if (isOpen) {
        // The asking ended, or the sheet opened again on its way out.
        if (phase !== 'none') {
          phase = 'none';
          if (wait != null) {
            move(wait.element, 0, {spring: springs.sheetDetent});
            wait = null;
          }
        }
      } else if (phase === 'waiting') {
        // A close while it waits leaves from the peek.
        phase = 'leaving';
      }
    },
    clear() {
      phase = 'none';
      if (wait != null) {
        animatorFor(wait.element).set({y: 0});
        wait = null;
      }
    },
  };
}
