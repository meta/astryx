// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vertical fit of an anchored panel inside bounds (pure; Popover/internal/anchored uses it for `above`/`below`
 * placements in a layer). The panel takes the preferred side when its natural height fits there, else the other side
 * when it fits there, else the side with more room (the preferred one on a tie). There a panel that `slides` and fits
 * the bounds' height moves toward the anchor by its shortfall, over part of the anchor, so it shows whole; otherwise its
 * height is capped to the room on that side, so its content scrolls inside it. It never leaves the bounds (less
 * `margin`): with the software keyboard up the layer's bounds end at the keyboard's top, so a panel is never hidden
 * behind it. Only a sliding panel overlaps the anchor.
 */
import type {Rect} from '../../Tooltip/internal/place';

export type VerticalSide = 'below' | 'above';

export interface FitInput {
  /** The trigger, in the same coordinates as `bounds`. */
  readonly anchor: Rect;
  /** The panel's natural (unconstrained) height. */
  readonly height: number;
  readonly bounds: Rect;
  readonly preferred: VerticalSide;
  /** Space between the anchor and the panel. */
  readonly gap: number;
  /** Space kept from the bounds' edges. */
  readonly margin: number;
  /** Fits neither side whole but fits the bounds: slide over part of the anchor instead of capping. */
  readonly slides?: boolean;
}

export interface Fit {
  readonly side: VerticalSide;
  readonly top: number;
  /** The height the panel may take; undefined when its natural height fits. */
  readonly maxHeight: number | undefined;
  /** Moved over part of the anchor (`slides`): placed by its top, at the bounds' edge on its side. */
  readonly slid?: boolean;
}

/** The room on each side of the anchor inside the bounds. */
export function roomAround(
  anchor: Rect,
  bounds: Rect,
  gap: number,
  margin: number,
): Record<VerticalSide, number> {
  const below =
    bounds.y + bounds.height - margin - (anchor.y + anchor.height + gap);
  const above = anchor.y - gap - (bounds.y + margin);
  return {below: Math.max(0, below), above: Math.max(0, above)};
}

/**
 * How far a measured height may exceed the room and still count as fitting, in dp: a layout's fractional heights and
 * rounding (a rounded panel height against a floored room, a hairline edge) must not turn "fits" into "fits neither side".
 */
export const FIT_TOLERANCE = 1;

/** Whether `height` fits in `room` (both on the same pixel grid, within FIT_TOLERANCE). */
export function fitsIn(height: number, room: number): boolean {
  return Math.round(height) <= Math.round(room) + FIT_TOLERANCE;
}

export function fitPanel({
  anchor,
  height,
  bounds,
  preferred,
  gap,
  margin,
  slides = false,
}: FitInput): Fit {
  const room = roomAround(anchor, bounds, gap, margin);
  const other: VerticalSide = preferred === 'below' ? 'above' : 'below';
  const side: VerticalSide = fitsIn(height, room[preferred])
    ? preferred
    : fitsIn(height, room[other])
      ? other
      : room[other] > room[preferred]
        ? other
        : preferred;
  const available = room[side];
  const fits = fitsIn(height, available);
  if (!fits && slides && fitsIn(height, bounds.height - 2 * margin)) {
    const top =
      side === 'below'
        ? bounds.y + bounds.height - margin - height
        : bounds.y + margin;
    return {side, top, maxHeight: undefined, slid: true};
  }
  const shown = fits ? height : available;
  const top =
    side === 'below' ? anchor.y + anchor.height + gap : anchor.y - gap - shown;
  return {side, top, maxHeight: fits ? undefined : available};
}
