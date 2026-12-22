// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/edgeFade.ts
 * @input The bar's surface colour, the edge, the layout direction; the scroll region's viewport and content widths, the
 *   fade's width, the platform and React Native's animated route
 * @output The fade a scrolling strip draws at an edge where more items sit out of view (a CSS linear-gradient string
 *   for React Native's `backgroundImage`, from the surface colour at full alpha to the same colour at zero alpha),
 *   whether the strip overflows (then it draws both fades), which offset the native scroll mapping sees right to left,
 *   and each fade's opacity over it (TopNav/internal/useEdgeFades derives it natively: no JavaScript or render while the
 *   strip scrolls)
 * @position Private to TopNav (accessibility fixes: the second example's destinations were cut at "Products" with no
 *   cue that more scroll in from the side). Both stops are the surface token itself, so the fade does not pass through
 *   another colour; a colour React Native cannot resolve to a number (a PlatformColor) draws no fade. Each stop states
 *   its position (0% and 100%, where CSS places two stops without one): Android reads a stop with no position as a null
 *   length and logs a warning for it each time the fade is applied to a view.
 */
import {processColor} from 'react-native';
import type {ColorValue} from 'react-native';
import type {ScrollOffsetPlatform} from '../../internal/horizontalScrollOffset';

/** Content beyond the viewport by less than this many dp counts as fitting (rounding of measured widths). */
const FIT_TOLERANCE = 1;

export interface StripExtent {
  readonly viewport: number;
  readonly content: number;
}

/** How far the strip scrolls when its content runs past the viewport (beyond the rounding tolerance); 0 when it fits. */
export function stripOverflow(extent: StripExtent): number {
  const overflow = extent.content - extent.viewport;
  return extent.viewport <= 0 || overflow <= FIT_TOLERANCE ? 0 : overflow;
}

/** One fade's opacity over the native offset: an interpolation, clamped at both ends. */
export interface EdgeFadeRange {
  readonly inputRange: readonly [number, number];
  readonly outputRange: readonly [number, number];
}

/**
 * Whether right to left the NATIVE scroll mapping sees the offset from the content's left edge (logical = range − x)
 * rather than the logical offset. The native mapping does not always see the offset JavaScript's scroll event gets
 * (internal/horizontalScrollOffset). On iOS, on React Native 0.88's default native-animated route, the scroll view posts
 * its mirrored UIScrollView's own offset, which counts from the leading edge (RCTScrollViewComponentView sends
 * `scrollView.contentOffset` to native animations and converts only the event JavaScript gets), so it is logical
 * already; with the C++ Animated backend ([readsFabricEvents]) that post is skipped and the mapping reads the Fabric
 * event, converted to the left edge. Android maps the View's `scrollX`, from the content's left edge, on either route.
 * Left to right every route maps the logical offset.
 */
export function mapsLeftEdgeOffset(
  isRTL: boolean,
  platform: ScrollOffsetPlatform,
  readsFabricEvents: boolean,
): boolean {
  return isRTL && (platform === 'android' || readsFabricEvents);
}

/**
 * Each fade's opacity over the offset the NATIVE scroll mapping sees, for a strip that scrolls [range] dp: a fade is clear
 * with no items out of view at its edge and full once [distance] dp (its own width) of items are, as the strip scrolls.
 * In start-edge terms (logical: 0 = the first item at the leading edge) the start fade grows over [0, distance] and the
 * end fade thins over [range − distance, range]. When the mapping sees the left-edge offset ([fromLeftEdge],
 * `mapsLeftEdgeOffset`), logical = range − x and both ranges mirror.
 */
export function edgeFadeRanges(
  range: number,
  distance: number,
  fromLeftEdge: boolean,
): {start: EdgeFadeRange; end: EdgeFadeRange} {
  const span = Math.max(1, Math.min(distance, range));
  const grows: EdgeFadeRange = {inputRange: [0, span], outputRange: [0, 1]};
  const thins: EdgeFadeRange = {
    inputRange: [Math.max(0, range - span), Math.max(range, span)],
    outputRange: [1, 0],
  };
  return fromLeftEdge ? {start: thins, end: grows} : {start: grows, end: thins};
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
