// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Pager — full-width pages swiped sideways one at a time, with a page number a PageDots can share.
 * @input children (one page each), page, defaultPage, onPageChange, label; id/isHidden
 * @output a horizontal paging scroller whose pages are as wide as the frame; settles on whole pages; a screen-reader
 *   page control (adjustable, "Page 2 of 5") before the pages; only the current page is in the accessibility tree
 * @position album media, onboarding, story steps, regenerated answer versions, place photos
 * RN/system control: React Native horizontal `ScrollView` with `pagingEnabled` (UIScrollView paging /
 *   HorizontalScrollView snapping); no pager-view dependency.
 * Gesture ownership: the scroller is a horizontal owner through the library's OwnedScrollView,
 *   and the frame is a touch frame that owns only the directions it can still scroll, so
 *   at the first page a swipe toward the leading edge is released to a navigator's back swipe.
 * Right to left: the offset is kept from the start edge (React Native reports it from the
 *   content's left edge on iOS and Android, so the first page is at the largest offset), converted on every scroll
 *   event and back for scrollTo, so page numbers, settling and gesture ownership follow the reading direction.
 * Composition: one measured page box per child; the page control is a 1 × 1 clipped adjustable view (VisuallyHidden's clip).
 * Fill (gap gap-art-pager-fill): the frame grows into the height its parent gives and every page takes that height
 *   (flexbox stretch, no percentage of the scroller), so a page holding a scroll view (a document viewer) has a height
 *   to scroll in; in a parent that sizes to its content the frame is as tall as the tallest page, and siblings below it
 *   (PageDots) keep their place. Pages are numbered from 1, as PageDots and core Pagination number them.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  AccessibilityActionEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  logicalOffsetFromScrollEvent,
  reportedScrollOffset,
  type HorizontalScrollEventMetrics,
} from '../internal/horizontalScrollOffset';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {resolveBackGesture, useDragOwner} from '../platform/dragOwner';
import {scrollOwns} from '../platform/gestureOwnerView';
import {useAstryx} from '../theme/useAstryx';
import {useVisuallyHiddenStyles} from '../VisuallyHidden/VisuallyHidden.styles';
import type {PagerCoreProps} from './Pager.contract';
import {usePagerStyles} from './Pager.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

/** @deprecated Pager is not part of the SDK. Removed in 0.2.0. */
export type PagerProps = PagerCoreProps & RNBaseProps;

/** Within this of a page edge counts as on it (sub-pixel rounding). */
const EDGE_EPSILON = 0.5;

/**
 * @deprecated Not part of the SDK: Carousel is the web Carousel, a row of items. An app that swipes full-width pages
 * keeps a copy of this component. Removed in 0.2.0.
 */
export function Pager({
  children,
  page,
  defaultPage = 1,
  onPageChange,
  label,
  backGesture,
  isBackSwipeAllowed,
  ...base
}: PagerProps): React.JSX.Element {
  useInspectable('Pager', base);
  const s = usePagerStyles();
  // VisuallyHidden's 1 × 1 clip, without its text colour (this is a View).
  const clip = useVisuallyHiddenStyles().root.clip;
  const pageControlClip = {
    position: clip.position,
    width: clip.width,
    height: clip.height,
    overflow: clip.overflow,
  };
  const a = useAstryx();
  const strings = useStrings();
  const pages = React.Children.toArray(children);
  const count = Math.max(1, pages.length);
  const clamp = (value: number) =>
    Math.min(Math.max(1, Math.round(value)), count);
  const [own, setOwn] = React.useState(() => clamp(defaultPage));
  const current = clamp(page ?? own);
  const [width, setWidth] = React.useState(0);
  // The offset from the start edge (logical); 0 is page 1 in both directions.
  const [offset, setOffset] = React.useState(0);
  // Bumped whenever the scroller settles, so a controlled owner that keeps its page sends the scroller back to it.
  const [settles, setSettles] = React.useState(0);
  const scroller = React.useRef<ScrollViewInstance>(null);
  const offsetRef = React.useRef(0);
  const hasPositioned = React.useRef(false);
  // Every page is one frame wide, so the content is `count` frames: scrollTo's conversion, and an event's without sizes.
  const extent = React.useMemo(
    () => ({content: count * width, viewport: width}),
    [count, width],
  );
  // A scroll event's offset from the start edge, converted with the event's own sizes (internal/horizontalScrollOffset).
  const logical = (nativeEvent: HorizontalScrollEventMetrics) =>
    logicalOffsetFromScrollEvent(nativeEvent, a.isRTL, extent);

  const commit = (next: number) => {
    const target = clamp(next);
    if (page === undefined) setOwn(target);
    if (target !== current) onPageChange?.(target);
  };

  /** `x`: the settled logical offset. */
  const settle = (x: number) => {
    offsetRef.current = x;
    setOffset(x);
    if (width > 0) commit(x / width + 1);
    setSettles(value => value + 1);
  };

  React.useEffect(() => {
    if (width <= 0) return;
    const x = (current - 1) * width;
    if (Math.abs(offsetRef.current - x) < EDGE_EPSILON) {
      hasPositioned.current = true;
      return;
    }
    scroller.current?.scrollTo({
      x: reportedScrollOffset(x, extent, a.isRTL),
      animated: hasPositioned.current && !a.isReduceMotion,
    });
    hasPositioned.current = true;
    offsetRef.current = x;
    setOffset(x);
  }, [current, width, extent, settles, a.isReduceMotion, a.isRTL]);

  const last = (count - 1) * width;
  // One declaration (platform/dragOwner); the scroll view inside does the JavaScript protocol (OwnedScrollView).
  const drag = useDragOwner({
    owns: scrollOwns({
      canScrollPrev: offset > EDGE_EPSILON,
      canScrollNext: width > 0 && offset < last - EDGE_EPSILON,
      isRTL: a.isRTL,
    }),
    releasesScroll: true,
    backGesture:
      resolveBackGesture('Pager', backGesture, isBackSwipeAllowed) ??
      'atLeadingEdge',
    isRTL: a.isRTL,
  });
  const OwnerView = drag.Frame;
  const n = (value: number) => formatNumber(strings, value);
  const baseProps = baseTargetProps(base);
  return (
    <OwnerView
      {...drag.frameProps}
      accessible={false}
      {...baseProps}
      style={[s.root, baseProps.style]}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label ?? strings.pager}
        accessibilityValue={{
          min: 1,
          max: count,
          now: current,
          text: formatMessage(strings.pageOf, {
            page: n(current),
            count: n(count),
          }),
        }}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          if (event.nativeEvent.actionName === 'increment' && current < count)
            commit(current + 1);
          if (event.nativeEvent.actionName === 'decrement' && current > 1)
            commit(current - 1);
        }}
        style={pageControlClip}
      />
      <OwnedScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        style={s.scroller}
        contentContainerStyle={s.row}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const x = logical(event.nativeEvent);
          offsetRef.current = x;
          setOffset(x);
        }}
        onMomentumScrollEnd={(event: NativeSyntheticEvent<NativeScrollEvent>) =>
          settle(logical(event.nativeEvent))
        }
        onScrollEndDrag={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          // A drag released at rest on a page boundary has no momentum phase to settle it.
          const x = logical(event.nativeEvent);
          if (
            width > 0 &&
            Math.abs(x / width - Math.round(x / width)) * width < EDGE_EPSILON
          )
            settle(x);
        }}>
        {pages.map((child, index) => {
          const isCurrent = index + 1 === current;
          return (
            <View
              key={
                React.isValidElement(child) && child.key !== null
                  ? child.key
                  : index
              }
              {...(baseProps.testID
                ? {testID: `${baseProps.testID}-page-${index + 1}`}
                : null)}
              style={[s.page, {width}]}
              {...(isCurrent
                ? null
                : {
                    accessibilityElementsHidden: true,
                    importantForAccessibility: 'no-hide-descendants' as const,
                  })}>
              {child}
            </View>
          );
        })}
      </OwnedScrollView>
    </OwnerView>
  );
}
