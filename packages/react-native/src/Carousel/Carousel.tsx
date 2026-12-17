// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Carousel — a horizontally scrolling row of items with previous/next controls (core Carousel).
 * @input children, gap, hasButtons, hasEdgeFade, hasLoop, hasSnap, padding; library additions itemWidth, hasPageDots;
 *   id/isHidden
 * @output a horizontal ScrollView (snapping to item starts with hasSnap or itemWidth="page"), items at their own width
 *   or a share of the viewport (itemWidth: the next item peeks at the trailing edge), IconButtons that page backward
 *   and forward while the row can scroll that way (both, always, with hasLoop), optional page dots under the row (one
 *   adjustable "Page 2 of 5" element); page actions on the scroll view
 * @position card rows, galleries, product lists
 * RN/system control: React Native horizontal `ScrollView` (UIScrollView / HorizontalScrollView): native momentum,
 *   paging by `snapToOffsets`. No system carousel is in React Native core (FlatList adds virtualization only).
 * Momentum: free scrolling keeps the platform's normal deceleration; snapping uses the fast rate, and a peeking or
 *   row (itemWidth peek) stops at the next item, one per swipe; itemWidth page is the platform's own paging
 *   (pagingEnabled), its items a view wide with two paddings between them.
 * Right to left: frames and the emitted offset are physical while snap offsets run from the start edge (logicalBox); paging, snapping and the dots work in start-edge terms, so the next page is toward the left.
 * A drag that starts on a previous/next pill moves the row too (the pills cover the edge a swipe begins at).
 * Composition: each child is wrapped in a measured item box (start and width feed paging and snap offsets); a card
 *   child fills its box's height, the row's tallest, so a row's cards are even. The
 *   region name is a leading VisuallyHidden word (B05 RegionName); items stay separate elements. The controls also
 *   show while a screen reader runs, because swiping a row is a gesture-only reveal.
 */
import React from 'react';
import {PanResponder, View} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {
  AccessibilityActionEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {IconButton} from '../IconButton/IconButton';
import {PageDotsPart} from './internal/pageDots';
import {baseTargetProps} from '../internal/base';
import {logicalOffsetFromScrollEvent} from '../internal/horizontalScrollOffset';
import {RowItemFillContext} from '../internal/rowItemFill';
import {RegionName} from '../Layout/internal/content';
import {useStrings} from '../i18n/strings';
import {resolveBackGesture, useDragOwner} from '../platform/dragOwner';
import {scrollOwns} from '../platform/gestureOwnerView';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {spaceValue, useStackStyles} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import type {CarouselCoreProps} from './Carousel.contract';
import {useCarouselStyles} from './Carousel.styles';
import {
  canScrollNext,
  canScrollPrev,
  currentPage,
  itemWidthFor,
  logicalBox,
  nextOffset,
  overflows,
  pagedOffsets,
  pageOffsets,
  physicalOffset,
  prevOffset,
  type ItemBox,
  type ScrollState,
} from './internal/paging';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {reportUnsupportedNames} from '../../platform/src/unsupportedNames';

export type CarouselProps = CarouselCoreProps & RNBaseProps;

export function Carousel({
  children,
  gap = 1,
  hasButtons = true,
  hasEdgeFade = true,
  hasLoop = false,
  hasSnap = false,
  padding,
  itemWidth = 'auto',
  hasPageDots = false,
  backGesture,
  ...base
}: CarouselProps): React.JSX.Element {
  useInspectable('Carousel', base);
  reportUnsupportedNames('CarouselCoreProps', base);
  const s = useCarouselStyles();
  const stack = useStackStyles();
  const a = useAstryx();
  const strings = useStrings();
  const isScreenReader = useScreenReaderEnabled();
  const scroller = React.useRef<ScrollViewInstance>(null);
  const [state, setState] = React.useState<ScrollState>({
    offset: 0,
    viewport: 0,
    content: 0,
  });
  const [boxes, setBoxes] = React.useState<Record<number, ItemBox>>({});
  const items = React.Children.toArray(children);
  const inset = padding === undefined ? 0 : spaceValue(a, padding);
  // Paging works from the start edge (paging.ts logicalBox): the offset is kept logical, frames are converted here and
  // offsets back in scrollTo, so right to left the next page is toward the left and the snap offsets line up.
  const ordered = items
    .map((_, index) => boxes[index])
    .filter((box): box is ItemBox => box !== undefined)
    .map(box => logicalBox(box, state.content, a.isRTL));
  // A peeking, shelved or paged item is a share of the viewport (paging.ts itemWidthFor); 'auto' keeps its own width.
  // A page is one view wide: its item fills the view inside the padding and the gap to the next is the two paddings,
  // so the platform's own paging (pagingEnabled, a view width per page) lands every item at the leading padding.
  const isPaged = itemWidth === 'page';
  const gapSize = isPaged ? inset * 2 : spaceValue(a, gap);
  const itemSize = itemWidthFor(
    itemWidth,
    state.viewport,
    inset,
    gapSize,
    a.tokens.space.s8,
  );
  const snaps = hasSnap || itemWidth === 'page';
  // One stop per swipe for peeking cards (most of a view each), as a page view moves; a snapping row of narrower items
  // may fling past several, landing on an item start. Pages use the platform's paging.
  const oneStop = snaps && itemWidth === 'peek';
  // A paged row counts its pages from the content and view widths (paging.ts pagedOffsets: react-native-web measures
  // a paging scroll view's items from wrappers of its own); any other row from its items' starts.
  const pages = isPaged
    ? pagedOffsets(state)
    : pageOffsets(state, ordered, inset);
  const page = currentPage(pages, state.offset);

  const update = (patch: Partial<ScrollState>) =>
    setState(current => {
      const next = {...current, ...patch};
      return next.offset === current.offset &&
        next.viewport === current.viewport &&
        next.content === current.content
        ? current
        : next;
    });
  const scrollTo = (x: number) => {
    scroller.current?.scrollTo({
      x: physicalOffset(state, x, a.isRTL),
      animated: !a.isReduceMotion,
    });
    update({offset: x});
  };
  // A drag that starts on a previous/next pill still moves the row: the pills sit over the row's edges, where a swipe
  // toward the next item usually begins, outside the scroll view's own touch area. A mostly horizontal move takes the
  // touch from the button (its press cancels), follows the finger, and settles on the nearest resting offset when the
  // row snaps (the previous or next one for a flick).
  const latest = React.useRef({state, pages, snaps, isRTL: a.isRTL});
  latest.current = {state, pages, snaps, isRTL: a.isRTL};
  const dragFrom = React.useRef(0);
  const pillDrag = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          dragFrom.current = latest.current.state.offset;
        },
        onPanResponderMove: (_, g) => {
          const {state: now, isRTL} = latest.current;
          const x = Math.min(
            Math.max(0, dragFrom.current - (isRTL ? -g.dx : g.dx)),
            Math.max(0, now.content - now.viewport),
          );
          scroller.current?.scrollTo({
            x: physicalOffset(now, x, isRTL),
            animated: false,
          });
          update({offset: x});
        },
        onPanResponderRelease: (_, g) => {
          const {
            state: now,
            pages: rest,
            snaps: snapping,
            isRTL,
          } = latest.current;
          if (!snapping || rest.length === 0) {
            return;
          }
          const forward = (isRTL ? g.vx : -g.vx) > 0.3;
          const backward = (isRTL ? -g.vx : g.vx) > 0.3;
          const near = currentPage(rest, now.offset);
          const index = forward
            ? rest.findIndex(at => at > now.offset + 1)
            : backward
              ? rest.length -
                1 -
                [...rest].reverse().findIndex(at => at < now.offset - 1)
              : near;
          const target =
            rest[index >= 0 && index < rest.length ? index : near] ?? 0;
          scroller.current?.scrollTo({
            x: physicalOffset(now, target, isRTL),
            animated: !a.isReduceMotion,
          });
          update({offset: target});
        },
      }),
    // The handlers read the latest layout through `latest`; only the motion setting is read directly.
    [a.isReduceMotion],
  );
  const loop = hasLoop && overflows(state);
  const showPrev = loop || canScrollPrev(state);
  const showNext = loop || canScrollNext(state);
  const goPrev = () => scrollTo(prevOffset(state, ordered, inset, loop));
  const goNext = () => scrollTo(nextOffset(state, ordered, inset, loop));
  // hasEdgeFade is accepted and draws nothing: React Native has no mask, and a gradient would need the colour behind
  // the row (listed in the gaps).
  // eslint-disable-next-line no-void -- read on purpose (see above)
  void hasEdgeFade;

  const baseProps = baseTargetProps(base);
  const controls = (hasButtons || isScreenReader) && overflows(state);
  // The root is the touch frame (platform/gestureOwnerView): it owns a horizontal drag only in a direction the row can
  // still scroll, so at the leading edge a further drag toward it is released to a navigator's back swipe (as iOS does).
  // One declaration (platform/dragOwner); the scroll view inside does the JavaScript protocol (OwnedScrollView).
  const drag = useDragOwner({
    owns: scrollOwns({
      canScrollPrev: canScrollPrev(state),
      canScrollNext: canScrollNext(state),
      isRTL: a.isRTL,
    }),
    releasesScroll: true,
    backGesture: resolveBackGesture('Carousel', backGesture) ?? 'atLeadingEdge',
    isRTL: a.isRTL,
  });
  const OwnerView = drag.Frame;
  return (
    <OwnerView
      {...drag.frameProps}
      {...baseProps}
      style={[s.root, baseProps.style]}>
      <RegionName label={strings.carousel} />
      <View style={s.track}>
        <OwnedScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onLayout={(event: LayoutChangeEvent) =>
            update({viewport: event.nativeEvent.layout.width})
          }
          onContentSizeChange={(width: number) => update({content: width})}
          onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) =>
            update({
              offset: logicalOffsetFromScrollEvent(event.nativeEvent, a.isRTL),
            })
          }
          decelerationRate={snaps ? 'fast' : 'normal'}
          {...(isPaged
            ? // Native paging (UIScrollView paging; Android's page fling): a flick moves one page on both platforms. An
              // interval as wide as the view with disableIntervalMomentum snapped back to the first page on Android for
              // ordinary flicks (only a slow drag paged).
              {pagingEnabled: true}
            : oneStop && itemSize !== undefined
              ? // Peeking items of one width: an interval, which both platforms stop one step on with
                // disableIntervalMomentum (iOS applies it to an interval only, not to snapToOffsets).
                {
                  snapToInterval: itemSize + gapSize,
                  snapToAlignment: 'start' as const,
                  disableIntervalMomentum: true,
                }
              : snaps && pages.length
                ? {snapToOffsets: pages, snapToEnd: true, snapToStart: true}
                : null)}
          accessibilityActions={[
            {name: 'increment', label: strings.next},
            {name: 'decrement', label: strings.previous},
          ]}
          onAccessibilityAction={(event: AccessibilityActionEvent) => {
            if (event.nativeEvent.actionName === 'increment' && showNext) {
              goNext();
            }
            if (event.nativeEvent.actionName === 'decrement' && showPrev) {
              goPrev();
            }
          }}
          contentContainerStyle={[
            s.content,
            isPaged ? {gap: gapSize} : stack.gap[String(gap)],
            padding !== undefined && stack.paddingInline[String(padding)],
          ]}>
          {items.map((child, index) => (
            <View
              key={
                React.isValidElement(child) && child.key !== null
                  ? child.key
                  : index
              }
              style={[s.item, itemSize !== undefined && {width: itemSize}]}
              onLayout={(event: LayoutChangeEvent) => {
                const {x, width: w} = event.nativeEvent.layout;
                setBoxes(current =>
                  current[index]?.start === x && current[index]?.width === w
                    ? current
                    : {...current, [index]: {start: x, width: w}},
                );
              }}>
              <RowItemFillContext.Provider value>
                {child}
              </RowItemFillContext.Provider>
            </View>
          ))}
        </OwnedScrollView>
        {controls && showPrev ? (
          <View
            style={[s.controlRail, s.controlStart]}
            pointerEvents="box-none"
            {...pillDrag.panHandlers}>
            <View style={s.controlPill}>
              <IconButton
                label={strings.previous}
                icon="chevronLeft"
                variant="ghost"
                size="sm"
                onClick={goPrev}
              />
            </View>
          </View>
        ) : null}
        {controls && showNext ? (
          <View
            style={[s.controlRail, s.controlEnd]}
            pointerEvents="box-none"
            {...pillDrag.panHandlers}>
            <View style={s.controlPill}>
              <IconButton
                label={strings.next}
                icon="chevronRight"
                variant="ghost"
                size="sm"
                onClick={goNext}
              />
            </View>
          </View>
        ) : null}
      </View>
      {hasPageDots && pages.length > 1 ? (
        <View style={s.dots}>
          <PageDotsPart
            page={page + 1}
            totalPages={pages.length}
            size="sm"
            label={strings.carousel}
            onChange={next => scrollTo(pages[next - 1] ?? 0)}
          />
        </View>
      ) : null}
    </OwnerView>
  );
}
