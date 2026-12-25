// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Horizontal fit of a pull-down panel (pure; Popover/internal/anchored uses it when the caller asks the surface to hang
 * from its anchor: DropdownMenu's and MoreMenu's popover). A pull-down hangs from the trigger's edge: its start edge on
 * the trigger's start for `start`, its end edge on the trigger's end for `end`, centred for `center`. Its width is then
 * at most the room on that side (to the bounds' edge, less `margin`), so at large text sizes the rows wrap inside a
 * panel that still hangs from the trigger instead of a panel as wide as the screen clamped away from it. Where the
 * requested side has less room than `minWidth` and the other side has more, the panel hangs to the other side (a
 * trigger at the trailing edge with `start` alignment opens toward the leading side), as UIKit's pull-down menus do.
 */
import type {Rect, TooltipAlignment} from '../../Tooltip/internal/place';

export interface HangInput {
  /** The trigger, in the same coordinates as `bounds`. */
  readonly anchor: Rect;
  readonly bounds: Rect;
  readonly margin: number;
  readonly alignment: TooltipAlignment;
  readonly isRTL: boolean;
  /** The least width worth hanging to a side (the menu's own minimum). */
  readonly minWidth: number;
}

export interface Hang {
  readonly alignment: TooltipAlignment;
  /** The panel's widest: the room on its side, never more than the bounds less the margins. */
  readonly maxWidth: number;
}

/** The room a panel has when it hangs from `anchor` with `alignment` (logical start/end resolved against `isRTL`). */
export function hangRoom(input: Omit<HangInput, 'minWidth'>): number {
  const {anchor, bounds, margin, alignment, isRTL} = input;
  const leftEdge = bounds.x + margin;
  const rightEdge = bounds.x + bounds.width - margin;
  const towardRight = rightEdge - anchor.x; // a panel whose left edge is the trigger's left
  const towardLeft = anchor.x + anchor.width - leftEdge; // a panel whose right edge is the trigger's right
  if (alignment === 'center') {
    const centre = anchor.x + anchor.width / 2;
    return Math.max(0, 2 * Math.min(centre - leftEdge, rightEdge - centre));
  }
  const fromLeft = (alignment === 'start') !== isRTL;
  return Math.max(0, fromLeft ? towardRight : towardLeft);
}

export function hangFromAnchor(input: HangInput): Hang {
  const widest = Math.max(0, input.bounds.width - 2 * input.margin);
  const room = hangRoom(input);
  let alignment = input.alignment;
  let best = room;
  if (room < input.minWidth) {
    // Too little room on the requested side: hang to the side with the most room (centred last).
    for (const other of ['start', 'end', 'center'] as const) {
      if (other === input.alignment) {
        continue;
      }
      const otherRoom = hangRoom({...input, alignment: other});
      if (otherRoom > best) {
        best = otherRoom;
        alignment = other;
      }
    }
  }
  return {alignment, maxWidth: Math.min(widest, best)};
}
