// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/edgeFade.ts
 * @input The bar's surface colour, the edge, the layout direction; the scroll region's viewport, content and offset
 * @output The fade a scrolling strip draws at an edge where more items sit out of view (a CSS linear-gradient string
 *   for React Native's `backgroundImage`, from the surface colour at full alpha to the same colour at zero alpha), and
 *   which edges have hidden items
 * @position Private to TopNav (accessibility fixes: the second example's destinations were cut at "Products" with no
 *   cue that more scroll in from the side). Both stops are the surface token itself, so the fade does not pass through
 *   another colour; a colour React Native cannot resolve to a number (a PlatformColor) draws no fade. Each stop states
 *   its position (0% and 100%, where CSS places two stops without one): Android reads a stop with no position as a null
 *   length and logs a warning for it each time the fade is applied to a view.
 */
import {processColor} from 'react-native';
import type {ColorValue} from 'react-native';

/** Content beyond the viewport by less than this many dp counts as fitting (rounding of measured widths). */
const FIT_TOLERANCE = 1;

export interface ScrollMetrics {
  readonly viewport: number;
  readonly content: number;
  /** From the start edge (logical: internal/horizontalScrollOffset), so `start` is the leading edge in both directions. */
  readonly offset: number;
}

/** Which edges have items out of view: `start` once scrolled, `end` while content runs past the viewport. */
export function hiddenEdges(metrics: ScrollMetrics): {
  start: boolean;
  end: boolean;
} {
  const overflow = metrics.content - metrics.viewport;
  if (metrics.viewport <= 0 || overflow <= FIT_TOLERANCE) {
    return {start: false, end: false};
  }
  return {
    start: metrics.offset > FIT_TOLERANCE,
    end: metrics.offset < overflow - FIT_TOLERANCE,
  };
}

/** The fade at `edge` (logical), opaque at the bar's edge and clear toward the items; undefined for an unresolvable colour. */
export function edgeFadeImage(
  surface: ColorValue,
  edge: 'start' | 'end',
  isRTL: boolean,
): string | undefined {
  const processed = processColor(surface);
  if (typeof processed !== 'number') {
    return undefined;
  }
  // processColor gives 0xAARRGGBB, possibly as a negative 32-bit integer: read it as eight hex digits.
  const argb = (processed < 0 ? processed + 2 ** 32 : processed)
    .toString(16)
    .padStart(8, '0');
  const alpha = argb.slice(0, 2);
  const rgb = argb.slice(2);
  const solid = `#${rgb}${alpha}`;
  const clear = `#${rgb}00`;
  // Physical direction of the gradient: toward the edge the fade sits at.
  const towardRight = (edge === 'end') !== isRTL;
  return `linear-gradient(${towardRight ? 'to right' : 'to left'}, ${clear} 0%, ${solid} 100%)`;
}
