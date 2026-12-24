// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * What a pinned sticky header covers, for assistive technology. A pinned header sits over the rows scrolled under it,
 * and the rows above it lie under the bars. They are still on screen to TalkBack and VoiceOver, which order them by their
 * layout: a swipe passes every covered row before it reaches the header. While a screen sticky header is pinned, each
 * list row that ends at or above the header's bottom edge is out of the accessibility order. A row the header covers in
 * part stays in it, and nothing changes while no header is pinned.
 *
 * ScreenStickyHeader publishes its pinned bottom edge (in the list's content coordinates) to the screen's cover;
 * ScreenCell, the list cell renderer the screen scroll props give a FlatList or SectionList, reads it. A row inside a
 * sticky header is never hidden. A plain ScrollView's children have no cell renderer and are not covered.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';

/** The pinned bottom edges the screen's sticky headers publish (null: not pinned). */
export type StickyCover = {
  publish: (header: object, bottom: number | null) => void;
  /** The pinned bottom edge furthest down the content, or null while no header is pinned. */
  bottom: () => number | null;
  subscribe: (listener: () => void) => () => void;
};

export function createStickyCover(): StickyCover {
  const edges = new Map<object, number>();
  const listeners = new Set<() => void>();
  let furthest: number | null = null;
  return {
    publish: (header, bottom) => {
      if (bottom === null) {
        edges.delete(header);
      } else {
        edges.set(header, bottom);
      }
      const next = edges.size > 0 ? Math.max(...edges.values()) : null;
      if (next === furthest) {
        return;
      }
      furthest = next;
      listeners.forEach(listener => listener());
    },
    bottom: () => furthest,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The screen's cover (null outside a stack screen). */
export const StickyCoverContext = React.createContext<StickyCover | null>(null);
StickyCoverContext.displayName = 'AstryxStickyCoverContext';

/** True inside a sticky header: its own row is never covered. */
export const StickyHeaderRowContext = React.createContext(false);
StickyHeaderRowContext.displayName = 'AstryxStickyHeaderRowContext';

/** Whether a row (its top and height in the list's content coordinates) is fully under a pinned header (pure). */
export function isCoveredRow(
  top: number,
  height: number,
  coverBottom: number | null,
): boolean {
  return coverBottom !== null && height > 0 && top + height <= coverBottom;
}

const noSubscription = () => () => undefined;

type CellProps = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  onFocusCapture?: ViewProps['onFocusCapture'];
  // The list also passes cellKey, index and item, which the row does not read.
  [key: string]: unknown;
};

/**
 * The list cell renderer of the screen scroll props: the view React Native draws around each row (its style, layout and
 * focus reports), out of the accessibility order while a pinned screen sticky header covers the whole row.
 */
export function ScreenCell({
  children,
  style,
  onLayout,
  onFocusCapture,
}: CellProps): React.JSX.Element {
  const cover = React.useContext(StickyCoverContext);
  const isHeaderRow = React.useContext(StickyHeaderRowContext);
  const frame = React.useRef<{top: number; height: number} | null>(null);
  const [, recheck] = React.useReducer((n: number) => n + 1, 0);
  const covered = () =>
    !isHeaderRow &&
    cover !== null &&
    frame.current !== null &&
    isCoveredRow(frame.current.top, frame.current.height, cover.bottom());
  const isCovered = React.useSyncExternalStore(
    cover?.subscribe ?? noSubscription,
    covered,
    covered,
  );
  const onCellLayout = (event: LayoutChangeEvent) => {
    const {y, height} = event.nativeEvent.layout;
    const was = covered();
    frame.current = {top: y, height};
    if (covered() !== was) {
      recheck();
    }
    onLayout?.(event);
  };
  return (
    <View
      style={style}
      onLayout={onCellLayout}
      onFocusCapture={onFocusCapture}
      {...(isCovered
        ? {
            importantForAccessibility: 'no-hide-descendants' as const,
            accessibilityElementsHidden: true,
          }
        : null)}>
      {children}
    </View>
  );
}
