// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vertical fit of an anchored panel inside bounds (pure; Popover/internal/anchored uses it for `above`/`below`
 * placements in a layer). The panel takes the preferred side when its natural height fits there, else the other side
 * when it fits there, else the side with more room (the preferred one on a tie) with its height capped to that room, so
 * its content scrolls inside it. It never overlaps the anchor and never leaves the bounds (less `margin`): with the
 * software keyboard up the layer's bounds end at the keyboard's top, so a panel is never hidden behind it. With
 * `keepsPreferred` it stays on the preferred side whatever its height (capped there when it does not fit).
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
  /** Stay on `preferred` even where the natural height does not fit there (capped instead): a surface keeping its side. */
  readonly keepsPreferred?: boolean;
  /** Space between the anchor and the panel. */
  readonly gap: number;
  /** Space kept from the bounds' edges. */
  readonly margin: number;
}

export interface Fit {
  readonly side: VerticalSide;
  readonly top: number;
  /** The height the panel may take; undefined when its natural height fits. */
  readonly maxHeight: number | undefined;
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
  keepsPreferred = false,
  gap,
  margin,
}: FitInput): Fit {
  const room = roomAround(anchor, bounds, gap, margin);
  const other: VerticalSide = preferred === 'below' ? 'above' : 'below';
  const side: VerticalSide =
    keepsPreferred || fitsIn(height, room[preferred])
      ? preferred
      : fitsIn(height, room[other])
        ? other
        : room[other] > room[preferred]
          ? other
          : preferred;
  const available = room[side];
  const fits = fitsIn(height, available);
  const shown = fits ? height : available;
  const top =
    side === 'below' ? anchor.y + anchor.height + gap : anchor.y - gap - shown;
  return {side, top, maxHeight: fits ? undefined : available};
}
