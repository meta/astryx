// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file reorderScrollWatch.ts
 * @input A reorder drag's scroller, and what the drag does when a scroll it
 *   did not cause needs folding in
 * @output `watchReorderScroll`: a drag's watch of its scroller. It tells the
 *   drag's own scrolls from others, such as a wheel or a key. It folds each
 *   other scroll into the drag in a later frame, after the drag's writes
 *   render, so the drag's one read of the offset forces no layout
 * @position Read by List's reorder session (List/listReorderEngine.tsx), and
 *   by Lab collections through `@astryxdesign/core/internal/reorder-mode`
 */

import {subscribeInput} from '../utils/inputStream';
import {isElement} from '../utils/nodeType';

/** A drag's watch of its scroller. */
export interface ReorderScrollWatch {
  /**
   * Notes a scroll the drag makes itself: its scroll event is skipped. A
   * write that moves nothing sends no event, so the note lasts one frame.
   */
  noteOwnScroll(): void;
  /** Notes that the drag wrote the page, so a fold waits for a later frame. */
  noteWrite(): void;
  /**
   * Whether a scroll the drag did not cause moved the scroller since the
   * last call. The drag then reads the offset once, before its writes.
   */
  takeStale(): boolean;
  /** Stops watching. */
  stop(): void;
}

/**
 * Watches `element`, the scroller of a drag, for a scroll the drag did not
 * cause. A scroll around it counts too, such as a wheel that scrolls the
 * page at a box's end. `fold` runs in a later frame in which the drag has
 * written nothing, unless the drag read the scroll in the meantime.
 */
export function watchReorderScroll(
  element: Element,
  fold: () => void,
): ReorderScrollWatch {
  const doc = element.ownerDocument;
  const view = doc.defaultView;
  let isStale = false;
  let isOwnScroll = false;
  // The drag wrote since the last frame that renders its writes.
  let hasWritten = true;
  let isFoldArmed = false;
  let isStopped = false;
  const foldInFrame = () => {
    isFoldArmed = false;
    if (isStopped || !isStale) {
      return;
    }
    if (hasWritten) {
      // The drag wrote in this frame, so the read waits another frame.
      hasWritten = false;
      isFoldArmed = true;
      requestAnimationFrame(foldInFrame);
      return;
    }
    fold();
  };
  const armFold = () => {
    if (isFoldArmed) {
      return;
    }
    isFoldArmed = true;
    requestAnimationFrame(() => {
      // Everything written so far renders after this frame's callbacks.
      hasWritten = false;
      requestAnimationFrame(foldInFrame);
    });
  };
  const page = doc.scrollingElement ?? doc.documentElement;
  // The page's own scroll is reported on the document.
  const own = element === page ? doc : element;
  const isAround = (target: EventTarget) =>
    own !== doc &&
    (target === doc ||
      (isElement(target) && target !== element && target.contains(element)));
  const unsubscribe =
    view == null
      ? () => {}
      : subscribeInput(view, 'scroll', event => {
          const {target} = event;
          if (
            target == null ||
            isStopped ||
            (target !== own && !isAround(target))
          ) {
            return;
          }
          if (target === own && isOwnScroll) {
            isOwnScroll = false;
            return;
          }
          isStale = true;
          armFold();
        });
  return {
    noteOwnScroll: () => {
      // Its scroll event comes in the next frame, before that frame's
      // callbacks.
      isOwnScroll = true;
      requestAnimationFrame(() => {
        isOwnScroll = false;
      });
    },
    noteWrite: () => {
      hasWritten = true;
    },
    takeStale: () => {
      const wasStale = isStale;
      isStale = false;
      return wasStale;
    },
    stop: () => {
      isStopped = true;
      unsubscribe();
    },
  };
}
