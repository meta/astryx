// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file drawerFrameFocus.ts
 * @input A drawer's dialog, its document, and the pages that hold that
 *   document's frame.
 * @output Whether hiding a drawer strands focus, read through the shadow
 *   root that holds the drawer and on each page above it that its page can
 *   read. Drawer gives this check to the shared focus return as
 *   `isStranded`.
 * @position Drawer-internal; consumed only by useDrawerDialogPresence. The
 *   frame reads it builds on are the shared leaf utils/frameFocus.
 */

import {
  ancestorsAbove,
  framesHolding,
  isFocusInChainOrLost,
  isFocusInsideOrLost,
  type AncestorAbove,
} from '../utils/frameFocus';

/**
 * True when hiding `surface` now strands focus: focus is inside `surface` or
 * on nothing (see isFocusLost), read in the root that holds it. Each page
 * that holds the surface's frame (see framesHolding) must also have its focus
 * in that frame or on nothing. It is read the same way, so a frame in a
 * shadow root counts. The chain stops below a page of another origin. Above it, each
 * page of the surface's origin (see ancestorsAbove) must have its focus on
 * nothing or in its frame toward the surface. A removed frame's document has
 * no window, so a check after a removal passes the `frames` and `ancestors`
 * read before it.
 */
export function isFocusStrandedByHiding(
  surface: Element,
  frames: ReadonlyArray<Element> = framesHolding(surface.ownerDocument),
  ancestors: ReadonlyArray<AncestorAbove> = ancestorsAbove(
    surface.ownerDocument,
    frames,
  ),
): boolean {
  return (
    isFocusInsideOrLost(surface) &&
    frames.every(isFocusInsideOrLost) &&
    ancestors.every(isFocusInChainOrLost)
  );
}

/**
 * The removal check for `drawer`, as `isStranded` for
 * prepareFocusReturnOnRemoval. Call it while the drawer is mounted: it reads
 * the pages that hold the drawer's frame now, because a removed frame's
 * document has no window.
 */
export function strandsFocusOnRemoval(drawer: Element): () => boolean {
  const frames = framesHolding(drawer.ownerDocument);
  const ancestors = ancestorsAbove(drawer.ownerDocument, frames);
  return () => isFocusStrandedByHiding(drawer, frames, ancestors);
}
