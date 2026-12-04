// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file revealInScroller.ts
 * @input A horizontal scroller and one of its items
 * @output Scrolls the scroller the least distance that shows the item
 * @position Shared by TabList's strip and SegmentedControl's track
 */

import {isRtlElement} from '../hooks/isRtlElement';

/**
 * Scrolls `scroller` the least distance that shows all of `item`, inside its
 * inline scroll padding. An item wider than that space shows from its reading
 * start, as `scrollIntoView({inline: 'nearest'})` does. The scroll is
 * instant: the scroller arrives already showing the item.
 */
export function revealInScroller(
  scroller: HTMLElement | null,
  item: HTMLElement | null,
): void {
  if (scroller == null || item == null) {
    return;
  }
  const view = scroller.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  const inset = parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
  const pastEnd = box.right - (view.right - inset);
  const pastStart = box.left - (view.left + inset);
  const isTooWide = box.width > view.width - 2 * inset;
  const delta = isTooWide
    ? isRtlElement(scroller)
      ? pastEnd
      : pastStart
    : pastEnd > 0
      ? pastEnd
      : pastStart < 0
        ? pastStart
        : 0;
  if (delta !== 0) {
    scroller.scrollBy({left: delta, behavior: 'instant'});
  }
}
