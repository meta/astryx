// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/horizontalScrollOffset.ts
 * @input A horizontal ScrollView's offset as React Native hands it to JavaScript (scroll events, `scrollTo`), its
 *   content and viewport widths, and the layout direction
 * @output The same offset measured from the start edge (logical: 0 = the first item at the leading edge, the range =
 *   the last), and back
 * @position Shared by the library components that keep a horizontal scroll offset in start-edge terms (Pager,
 *   Carousel, ChipGroup, CodeBlock, TopNav; platform/dragOwner's scroll owner does the same sum inline). TabList keeps
 *   frames, offset and scrollTo all physical, which needs no conversion. Pure, so both directions and both platforms
 *   are tested without a device.
 *
 * What React Native hands JavaScript right to left (React Native 0.88, the New Architecture):
 * - iOS: RCTScrollViewComponentView mirrors its UIScrollView and content view (`updateLayoutMetrics`:
 *   `CGAffineTransformMakeScale(-1, 1)` under `LayoutDirection::RightToLeft`), so the UIScrollView's own offset
 *   counts from the leading edge; its scroll events convert it to the content's left edge (`_scrollViewMetrics`:
 *   `contentOffset.x = contentSize.width − containerSize.width − contentOffset.x`) and `scrollTo` converts back
 *   (`scrollToOffset:animated:`: `offset.x = contentSize.width − frame.size.width − offset.x`).
 * - Android: no mirroring. ReactHorizontalScrollView is an Android HorizontalScrollView laid out right to left; its
 *   scroll events send the View's own `scrollX` (ReactScrollViewHelper `emitScrollEvent`: `scrollView.scrollX`),
 *   which Android counts from the content's left edge. It starts at the right end: React Native's `onLayout` skips
 *   `super.onLayout`, and the content view's first layout runs `adjustPositionForContentChangeRTL` with oldRight 0,
 *   which scrolls to the content's width (clamped to the range); `scrollTo` sets `scrollX` as given
 *   (ReactHorizontalScrollViewManager `scrollTo` → `scrollView.scrollTo(destX, destY)`). React Native's own snapping
 *   converts the same way (ReactHorizontalScrollView: "offsets are from the right edge in RTL layouts",
 *   `targetOffset = maximumOffset − targetOffset`), and a content-size change keeps the distance to the right edge
 *   (`adjustPositionForContentChangeRTL`), so the logical offset survives it, as on iOS.
 * The two get there differently but agree while the content overflows: JavaScript sees the offset from the content's
 * LEFT edge on both, so right to left the first item sits at the range and the conversion is `range − x` on either
 * platform (React Native's VirtualizedList does the same with no platform check: `_offsetFromScrollEvent`,
 * `_scrollToParamsFromOffset`). They differ when the content fits (or under iOS's overscroll past the start): iOS's
 * sum is unclamped, so at rest it reports `content − viewport` (negative) and its mirrored offset is that sum back;
 * Android's scrollX stays 0. `logicalScrollOffset` follows each, so a fitting row reads 0 on both. `scrollTo` clamps
 * to the left-edge range on iOS before converting, so `reportedScrollOffset` uses the clamped range on both (a
 * caller does not scroll content that fits). Left to right every conversion is the identity.
 *
 * `isRTL` must be the scroll view's layout direction; the library's `useAstryx().isRTL` is, as long as the app keeps
 * I18nManager in step with an InternationalizationProvider's direction (i18n/InternationalizationProvider).
 */

import {isIOS} from '../platform/constants';

/** The platform whose convention applies: iOS's unclamped mirror sum, or Android's clamped scrollX (any other platform). */
export type ScrollOffsetPlatform = 'ios' | 'android';

/** The running platform's convention (read at call time, as platform/constants). */
function runningPlatform(): ScrollOffsetPlatform {
  return isIOS() ? 'ios' : 'android';
}

export interface HorizontalExtent {
  /** The scroll content's width (onContentSizeChange, or a scroll event's `contentSize.width`). */
  readonly content: number;
  /** The scroll view's own width (onLayout, or a scroll event's `layoutMeasurement.width`). */
  readonly viewport: number;
}

/** How far the view can scroll: 0 when the content fits. */
export function horizontalScrollRange({
  content,
  viewport,
}: HorizontalExtent): number {
  return Math.max(0, content - viewport);
}

/**
 * The logical (start-edge) offset for the offset React Native reports. Right to left, iOS's sum is unclamped
 * (`content − viewport − mirrored`), so its logical offset is the mirrored UIScrollView offset itself, overscroll and
 * content that fits included; elsewhere the range is clamped at 0 (Android's scrollX is 0 when the content fits).
 */
export function logicalScrollOffset(
  reported: number,
  extent: HorizontalExtent,
  isRTL: boolean,
  platform: ScrollOffsetPlatform = runningPlatform(),
): number {
  if (!isRTL) {
    return reported;
  }
  const range =
    platform === 'ios'
      ? extent.content - extent.viewport
      : horizontalScrollRange(extent);
  return range - reported;
}

/** The offset `scrollTo({x})` takes for a logical one (both platforms clamp to the left-edge range first). */
export function reportedScrollOffset(
  logical: number,
  extent: HorizontalExtent,
  isRTL: boolean,
): number {
  return isRTL ? horizontalScrollRange(extent) - logical : logical;
}

/** The fields of a scroll event's `nativeEvent` the conversion reads (React Native sends all three on both platforms). */
export interface HorizontalScrollEventMetrics {
  readonly contentOffset: {readonly x: number};
  readonly contentSize?: {readonly width: number};
  readonly layoutMeasurement?: {readonly width: number};
}

/**
 * A scroll event's logical offset, from the sizes the event itself carries (the content may have changed since the
 * last onContentSizeChange); `fallback` stands in for an event without them. Left to right only `contentOffset.x` is
 * read.
 */
export function logicalOffsetFromScrollEvent(
  nativeEvent: HorizontalScrollEventMetrics,
  isRTL: boolean,
  fallback?: HorizontalExtent,
  platform: ScrollOffsetPlatform = runningPlatform(),
): number {
  const reported = nativeEvent.contentOffset.x;
  if (!isRTL) {
    return reported;
  }
  const {contentSize, layoutMeasurement} = nativeEvent;
  const extent =
    contentSize !== undefined && layoutMeasurement !== undefined
      ? {content: contentSize.width, viewport: layoutMeasurement.width}
      : (fallback ?? {content: 0, viewport: 0});
  return logicalScrollOffset(reported, extent, true, platform);
}
