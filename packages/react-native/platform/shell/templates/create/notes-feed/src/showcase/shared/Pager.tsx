// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * App code, not a library component: the showcases' full-width pager and its page dots, kept here as the library's
 * migration note says (an app that swipes full-width pages, or places dots of its own, keeps a copy), on public API only.
 *
 * Pager: one full-width page per child, swiped sideways one at a time (a horizontal `ScrollView` with `pagingEnabled`),
 * pages numbered from 1 (`page`, `onPageChange`); a screen-reader page control ("Page 2 of 5", adjustable) before the
 * pages, and only the current page in the accessibility tree. Its frame is a drag owner (`useDragOwner`) that owns only
 * the directions it can still scroll, so on the first page a swipe toward the leading edge goes to the navigator's back
 * swipe. Right to left, offsets are counted from the start edge.
 * PageDots: a read-only "Page 2 of 5" row of dots (the current one long) or a "2 / 5" pill.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import {
  Text,
  formatNumber,
  useAstryx,
  useDragOwner,
  useStrings,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';

/** Within this of a page edge counts as on it (sub-pixel rounding). */
const EDGE = 0.5;

const usePagerStyles = createStyles(a => {
  const {color: c, space, radius} = a.tokens;
  return {
    root: {alignSelf: 'stretch', overflow: 'hidden', flexGrow: 1},
    scroller: {flexGrow: 1},
    page: {flexShrink: 0},
    control: {position: 'absolute', width: 1, height: 1, overflow: 'hidden'},
    dots: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      gap: space.s1,
    },
    dot: {borderRadius: radius.full, backgroundColor: c.border},
    current: {backgroundColor: c.accent},
    pill: {
      alignSelf: 'center',
      backgroundColor: c.backgroundMuted,
      borderRadius: radius.full,
      paddingHorizontal: space.s2,
      paddingVertical: space.s0_5,
    },
  };
});

export function Pager({
  children,
  page,
  onPageChange,
  label,
  id,
}: {
  children: React.ReactNode;
  page: number;
  onPageChange?: (page: number) => void;
  label?: string;
  id?: string;
}): React.JSX.Element {
  const s = usePagerStyles();
  const a = useAstryx();
  const strings = useStrings();
  const pages = React.Children.toArray(children);
  const count = Math.max(1, pages.length);
  const clamp = (value: number) =>
    Math.min(Math.max(1, Math.round(value)), count);
  const current = clamp(page);
  const [width, setWidth] = React.useState(0);
  // The offset from the start edge; 0 is page 1 in both directions.
  const [offset, setOffset] = React.useState(0);
  // Bumped whenever the scroller settles, so an owner that keeps its page sends the scroller back to it.
  const [settles, setSettles] = React.useState(0);
  const scroller = React.useRef<ScrollViewInstance>(null);
  const offsetRef = React.useRef(0);
  const hasPositioned = React.useRef(false);
  const span = (count - 1) * width;
  // React Native reports a horizontal offset from the content's left edge: right to left the first page is at the end.
  const logical = (x: number) => (a.isRTL ? span - x : x);
  const commit = (next: number) => {
    const target = clamp(next);
    if (target !== current) {
      onPageChange?.(target);
    }
  };
  const settle = (x: number) => {
    offsetRef.current = x;
    setOffset(x);
    if (width > 0) {
      commit(x / width + 1);
    }
    setSettles(value => value + 1);
  };
  React.useEffect(() => {
    if (width <= 0) {
      return;
    }
    const x = (current - 1) * width;
    const animated = hasPositioned.current && !a.isReduceMotion;
    hasPositioned.current = true;
    if (Math.abs(offsetRef.current - x) < EDGE) {
      return;
    }
    scroller.current?.scrollTo({x: a.isRTL ? span - x : x, animated});
    offsetRef.current = x;
    setOffset(x);
  }, [current, width, span, settles, a.isReduceMotion, a.isRTL]);
  const canPrev = offset > EDGE;
  const canNext = width > 0 && offset < span - EDGE;
  const drag = useDragOwner({
    owns: {
      [a.isRTL ? 'left' : 'right']: canPrev,
      [a.isRTL ? 'right' : 'left']: canNext,
    },
    releasesScroll: true,
    backGesture: 'atLeadingEdge',
    isRTL: a.isRTL,
  });
  const Frame = drag.Frame;
  const n = (value: number) => formatNumber(strings, value);
  const onEvent = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    logical(event.nativeEvent.contentOffset.x);
  return (
    <Frame {...drag.frameProps} accessible={false} testID={id} style={s.root}>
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
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'increment' && current < count) {
            commit(current + 1);
          }
          if (event.nativeEvent.actionName === 'decrement' && current > 1) {
            commit(current - 1);
          }
        }}
        style={s.control}
      />
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        style={s.scroller}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        onScroll={event => {
          offsetRef.current = onEvent(event);
          setOffset(offsetRef.current);
        }}
        onMomentumScrollEnd={event => settle(onEvent(event))}
        onScrollEndDrag={event => {
          // A drag released at rest on a page boundary has no momentum phase to settle it.
          const x = onEvent(event);
          if (
            width > 0 &&
            Math.abs(x / width - Math.round(x / width)) * width < EDGE
          ) {
            settle(x);
          }
        }}>
        {pages.map((child, index) => (
          <View
            key={
              React.isValidElement(child) && child.key !== null
                ? child.key
                : index
            }
            {...(id ? {testID: `${id}-page-${index + 1}`} : null)}
            style={[s.page, {width}]}
            {...(index + 1 === current
              ? null
              : {
                  accessibilityElementsHidden: true,
                  importantForAccessibility: 'no-hide-descendants' as const,
                })}>
            {child}
          </View>
        ))}
      </ScrollView>
    </Frame>
  );
}

export function PageDots({
  page,
  totalPages,
  size = 'md',
  variant = 'dots',
  label,
  id,
}: {
  page: number;
  totalPages: number;
  size?: 'sm' | 'md';
  variant?: 'dots' | 'numeric';
  label?: string;
  id?: string;
}): React.JSX.Element {
  const s = usePagerStyles();
  const a = useAstryx();
  const strings = useStrings();
  const count = Math.max(1, Math.round(totalPages));
  const current = Math.min(Math.max(1, Math.round(page)), count);
  const n = (value: number) => formatNumber(strings, value);
  const {space} = a.tokens;
  const thickness = size === 'sm' ? space.s1_5 : space.s2;
  const long = size === 'sm' ? space.s4 : space.s5;
  return (
    <View
      testID={id}
      accessible
      accessibilityRole="text"
      accessibilityLabel={label ?? strings.pager}
      accessibilityValue={{
        text: formatMessage(strings.pageOf, {
          page: n(current),
          count: n(count),
        }),
      }}
      style={variant === 'numeric' ? s.pill : s.dots}>
      {variant === 'numeric' ? (
        <Text type={size === 'sm' ? 'supporting' : 'label'} color="secondary">
          {formatMessage(strings.pageFraction, {
            page: n(current),
            count: n(count),
          })}
        </Text>
      ) : (
        Array.from({length: count}, (_, index) => (
          <View
            key={index}
            style={[
              s.dot,
              {
                height: thickness,
                width: index + 1 === current ? long : thickness,
              },
              index + 1 === current && s.current,
            ]}
          />
        ))
      )}
    </View>
  );
}
