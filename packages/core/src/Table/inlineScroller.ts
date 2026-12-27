// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inlineScroller.ts
 * @input A Table's Scroll region, and the caller's element that scrolls its
 *   columns while the region passes inline scrolling through
 * @output setInlineScroller, getInlineScroller, watchInlineScroller: which
 *   element scrolls a region's columns, for the sticky-columns plugin
 * @position Internal to Table and useTableStickyColumns
 */

const scrollers = new WeakMap<Element, Element>();
const watchers = new WeakMap<Element, () => void>();

/** Records the element that scrolls `region`'s columns, or none. */
export function setInlineScroller(
  region: Element,
  scroller: Element | null,
): void {
  if (scroller == null) {
    scrollers.delete(region);
  } else {
    scrollers.set(region, scroller);
  }
  watchers.get(region)?.();
}

/** The element that scrolls `region`'s columns: the recorded one, else itself. */
export function getInlineScroller(region: Element): Element {
  return scrollers.get(region) ?? region;
}

/** Calls `onChange` when that element changes, until the result runs. */
export function watchInlineScroller(
  region: Element,
  onChange: () => void,
): () => void {
  watchers.set(region, onChange);
  return () => {
    watchers.delete(region);
  };
}
