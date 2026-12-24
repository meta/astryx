// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * ScreenStickyHeader: a stack screen's sticky section header (`useScreenScrollProps().StickyHeaderComponent`, so every
 * SectionList, FlatList or ScrollView that spreads the screen's scroll props uses it). It pins at the bottom of what
 * covers the content — the native bar's edge, the header search row while it shows, a drawn header — instead of React
 * Native's frame top, which lies under those (see stickyScroll.tsx for the value it reads). Outside a fed stack screen,
 * and for an inverted list, it reads React Native's own scroll value, as React Native's header does.
 *
 * Its contract is React Native's sticky header's (the props ScrollView passes, `setNextHeaderY` on the instance, the
 * child's style moved onto the wrapper, the pushed-off collision with the next header, an inverted list's stick at the
 * viewport's bottom, the pinned translation mirrored
 * into the shadow tree for hit testing on the new architecture). Modelled on React Native's ScrollViewStickyHeader
 * (MIT License, Copyright (c) Meta Platforms, Inc. and affiliates). Not supported: `stickyHeaderHiddenOnScroll`.
 */
import React from 'react';
import {Animated, StyleSheet} from 'react-native';
import type {
  LayoutChangeEvent,
  ScrollViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {isAndroid} from '../../platform/constants';
import {useScreenBaseInsets, useScreenInsets} from '../core/insets';
import {useHeaderSearchInset} from '../stack/HeaderSearchField';
import {useScreenAndroidTopUnderBars} from './screen';
import {StickyCoverContext, StickyHeaderRowContext} from './stickyCover';
import {StickyScrollContext} from './stickyScroll';

type StickyHeaderComponentType = NonNullable<
  ScrollViewProps['StickyHeaderComponent']
>;
type StickyHeaderProps = Parameters<StickyHeaderComponentType>[0];

/**
 * Top chrome over the content other than the header search row, constant: drawn chrome beyond the host's base (a drawn
 * header), and on Android the bars the content lies under (the status bar edge to edge, a native bar over the content),
 * which the content's top padding clears there too.
 */
function useStickyBand(): number {
  const screen = useScreenInsets();
  const baseTop = useScreenBaseInsets().top;
  const row = useHeaderSearchInset();
  const underBars = useScreenAndroidTopUnderBars();
  return (
    Math.max(0, Math.max(row, Math.max(0, screen.top - baseTop)) - row) +
    underBars
  );
}

/**
 * The translation of a header laid out at `layoutY` (height `layoutHeight`) for a scroll value: 0 until the value reaches
 * it, then the value's travel past it, held where the next header (at `nextY`) pushes it off. Inverted (a list drawn
 * bottom up), React Native's rule: the header sticks at the viewport's bottom edge once the value passes
 * `layoutY + layoutHeight − scrollViewHeight` (never while it starts in the first viewport, nor before the viewport's
 * height is known). Input and output ranges for an interpolation (pure).
 */
export function stickyTranslateRange(
  layoutY: number,
  layoutHeight: number,
  nextY: number | undefined,
  inverted = false,
  scrollViewHeight?: number,
): {inputRange: number[]; outputRange: number[]} {
  if (inverted) {
    const inputRange = [-1, 0];
    const outputRange = [0, 0];
    if (scrollViewHeight === undefined) {
      return {inputRange, outputRange};
    }
    const stickStart = layoutY + layoutHeight - scrollViewHeight;
    if (stickStart <= 0) {
      return {inputRange, outputRange};
    }
    inputRange.push(stickStart, stickStart + 1);
    outputRange.push(0, 1);
    const collision = (nextY ?? 0) - layoutHeight - scrollViewHeight;
    if (collision > stickStart) {
      inputRange.push(collision, collision + 1);
      outputRange.push(collision - stickStart, collision - stickStart);
    }
    return {inputRange, outputRange};
  }
  const inputRange = [layoutY - 1, layoutY];
  const outputRange = [0, 0];
  const collision = (nextY ?? 0) - layoutHeight;
  if (nextY !== undefined && collision >= layoutY) {
    inputRange.push(collision, collision + 1);
    outputRange.push(collision - layoutY, collision - layoutY);
  } else {
    inputRange.push(layoutY + 1);
    outputRange.push(1);
  }
  return {inputRange, outputRange};
}

type Instance = {setNextHeaderY?: (y: number) => void};

export function ScreenStickyHeader({
  ref: forwardedRef,
  children,
  nextHeaderLayoutY,
  onLayout,
  scrollAnimatedValue,
  inverted,
  scrollViewHeight,
  nativeID,
}: StickyHeaderProps): React.ReactNode {
  const screenValue = React.useContext(StickyScrollContext);
  const cover = React.useContext(StickyCoverContext);
  const band = useStickyBand();
  const value = React.useMemo(
    () =>
      screenValue !== null && inverted !== true
        ? band > 0
          ? Animated.add(screenValue, band)
          : screenValue
        : scrollAnimatedValue,
    [screenValue, band, inverted, scrollAnimatedValue],
  );
  const [layout, setLayout] = React.useState<{
    y: number;
    height: number;
  } | null>(null);
  const [nextY, setNextY] = React.useState<number | undefined>(
    nextHeaderLayoutY,
  );
  React.useEffect(() => setNextY(nextHeaderLayoutY), [nextHeaderLayoutY]);

  const translateY = React.useMemo(() => {
    if (layout === null) {
      return 0;
    }
    // Every scroll value kind interpolates the same way; TypeScript cannot call a union of their generic signatures.
    return (value as Animated.Value).interpolate(
      stickyTranslateRange(
        layout.y,
        layout.height,
        nextY,
        inverted === true,
        scrollViewHeight ?? undefined,
      ),
    );
  }, [value, layout, nextY, inverted, scrollViewHeight]);

  // The pinned translation mirrored into the shadow tree (debounced) so a press on a pinned header lands on it. Pinned
  // against the screen's value, the header also publishes its bottom edge to the screen's cover (stickyCover.tsx), which
  // takes the rows under it out of the accessibility order.
  const [settled, setSettled] = React.useState<number | null>(null);
  const token = React.useRef<object>({}).current;
  const layoutRef = React.useRef<{y: number; height: number} | null>(null);
  const settledRef = React.useRef<number | null>(null);
  const mountedRef = React.useRef(false);
  const covers = cover !== null && screenValue !== null && inverted !== true;
  const publishCover = (translation: number | null) => {
    settledRef.current = translation;
    if (!covers) {
      return;
    }
    const at = layoutRef.current;
    cover.publish(
      token,
      at !== null && translation !== null && translation > 0
        ? at.y + translation + at.height
        : null,
    );
  };
  const publishRef = React.useRef(publishCover);
  publishRef.current = publishCover;
  React.useEffect(() => {
    if (typeof translateY === 'number') {
      setSettled(null);
      publishRef.current(null);
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const id = translateY.addListener(({value: next}: {value: number}) => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(
        () => {
          setSettled(next);
          publishRef.current(next);
        },
        isAndroid() ? 15 : 64,
      );
    });
    return () => {
      translateY.removeListener(id);
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [translateY]);

  const ref = React.useCallback(
    (node: (Instance & object) | null) => {
      // Animated gives the ref again (null, then the node) when its props change; only a node that stays gone takes its
      // edge with it.
      mountedRef.current = node !== null;
      if (node !== null) {
        node.setNextHeaderY = setNextY;
      } else if (cover !== null) {
        queueMicrotask(() => {
          if (!mountedRef.current) {
            cover.publish(token, null);
          }
        });
      }
      if (typeof forwardedRef === 'function') {
        forwardedRef(node as never);
      } else if (forwardedRef) {
        (forwardedRef as {current: unknown}).current = node;
      }
    },
    [forwardedRef, cover, token],
  );

  const child = React.Children.only(children) as React.ReactElement<{
    style?: StyleProp<ViewStyle> | undefined;
    onLayout?: ((event: LayoutChangeEvent) => void) | undefined;
  }>;
  const onHeaderLayout = (event: LayoutChangeEvent) => {
    const next = {
      y: event.nativeEvent.layout.y,
      height: event.nativeEvent.layout.height,
    };
    layoutRef.current = next;
    setLayout(next);
    publishCover(settled);
    onLayout(event);
    child.props.onLayout?.(event);
  };
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      {...(nativeID !== undefined ? {nativeID} : null)}
      onLayout={onHeaderLayout}
      style={[child.props.style, styles.header, {transform: [{translateY}]}]}
      passthroughAnimatedPropExplicitValues={
        settled !== null ? {style: {transform: [{translateY: settled}]}} : null
      }>
      <StickyHeaderRowContext.Provider value={true}>
        {React.cloneElement(child, {onLayout: undefined, style: styles.fill})}
      </StickyHeaderRowContext.Provider>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  header: {zIndex: 10},
});
