// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * What a pinned sticky header covers, for assistive technology. A pinned header sits over the rows scrolled under it,
 * and the rows above it lie under the bars or above the screen. They are still on screen to TalkBack and VoiceOver,
 * which order them by their layout: a swipe passes every covered row before it reaches the header. While a screen
 * sticky header is pinned, each list row that ends at or above the header's bottom edge, and every row above it, leaves
 * the accessibility order. A sticky header's own row is judged by its header instead (its cell lies inside the header,
 * so its layout is the header's, not the list's): it leaves the order only while that header holds an edge and is not
 * the pinned one, that is, the pinned header pushed it off; the pinned header and the headers still below it stay. A
 * row the header covers in part stays in the order whole (its covered parts too), and nothing changes while no header
 * is pinned or after the list unmounts.
 *
 * ScreenStickyHeader publishes its pinned bottom edge (in the list's content coordinates) to the screen's cover;
 * ScreenCell, the list cell renderer the screen scroll props give a FlatList or SectionList, reads it. A plain
 * ScrollView's children have no cell renderer and are not covered.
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
  /** The header whose edge that is (the pinned one), or null. */
  pinned: () => object | null;
  /** Whether a header holds an edge now: it is pinned, or the pinned one pushed it off. */
  holds: (header: object) => boolean;
  subscribe: (listener: () => void) => () => void;
};

export function createStickyCover(): StickyCover {
  const edges = new Map<object, number>();
  const listeners = new Set<() => void>();
  let furthest: number | null = null;
  let pinned: object | null = null;
  const notify = () => listeners.forEach(listener => listener());
  return {
    publish: (header, bottom) => {
      // Whether the header starts or stops holding an edge: its own row's state reads that, whatever the pinned edge does.
      const held = edges.has(header);
      if (bottom === null) {
        edges.delete(header);
      } else {
        edges.set(header, bottom);
      }
      const holdChanged = held !== edges.has(header);
      let next: number | null = null;
      let owner: object | null = null;
      for (const [key, edge] of edges) {
        if (next === null || edge > next) {
          next = edge;
          owner = key;
        }
      }
      if (next === furthest && owner === pinned && !holdChanged) {
        return;
      }
      furthest = next;
      pinned = owner;
      notify();
    },
    bottom: () => furthest,
    pinned: () => pinned,
    holds: header => edges.has(header),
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

/** The sticky header a row is inside (its cover token), or null: a header's row is judged by its header, not its layout. */
export const StickyHeaderRowContext = React.createContext<object | null>(null);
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
  const header = React.useContext(StickyHeaderRowContext);
  const frame = React.useRef<{top: number; height: number} | null>(null);
  const [, recheck] = React.useReducer((n: number) => n + 1, 0);
  const read = (): boolean => {
    if (cover === null || frame.current === null) {
      return false;
    }
    if (header !== null) {
      return cover.holds(header) && cover.pinned() !== header;
    }
    const {top, height} = frame.current;
    return isCoveredRow(top, height, cover.bottom());
  };
  const isCovered = React.useSyncExternalStore(
    cover?.subscribe ?? noSubscription,
    read,
    read,
  );
  const onCellLayout = (event: LayoutChangeEvent) => {
    const {y, height} = event.nativeEvent.layout;
    const was = read();
    frame.current = {top: y, height};
    if (read() !== was) {
      recheck();
    }
    onLayout?.(event);
  };
  const hidden = isCovered
    ? {
        importantForAccessibility: 'no-hide-descendants' as const,
        accessibilityElementsHidden: true,
      }
    : null;
  return (
    <View
      style={style}
      onLayout={onCellLayout}
      onFocusCapture={onFocusCapture}
      {...hidden}>
      {children}
    </View>
  );
}
