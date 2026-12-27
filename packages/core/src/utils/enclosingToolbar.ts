// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file enclosingToolbar.ts
 * @input An element inside a control
 * @output The `role="toolbar"` element whose row holds that control, or null
 * @position Internal utility; read by useListFocus, SegmentedControl and
 *   Pagination's dots. In a toolbar's row the toolbar owns the arrow keys:
 *   they move focus through a nested control without selecting.
 */

/**
 * The toolbar that holds `el` among its own controls. A popover or a dialog
 * ends the search: a control in one sits outside the toolbar's row, even when
 * the toolbar opened it.
 */
export function enclosingToolbar(el: Element): Element | null {
  const boundary = el.parentElement?.closest(
    '[role="toolbar"], [popover], dialog',
  );
  return boundary?.getAttribute('role') === 'toolbar' ? boundary : null;
}
