// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file attachedAnchor.ts
 * @input The headless context menu's anchor box, its element, and a
 *   request's client point
 * @output attachedAnchorOffset: the anchor's `left` and `top` for the
 *   request; placeAttachedAnchor: writes them on the anchor and returns them
 * @position Internal to ContextMenu: only createContextMenu imports it, so a
 *   page with no headless menu loads none of it
 */

/**
 * Moves the headless context menu's anchor to the request's point, after
 * one read of the boxes, and returns its `left` and `top`.
 */
export function placeAttachedAnchor(
  anchor: HTMLElement | null,
  element: HTMLElement,
  point: {readonly x: number; readonly y: number} | null,
): {x: number; y: number} {
  const offset = attachedAnchorOffset(anchor, element, point);
  if (anchor != null) {
    anchor.style.left = `${offset.x}px`;
    anchor.style.top = `${offset.y}px`;
  }
  return offset;
}

/**
 * The `left` and `top` that put the headless context menu's anchor at
 * `point`, or, for a key's request and for open() without a point, at the
 * element's bottom-left corner, as the trigger's keyboard path does. It only
 * reads, so the menu's one measurement pass comes before its one write.
 */
export function attachedAnchorOffset(
  anchor: HTMLElement | null,
  element: HTMLElement,
  point: {readonly x: number; readonly y: number} | null,
): {x: number; y: number} {
  const at = point ?? bottomLeftOf(element);
  return anchor != null ? fixedOffsetOfClientPoint(anchor, at) : {...at};
}

/** The client point of an element's bottom-left corner. */
function bottomLeftOf(element: HTMLElement): {x: number; y: number} {
  const box = element.getBoundingClientRect();
  return {x: box.left, y: box.bottom};
}

/**
 * The `left` and `top` that put a fixed box's corner at a client point. A
 * fixed box's containing block is the viewport unless an ancestor sets one
 * up (a transform, a filter, `contain: paint`), as a Drawer's dialog does
 * while it is open. The box's drawn rect at its current inline offsets, which
 * its render always sets, gives the block's origin, and its drawn size
 * against its layout size gives the block's scale.
 */
function fixedOffsetOfClientPoint(
  box: HTMLElement,
  point: {readonly x: number; readonly y: number},
): {x: number; y: number} {
  const drawn = box.getBoundingClientRect();
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const scaleX = width > 0 ? drawn.width / width || 1 : 1;
  const scaleY = height > 0 ? drawn.height / height || 1 : 1;
  const left = Number.parseFloat(box.style.left) || 0;
  const top = Number.parseFloat(box.style.top) || 0;
  return {
    x: left + (point.x - drawn.left) / scaleX,
    y: top + (point.y - drawn.top) / scaleY,
  };
}
