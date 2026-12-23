// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tooltip placement as a pure function: anchor rect + measured surface size + optional bounds → top-left.
 * Coordinates are physical (they come from measureInWindow / onLayout); the logical placement and alignment
 * are resolved against `isRTL` first, so `start` is the left side in LTR and the right side in RTL.
 * With bounds (inside a LayerProvider) the surface flips to the opposite side when it does not fit and is then
 * clamped inside the bounds; without bounds (in place, no provider) neither happens.
 */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type TooltipPlacement = 'above' | 'below' | 'start' | 'end';
export type TooltipAlignment = 'start' | 'center' | 'end';
type Side = 'top' | 'bottom' | 'left' | 'right';

export interface PlaceInput {
  anchor: Rect;
  size: {width: number; height: number};
  bounds?: Rect | undefined;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  isRTL: boolean;
  /** Distance from the anchor. */
  gap: number;
  /** Distance kept from the bounds' edges. */
  margin: number;
}

export interface Placed {
  left: number;
  top: number;
  side: Side;
}

const OPPOSITE: Record<Side, Side> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

function physicalSide(placement: TooltipPlacement, isRTL: boolean): Side {
  if (placement === 'above') {
    return 'top';
  }
  if (placement === 'below') {
    return 'bottom';
  }
  if (placement === 'start') {
    return isRTL ? 'right' : 'left';
  }
  return isRTL ? 'left' : 'right';
}

function mainAxis(
  side: Side,
  {anchor, size, gap}: PlaceInput,
): {left?: number; top?: number} {
  switch (side) {
    case 'top':
      return {top: anchor.y - gap - size.height};
    case 'bottom':
      return {top: anchor.y + anchor.height + gap};
    case 'left':
      return {left: anchor.x - gap - size.width};
    default:
      return {left: anchor.x + anchor.width + gap};
  }
}

function fits(side: Side, input: PlaceInput): boolean {
  const {bounds, size, margin} = input;
  if (!bounds) {
    return true;
  }
  const main = mainAxis(side, input);
  if (main.top !== undefined) {
    return (
      main.top >= bounds.y + margin &&
      main.top + size.height <= bounds.y + bounds.height - margin
    );
  }
  const left = main.left as number;
  return (
    left >= bounds.x + margin &&
    left + size.width <= bounds.x + bounds.width - margin
  );
}

function clamp(value: number, min: number, max: number): number {
  return max < min ? min : Math.min(Math.max(value, min), max);
}

export function placeTooltip(input: PlaceInput): Placed {
  const {anchor, size, bounds, alignment, isRTL, margin} = input;
  let side = physicalSide(input.placement, isRTL);
  if (!fits(side, input) && fits(OPPOSITE[side], input)) {
    side = OPPOSITE[side];
  }
  const main = mainAxis(side, input);
  let left: number;
  let top: number;
  if (side === 'top' || side === 'bottom') {
    top = main.top as number;
    const startEdge = isRTL ? anchor.x + anchor.width - size.width : anchor.x;
    const endEdge = isRTL ? anchor.x : anchor.x + anchor.width - size.width;
    left =
      alignment === 'center'
        ? anchor.x + (anchor.width - size.width) / 2
        : alignment === 'start'
          ? startEdge
          : endEdge;
  } else {
    left = main.left as number;
    top =
      alignment === 'center'
        ? anchor.y + (anchor.height - size.height) / 2
        : alignment === 'start'
          ? anchor.y
          : anchor.y + anchor.height - size.height;
  }
  if (bounds) {
    left = clamp(
      left,
      bounds.x + margin,
      bounds.x + bounds.width - margin - size.width,
    );
    top = clamp(
      top,
      bounds.y + margin,
      bounds.y + bounds.height - margin - size.height,
    );
  }
  return {left, top, side};
}
