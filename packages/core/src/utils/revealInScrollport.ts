// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file revealInScrollport.ts
 * @input A horizontal scroller and an element inside it
 * @output revealInScrollport, which scrolls only that scroller so the element
 *   shows inside the scroller's inline scroll padding
 * @position Shared by TabList's tab reveal, DateRangeInput's preset chips and
 *   SegmentedControl's scrolling track
 */

import {isRtlElement} from '../hooks/isRtlElement';

/**
 * Scrolls `scroller` alone, at once, so `element` shows inside its inline
 * scroll padding. An element wider than that space shows its reading start,
 * the way `scrollIntoView({inline: 'nearest'})` does. No ancestor scrolls.
 */
export function revealInScrollport(
  scroller: HTMLElement,
  element: Element,
): void {
  const scrollerBox = scroller.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const inset = parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
  const pastEnd = box.right - (scrollerBox.right - inset);
  const pastStart = box.left - (scrollerBox.left + inset);
  const isTooWide = box.width > scrollerBox.width - 2 * inset;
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
    // Not an animation: the scroller has to arrive already showing the
    // element, so this overrides a CSS smooth scroll behavior.
    scroller.scrollBy({left: delta, behavior: 'instant'});
  }
}
