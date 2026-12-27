// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inlineScroller.ts
 * @input A Table's Scroll region, and the caller's element that scrolls its
 *   columns while the region passes inline scrolling through
 * @output setInlineScroller, watchInlineScroller: which element scrolls a
 *   region's columns, for the sticky-columns plugin
 * @position Internal to Table and useTableStickyColumns. It imports nothing,
 *   so the plugin's own page carries none of the Table runtime.
 */

// The element that scrolls a Scroll region's columns, for the sticky-columns
// plugin watching that region: the plugin attaches to the region element
// alone, and the Table resolves its `scrollContainer` ref after commits.
const inlineScrollWatchers = new WeakMap<
  Element,
  {scroller: Element | null; onChange: () => void}
>();
/** Tells the watcher of `region` which element scrolls its columns, or none. */
export function setInlineScroller(
  region: Element,
  scroller: Element | null,
): void {
  const watcher = inlineScrollWatchers.get(region);
  if (watcher && watcher.scroller !== scroller) {
    watcher.scroller = scroller;
    watcher.onChange();
  }
}
/**
 * Watches which element scrolls `region`'s columns. The result's `scroller`
 * is that element, or null for the region itself; `onChange` runs when it
 * changes, until `stop` runs.
 */
export function watchInlineScroller(
  region: Element,
  onChange: () => void,
): {scroller: Element | null; onChange: () => void; stop: () => void} {
  const watcher = {
    scroller: null as Element | null,
    onChange,
    stop: () => {
      inlineScrollWatchers.delete(region);
    },
  };
  inlineScrollWatchers.set(region, watcher);
  return watcher;
}
