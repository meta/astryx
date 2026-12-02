// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file sheetCloseWait.ts
 * @input A standalone sheet's refs and the Core modules the wait uses, in
 *   one tuple (SheetWaitParts), from useSheetGestures
 * @output createSheetCloseWait and refusalWaitOffset: the wait at the peek
 *   while the owner keeps a refused close pending (`isClosePending`), its
 *   move there and back, the release of the swipe it continues, its follow of
 *   a resize, a rotation and a new sheet height, and the hold of the sheet's
 *   own input
 * @position useSheetGestures loads it with import() once a sheet that takes
 *   `isClosePending` opens, so a page that never sets it carries none of it.
 *   At run time it imports only Layer/inputHoldContent.ts, which imports
 *   nothing, so the page's first load splits off no shared chunk for it.
 *
 * SYNC: When useSheetGestures' drag state or refs change, update
 * SheetWaitParts.
 */

import type {ContentHold, holdInput} from '../Layer/inputHold';
import {createContentHold} from '../Layer/inputHoldContent';
import type {animatorFor, SpringTransition} from '../motion/animator';
import type {sheet} from '../motion/uikit/sheet';
import type {springs} from '../motion/uikit/springs';
import type {parentAcrossShadow} from '../utils/flatTree';
import type {subscribeInput} from '../utils/inputStream';
import type {observeMutations} from '../utils/sharedMutationObserver';
import type {observeResize} from '../utils/sharedResizeObserver';

/**
 * The share of the fully open height a peek detent shows at most. It is the
 * same as snapOffsets' PEEK_MAX_HEIGHT_RATIO. It is kept here so this module
 * does not import snapOffsets at run time.
 */
const PEEK_RATIO = 0.25;

/**
 * What the wait reads, from useSheetGestures, in one list: the sheet's
 * panel, its fully open height, its detents, the surface it keeps below the
 * screen, the offset of the detent it rests at (the live offset during a
 * drag) and the drag in flight; then the Core modules it uses.
 */
export type SheetWaitParts = readonly [
  panel: {readonly current: HTMLElement | null},
  measureHeight: () => number,
  resolveDetents: (height: number) => {readonly peekOffset: number | null},
  offscreenInset: {readonly current: number},
  activeOffset: {readonly current: number},
  drag: {
    readonly current: {
      readonly pointerType: string;
      readonly tracker: {velocity(releaseTime?: number): {y: number}};
    } | null;
  },
  animatorFor: typeof animatorFor,
  holdInput: typeof holdInput,
  springs: typeof springs,
  sheet: typeof sheet,
  subscribeInput: typeof subscribeInput,
  observeResize: typeof observeResize,
  parentAcrossShadow: typeof parentAcrossShadow,
  observeMutations: typeof observeMutations,
];

export interface SheetCloseWait {
  /**
   * Moves the sheet to its peek, back, or nowhere, for its owner's open
   * state and whether it waits (open, uncovered and `isClosePending`). The
   * sheet syncs after each commit that can move it, a refused close's
   * included.
   */
  readonly sync: (isOpen: boolean, isWaiting: boolean) => void;
  /** Drops the wait at once, for a sheet that is hidden or unmounted. */
  readonly clear: () => void;
}

/**
 * The offset a sheet waits at while its owner keeps a refused close pending.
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
    Math.max(PEEK_RATIO * visibleSheetHeight, grabberBand),
  );
  return Math.max(0, visibleSheetHeight - shown);
}

/** The release of a swipe that asked to close the sheet. */
interface SheetRelease {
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

let contentHold: ContentHold | undefined;

/** The wait for one sheet, from useSheetGestures' refs. */
export default function createSheetCloseWait([
  panelRef,
  measureHeight,
  resolveDetents,
  insetRef,
  activeRef,
  dragRef,
  animatorFor,
  holdInput,
  springs,
  sheet,
  subscribeInput,
  observeResize,
  parentAcrossShadow,
  observeMutations,
]: SheetWaitParts): SheetCloseWait {
  let phase: 'none' | 'waiting' | 'leaving' = 'none';
  let wait: {
    element: HTMLElement;
    distance: number;
    grabberBand: number;
  } | null = null;
  let release: SheetRelease | null = null;
  let disarm: (() => void) | null = null;
  let releaseHold: (() => void) | null = null;
  let stopFollowing: (() => void) | null = null;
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

  // The release of a drag on this sheet, read before the sheet's own handler
  // ends the drag. The next sync spends it: the sheet syncs in the commit that
  // refuses the close, so a commit an owner makes after an `await` finds none.
  // A release that no commit spends is dropped after its task.
  const noteRelease = (event: Event) => {
    const drag = dragRef.current;
    if (drag == null) {
      return;
    }
    const noted: SheetRelease = {
      offset: activeRef.current,
      velocity: drag.tracker.velocity(event.timeStamp).y,
      isTouch: drag.pointerType === 'touch',
    };
    release = noted;
    setTimeout(() => {
      if (release === noted) {
        release = null;
      }
    }, 0);
  };
  const arm = (isOn: boolean) => {
    if (!isOn) {
      disarm?.();
      disarm = null;
    } else if (disarm == null && typeof window !== 'undefined') {
      const stops = [
        subscribeInput(window, 'pointerup', noteRelease),
        subscribeInput(window, 'touchend', noteRelease),
      ];
      disarm = () => {
        for (const stop of stops) {
          stop();
        }
      };
    }
  };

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
    const handle =
      options == null
        ? animator.animate({y}, transition)
        : animator.animate({y}, transition, options);
    if (isCrossFade) {
      holdOpacityTransition(element, handle.finished);
    }
  };

  // A resize, a rotation or a new sheet height moves the peek, and the waiting
  // sheet takes the new place. The geometry is read once a frame, never in the
  // resize task, where the sheet's own re-anchor has just written layout.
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
  const startFollowing = (element: HTMLElement) => {
    let frame: number | null = null;
    const schedule = () => {
      if (frame != null) {
        return;
      }
      frame = -1;
      const id = requestAnimationFrame(() => {
        frame = null;
        follow();
      });
      if (frame === -1) {
        frame = id;
      }
    };
    const stops = [
      observeResize(element, schedule),
      subscribeInput(window, 'resize', schedule),
      subscribeInput(window, 'orientationchange', schedule),
    ];
    return () => {
      if (frame != null) {
        cancelAnimationFrame(frame);
      }
      for (const stop of stops) {
        stop();
      }
    };
  };

  const stopWaiting = () => {
    // The hold ends now, and its end settles, so nothing keeps the panel.
    releaseHold?.();
    releaseHold = null;
    stopFollowing?.();
    stopFollowing = null;
  };

  // Whether the wait started. It does not start before the sheet is
  // measured, or while a drag runs; the sheet syncs again when the drag ends.
  const start = (release: SheetRelease | null): boolean => {
    const geometry = readGeometry();
    if (geometry == null) {
      return false;
    }
    const {element} = geometry;
    // The panel's first child is its grab handle. Its band is read once, so
    // the follow reads no layout.
    const grabberBand =
      element.firstElementChild?.getBoundingClientRect().height ?? 0;
    const distance = distanceFor(geometry, grabberBand);
    wait = {element, distance, grabberBand};
    // The sheet holds its own panel's input. A layer in the top layer inside
    // it, such as a confirmation dialog in its content, keeps its own.
    let endHold = () => {};
    const unhold = holdInput(element, {
      until: new Promise<void>(resolve => {
        endHold = resolve;
      }),
      scope: 'content',
      content: (contentHold ??= createContentHold(
        parentAcrossShadow,
        subscribeInput,
        observeMutations,
      )),
    });
    releaseHold = () => {
      unhold();
      endHold();
    };
    stopFollowing = startFollowing(element);
    if (release == null) {
      move(element, distance, {spring: springs.sheetDetent});
      return true;
    }
    // The refusal's commit sent the sheet back toward its detent from where
    // the finger let go, in the same task. The wait continues the release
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
      const spent = release;
      release = null;
      arm(isOpen);
      if (isWaiting) {
        if (phase === 'waiting') {
          follow();
          return;
        }
        if (start(spent)) {
          phase = 'waiting';
        }
      } else if (isOpen) {
        // The flag cleared, or the sheet opened again on its way out.
        if (phase !== 'none') {
          phase = 'none';
          stopWaiting();
          if (wait != null) {
            move(wait.element, 0, {spring: springs.sheetDetent});
            wait = null;
          }
        }
      } else if (phase === 'waiting') {
        // A close while it waits leaves from the peek.
        phase = 'leaving';
        stopWaiting();
      }
    },
    clear() {
      phase = 'none';
      arm(false);
      stopWaiting();
      if (wait != null) {
        animatorFor(wait.element).set({y: 0});
        wait = null;
      }
    },
  };
}
