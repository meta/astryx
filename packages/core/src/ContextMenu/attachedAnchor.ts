// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file attachedAnchor.ts
 * @input The headless context menu's anchor box, its element, and a
 *   request's client point
 * @output attachedAnchorOffset: the anchor's `left` and `top` for the request
 * @position Internal to ContextMenu: only createContextMenu imports it, so a
 *   page with no headless menu loads none of it
 */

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
  return anchor != null ? offsetOfClientPoint(anchor, at) : {...at};
}

/** The client point of an element's bottom-left corner. */
function bottomLeftOf(element: HTMLElement): {x: number; y: number} {
  const box = element.getBoundingClientRect();
  return {x: box.left, y: box.bottom};
}

/**
 * The `left` and `top` that put the anchor's corner at a client point. The
 * anchor sits absolutely inside the factory's container, a fixed box at the
 * viewport's corner. So the anchor's origin is the viewport's corner, unless
 * an ancestor makes a containing block for fixed boxes (a transform, a
 * filter, `contain: paint`), as a Drawer's dialog does while it is open. The
 * anchor's drawn rect at its current inline offsets, which its render always
 * sets, gives that origin. Its drawn size against its layout size gives the
 * scale.
 */
function offsetOfClientPoint(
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
