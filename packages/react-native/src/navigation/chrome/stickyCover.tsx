// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * What a pinned sticky header covers, for assistive technology. A pinned header sits over the rows scrolled under it,
 * and the rows above it lie under the bars or above the screen. They are still on screen to TalkBack and VoiceOver,
 * which order them by their layout: a swipe passes every covered part before it reaches the header, and TalkBack orders
 * the screen heading after them. While a screen sticky header is pinned:
 *
 * - each list row that ends at or above the header's bottom edge, and every row above it, leaves the accessibility order
 *   (a header the pinned one pushed off included; the pinned header's own row never);
 * - on Android, the row the edge crosses leaves out only its parts that end at or above the edge (AstryxCoverRowView,
 *   platform/src/specs/AstryxCoverRowViewNativeComponent.ts). That is set only while the scroll rests: when the scroll
 *   moves (a drag, momentum, or TalkBack's own scroll action, which moves the offset with no finger), every part comes
 *   back at once, and the next rest sets it again. One edge crosses one row (rows do not overlap), and the native row
 *   walks at most 300 views.
 *
 * Nothing changes while no header is pinned or after the list unmounts. While the screen is not focused, the row the edge
 * crosses keeps its covered parts.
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
import {CoverRowView} from '../../../platform/src/coverRow/CoverRowView';

/** The pinned bottom edges the screen's sticky headers publish (null: not pinned), and whether the scroll rests. */
export type StickyCover = {
  publish: (header: object, bottom: number | null) => void;
  /** The pinned bottom edge furthest down the content, or null while no header is pinned. */
  bottom: () => number | null;
  /** The header whose edge that is (the pinned one), or null. */
  pinned: () => object | null;
  /** Whether the screen's scroll rests and the screen is focused: the row the edge crosses is covered only then. */
  atRest: () => boolean;
  setAtRest: (atRest: boolean) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createStickyCover(): StickyCover {
  const edges = new Map<object, number>();
  const listeners = new Set<() => void>();
  let furthest: number | null = null;
  let pinned: object | null = null;
  let resting = false;
  const notify = () => listeners.forEach(listener => listener());
  return {
    publish: (header, bottom) => {
      if (bottom === null) {
        edges.delete(header);
      } else {
        edges.set(header, bottom);
      }
      let next: number | null = null;
      let owner: object | null = null;
      for (const [key, edge] of edges) {
        if (next === null || edge > next) {
          next = edge;
          owner = key;
        }
      }
      if (next === furthest && owner === pinned) {
        return;
      }
      furthest = next;
      pinned = owner;
      notify();
    },
    bottom: () => furthest,
    pinned: () => pinned,
    atRest: () => resting,
    setAtRest: atRest => {
      if (atRest === resting) {
        return;
      }
      resting = atRest;
      notify();
    },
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

/** The sticky header a row is inside (its cover token), or null: only the pinned header's own row is never covered. */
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

/**
 * The edge in a row's own coordinates when the pinned edge crosses it (its top above the edge, its bottom below), else
 * −1 (pure): what the native row covers inside it.
 */
export function crossingEdge(
  top: number,
  height: number,
  coverBottom: number | null,
): number {
  return coverBottom !== null && top < coverBottom && top + height > coverBottom
    ? coverBottom - top
    : -1;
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

/** A cell's state for the cover: hidden whole (−2), not covered (−1), or the edge inside it (0 or more). */
const HIDDEN = -2;

/**
 * The list cell renderer of the screen scroll props: the view React Native draws around each row (its style, layout and
 * focus reports), out of the accessibility order while a pinned screen sticky header covers the whole row, and on
 * Android with its covered parts out while the edge crosses it at rest.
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
  const read = (): number => {
    if (cover === null || frame.current === null) {
      return -1;
    }
    if (header !== null && cover.pinned() === header) {
      return -1;
    }
    const {top, height} = frame.current;
    const edge = cover.bottom();
    if (isCoveredRow(top, height, edge)) {
      return HIDDEN;
    }
    return cover.atRest() ? Math.round(crossingEdge(top, height, edge)) : -1;
  };
  const state = React.useSyncExternalStore(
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
  const hidden =
    state === HIDDEN
      ? {
          importantForAccessibility: 'no-hide-descendants' as const,
          accessibilityElementsHidden: true,
        }
      : null;
  if (cover !== null) {
    return (
      <CoverRowView
        style={style}
        onLayout={onCellLayout}
        onFocusCapture={onFocusCapture}
        coverBottom={state >= 0 ? state : -1}
        {...hidden}>
        {children}
      </CoverRowView>
    );
  }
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
