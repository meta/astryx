// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Month headers during the iOS live pinch. PinchScaleView scales the grid's whole content about the fingers natively
 * (every row, headers included, f + s · (p − p0) in the view), so without help a header grows with the photos, slides off
 * the leading edge and, near the top, goes under the bar for the whole pinch. Two pieces, both built once from Animated
 * nodes the pinch drives natively (no JavaScript per move):
 *
 * - Every header row in the list carries a transform that undoes the content scale for it: scaled by 1 / s about its own
 *   top-leading corner (it draws at its resting size) and shifted so its leading edge draws at the grid's leading edge
 *   (the row spans the width, so its text keeps its resting place in left-to-right and right-to-left alike). Vertically it
 *   moves with its photos.
 * - One sticky header outside the scaled content (it draws above every row: the list's recycled rows stack in slot order,
 *   so a header row cannot rise above the photos), opaque on the page colour, showing the first header at or below the
 *   bar when the pinch began. It sits exactly over that header row (same size, same place) and follows it, but never
 *   above the bar's bottom, and the next header pushes it up as a sticky header is; above the bar it is clipped.
 *
 * Each pinch has its own `scale` value (1 at rest, driven natively from the pinch's very first frame, so a row's size
 * needs nothing from JavaScript) and its own `active` (0, set to 1 once at the begin with the begin's focal point, offset
 * and bar bottom, which the x shift and the sticky header read). The commit that carries a pinch's end swaps in the next
 * pinch's pair (`nextHeaderPinch`): a fresh scale at 1 and active at 0, so the rows and the sticky header go back to
 * identity in the very mount that puts the content's held scale back at 1. In the frame or two before the begin's values
 * reach the native side, a row already keeps its resting size; only its x shift waits for `active`.
 */
import {Animated} from 'react-native';

/** The values a header's transform reads: four driven every move or set at the begin, `active` gating them. */
export interface HeaderPinch {
  /** The pinch's scale (driven natively every move). */
  readonly scale: Animated.Value;
  /** The fingers' midpoint in the pinch view (driven natively every move). */
  readonly focalX: Animated.Value;
  readonly focalY: Animated.Value;
  /** The fingers' midpoint when the pinch began (set once at the begin). */
  readonly beginX: Animated.Value;
  readonly beginY: Animated.Value;
  /** The list's offset when the pinch began (it holds still during the pinch). */
  readonly beginScroll: Animated.Value;
  /** The bar's bottom in the pinch view (the list's top inset at the begin). */
  readonly barBottom: Animated.Value;
  /** 1 while a pinch is under way, 0 otherwise. */
  readonly active: Animated.Value;
}

export function createHeaderPinch(): HeaderPinch {
  return {
    scale: new Animated.Value(1),
    focalX: new Animated.Value(0),
    focalY: new Animated.Value(0),
    beginX: new Animated.Value(0),
    beginY: new Animated.Value(0),
    beginScroll: new Animated.Value(0),
    barBottom: new Animated.Value(0),
    active: new Animated.Value(0),
  };
}

/** A pinch began: its focal point, the list's offset and the bar's bottom, then the gate (all before its next frame). */
export function beginHeaderPinch(
  pinch: HeaderPinch,
  begin: {focalX: number; focalY: number; scrollY: number; barBottom: number},
): void {
  pinch.beginX.setValue(begin.focalX);
  pinch.beginY.setValue(begin.focalY);
  pinch.beginScroll.setValue(begin.scrollY);
  pinch.barBottom.setValue(begin.barBottom);
  pinch.active.setValue(1);
}

/**
 * The values for the next pinch: the same focal and begin values with a fresh `scale` at 1 (the view drives the new value
 * from the next pinch's first frame) and a fresh `active` at 0. The grid makes it in the
 * React update that carries the pinch's end (the same commit that puts the content's held scale back at 1 and draws the
 * new layout), so the header rows' and the sticky header's props go back to identity in that very mount. Setting the old
 * `active` to 0 from the end event instead lands before that commit (a native value moves at once; the commit can take
 * frames), leaving the rows at content scale and no sticky header between the lift and the commit.
 */
export function nextHeaderPinch(pinch: HeaderPinch): HeaderPinch {
  return {
    ...pinch,
    scale: new Animated.Value(1),
    active: new Animated.Value(0),
  };
}

/** max(0, z) of a difference, on the native side. */
function positive(z: ReturnType<typeof Animated.subtract>) {
  return z.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolateLeft: 'clamp',
    extrapolateRight: 'extend',
  });
}

/** The pinch's scale: this pinch's own value (1 until its first frame, and after the commit that carries its end). */
function effectiveScale(pinch: HeaderPinch) {
  return pinch.scale;
}

/**
 * A header row's transform inside the scaled content (with `transformOrigin` at its top-leading corner,
 * `HEADER_PIN_ORIGIN`): resting size, leading edge at the grid's leading edge.
 */
export function headerPinTransform(pinch: HeaderPinch) {
  const {subtract, multiply, divide} = Animated;
  const scale = effectiveScale(pinch);
  // The leading edge (x 0) draws at focalX + scale · (0 − beginX); shifted by beginX − focalX / scale it draws at 0.
  const translateX = multiply(
    pinch.active,
    subtract(pinch.beginX, divide(pinch.focalX, scale)),
  );
  return [{translateX}, {scale: divide(1, scale)}];
}

/**
 * The sticky header's top below the bar's bottom (≤ 0 once the next header pushes it up). `contentY` is its header row's
 * top in the list's content (the content padding above the rows plus the row's offset), `nextGap` the distance from that
 * top to the next header's top (a large number for the last one), `height` the header's height.
 */
export function stickyHeaderTop(
  pinch: HeaderPinch,
  contentY: number,
  nextGap: number,
  height: number,
) {
  const {add, subtract, multiply} = Animated;
  const scale = effectiveScale(pinch);
  // The row's top in the pinch view when the pinch began, and where the scaled content draws it now.
  const restY = subtract(contentY, pinch.beginScroll);
  const drawnY = add(
    pinch.focalY,
    multiply(scale, subtract(restY, pinch.beginY)),
  );
  // Never above the bar; never below the next header's drawn top less this header's (unscaled) height.
  const stuck = add(
    pinch.barBottom,
    positive(subtract(drawnY, pinch.barBottom)),
  );
  const limit = subtract(add(drawnY, multiply(scale, nextGap)), height);
  const top = subtract(stuck, positive(subtract(stuck, limit)));
  return subtract(top, pinch.barBottom);
}

/**
 * The first header whose top is at or below the bar's bottom (`top`, in the content's coordinates: the list's offset
 * plus the bar's bottom, less the content padding above the rows), else null: the one the sticky header shows.
 */
export function firstHeaderBelow<
  R extends {kind: string; key: string; offset: number},
>(rows: readonly R[], top: number, from = 0): R | null {
  for (let at = Math.max(0, from); at < rows.length; at++) {
    const row = rows[at]!;
    if (row.kind === 'header' && row.offset >= top - 0.5) {
      return row;
    }
  }
  return null;
}

/** The header row's transform origin: its top-leading corner (top-left: the row spans the width). */
export const HEADER_PIN_ORIGIN = '0% 0%';

/** The distance between consecutive headers, by row key (the last one gets a distance past any pinch's reach). */
export function nextHeaderGaps(
  rows: readonly {kind: string; key: string; offset: number}[],
  total: number,
): Map<string, number> {
  const gaps = new Map<string, number>();
  let previous: {key: string; offset: number} | null = null;
  for (const row of rows) {
    if (row.kind !== 'header') {
      continue;
    }
    if (previous) {
      gaps.set(previous.key, row.offset - previous.offset);
    }
    previous = row;
  }
  if (previous) {
    gaps.set(previous.key, Math.max(total - previous.offset, 0) + 1e6);
  }
  return gaps;
}
