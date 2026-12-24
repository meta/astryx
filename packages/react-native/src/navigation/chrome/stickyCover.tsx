// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * What a pinned sticky header covers, for assistive technology. A pinned header sits over the rows scrolled under it,
 * and the rows above it lie under the bars or above the screen. They are still on screen to TalkBack and VoiceOver,
 * which order them by their layout: a swipe passes every covered row before it reaches the header. While a screen
 * sticky header is pinned, each list row that ends at or above the header's bottom edge, and every row above it, leaves
 * the accessibility order. A sticky header's own row is judged by its header instead (its cell lies inside the header,
 * so its layout is the header's, not the list's): it leaves the order only while that header holds an edge and is not
 * the pinned one, that is, the pinned header pushed it off; the pinned header and the headers still below it stay.
 * Nothing changes while no header is pinned or after the list unmounts.
 *
 * On Android each row is drawn in the native AstryxCoverRowView (platform/src/specs/AstryxCoverRowViewNativeComponent.ts),
 * which takes both covers: a row covered in full, and in the row the edge crosses, each part that ends at or above the
 * edge (its parts that cross the edge clipped to what shows). The row gets the edge only while the screen's scroll rests
 * and the screen is focused, and it changes nothing while TalkBack's focus is inside the list: a tree that changes under
 * TalkBack's own scroll sends its focus back to the header and skips rows. On iOS whole rows leave the order and the row
 * the edge crosses stays whole.
 *
 * ScreenStickyHeader publishes its pinned bottom edge (in the list's content coordinates) to the screen's cover;
 * ScreenCell, the list cell renderer the screen scroll props give a FlatList or SectionList, reads it. A plain
 * ScrollView's children have no cell renderer and are not covered.
 */
import React from 'react';
import {
  CoverRowView,
  isCoverRowViewAvailable,
} from '../../../platform/src/coverRow/CoverRowView';
import {View} from 'react-native';
import type {
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';

/** The pinned bottom edges the screen's sticky headers publish (null: not pinned), and the screen's rest and focus. */
export type StickyCover = {
  publish: (header: object, bottom: number | null) => void;
  /** The pinned bottom edge furthest down the content, or null while no header is pinned. */
  bottom: () => number | null;
  /** The header whose edge that is (the pinned one), or null. */
  pinned: () => object | null;
  /** Whether a header holds an edge now: it is pinned, or the pinned one pushed it off. */
  holds: (header: object) => boolean;
  /** Whether the screen's scroll rests: the native row covers only then. */
  atRest: () => boolean;
  setAtRest: (atRest: boolean) => void;
  /** Whether the screen is the focused one: an unfocused screen's native rows cover nothing. */
  focused: () => boolean;
  setFocused: (focused: boolean) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createStickyCover(): StickyCover {
  const edges = new Map<object, number>();
  const listeners = new Set<() => void>();
  let furthest: number | null = null;
  let pinned: object | null = null;
  let resting = false;
  let focus = true;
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
    atRest: () => resting,
    setAtRest: atRest => {
      if (atRest !== resting) {
        resting = atRest;
        notify();
      }
    },
    focused: () => focus,
    setFocused: focused => {
      if (focused !== focus) {
        focus = focused;
        notify();
      }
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

/** A cell's cover state: not covered (the native row's −1), hidden whole, or cleared at once (the native row's −2). */
const NONE = -1;
const HIDDEN = -3;
const CLEAR = -2;
/** The native row's edge for a row covered in full: below any row's bottom. */
const COVER_WHOLE = 1e9;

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
 * focus reports), out of the accessibility order while a pinned screen sticky header covers the whole row; on Android
 * drawn in the native row, which also covers the parts of the row the edge crosses.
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
  const native = cover !== null && isCoverRowViewAvailable();
  // The row's cover state: HIDDEN, NONE, or (native rows only) the edge in the row's own coordinates, CLEAR while the
  // screen is not focused.
  const read = (): number => {
    if (cover === null || frame.current === null) {
      return NONE;
    }
    if (native && !cover.focused()) {
      return CLEAR;
    }
    const {top, height} = frame.current;
    const covered =
      header !== null
        ? cover.holds(header) && cover.pinned() !== header
        : isCoveredRow(top, height, cover.bottom());
    if (!native) {
      return covered ? HIDDEN : NONE;
    }
    if (!cover.atRest()) {
      return NONE;
    }
    if (covered) {
      return HIDDEN;
    }
    const edge = cover.bottom();
    return header === null && edge !== null && top < edge && top + height > edge
      ? Math.round(edge - top)
      : NONE;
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
  if (native) {
    return (
      <CoverRowView
        style={style}
        onLayout={onCellLayout}
        onFocusCapture={onFocusCapture}
        coverBottom={state === HIDDEN ? COVER_WHOLE : state}>
        {children}
      </CoverRowView>
    );
  }
  const hidden =
    state === HIDDEN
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
