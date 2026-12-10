// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/RecycledRows.tsx
 * @input List's data rows (data, renderItem, keyOf, itemType), sizing (itemHeight as one number or per row, or
 *   estimatedItemHeight; numColumns, overscan),
 *   the header, refresh and load more, row reuse, the root's base props and style
 * @output List's own vertical scroller (role list) drawn by the library's recycling engine (internal/recycler): the
 *   header, then only the live rows (visible rows plus a draw distance), each in a recycled slot at its row's offset
 * @position List's data mode (`data` + `renderItem`) and its children mode (keyed ListItem children, each child one row)
 *   when the List is its own scroller (internal/RowList draws the rows in flow inside an owner's ScrollView). Gap
 *   gap-art-recycled-list; component granularity: the recycling engine of List, not a second list component.
 * Children mode: the rows are the children (keyed by their element keys), measured as they are drawn, and the scroller
 *   is sized as the FlatList it replaces (it grows to its rows and shrinks to a bounded parent: `sizeToContent`).
 * Draw distance: `overscan` (viewports each way) when set; unset, the engine's adaptive distance (a viewport each way
 *   at rest, at least the travel of a fast fling until the first window tick lands: 900 pt, Android 1,200 pt; 0.25 s of
 *   travel ahead while scrolling, at most two viewports; Android 0.35 s, three).
 * Scroll ownership: the List's scroller scrolls itself wherever it sits. On Android it opts into nested scrolling
 *   (`nestedScrollEnabled`, as ScrollableArea, Table and CodeBlock do), so a List that owns its scroll inside a parent
 *   vertical ScrollView (a docs page, a form) takes a drag or fling that starts on its rows and the page scrolls only
 *   from outside them; without it Android's parent ScrollView intercepts the vertical drag. iOS nests scroll views
 *   natively and gets no prop.
 * Screen scroll props (`List.scrollProps`, library addition): the props a screen gives its body scroller (the router's
 *   `useScreenScrollProps()` result fits) reach the engine's ScrollView: its ref, `onLayout` and
 *   `onContentSizeChange` run beside the List's own (the List's chrome scroll source), and the engine composes
 *   `onScroll`, `onScrollEndDrag` and `onMomentumScrollEnd` with its own; the content padding is laid out by the engine
 *   (rows start below drawn top chrome and end above a drawn tab bar). Merged with the List's defaults, the caller's
 *   value winning except where the List's must: on Android `nestedScrollEnabled` stays on, the list role stays, a List
 *   `onRefresh` keeps its own refresh control (the caller's `refreshControl` applies otherwise), and the List's base
 *   props (`id`'s testID) stay — a caller's `nativeID` (the screen's scroll target) wins over `id`'s.
 * Chrome scroll source: the List provides its scroller as the chrome scroll source of what it holds (`source`, as
 *   CodeBlock's own scroller does), so content in its header that windows to the viewport (Markdown, CodeBlock) follows
 *   the List's scroll.
 * Row state: by default a slot's content is keyed by its item (`keyOf`, else the index), so a row component that holds
 *   state of its own starts fresh for each item; `hasRowReuse` keeps the row component across items (UITableView /
 *   RecyclerView-style reuse) for rows that hold no state of their own.
 */
import React from 'react';
import {RefreshControl, ScrollView} from 'react-native';
import type {
  LayoutChangeEvent,
  ScrollViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {
  ChromeScrollProvider,
  type ChromeScroll,
} from '../../platform/chromeScroll';
import type {BaseTargetProps} from '../../internal/base';
import {RowCountContext} from '../../internal/composition';
import {isAndroid, isIOS, MIN_TOUCH_TARGET} from '../../platform/constants';
import {useAstryx} from '../../theme/useAstryx';
import {useListStyles} from '../List.styles';
import {PositionedRow} from './RowList';
import {rowStop} from './rowStop';
import {KEYBOARD_PERSIST_TAPS} from '../../internal/scroll/keyboardTaps';
import {Recycler, type RecyclerHandle} from '../../internal/recycler/Recycler';
import {setAccessibilityFocus} from '../../internal/a11y';
import {useAssistiveTechnologyEnabled} from '../../platform/useSystemSettings';

/** Android: the List's own scroller takes a drag that starts on it inside a parent vertical ScrollView (see the header). */
const ANDROID_NESTED = {nestedScrollEnabled: true} as const;
/** Android's window floor and lead (see the draw distance below). */
const ANDROID_DRAW = {
  restMinPoints: 1200,
  leadSeconds: 0.35,
  maxAheadViewports: 3,
} as const;

export interface RecycledRowsProps<T> {
  data: ReadonlyArray<T>;
  renderItem: (item: T, index: number) => React.ReactNode;
  extraData?: unknown;
  keyOf?: ((item: T, index: number) => string) | undefined;
  itemHeight?: number | ((item: T, index: number) => number) | undefined;
  /** The row's slot type (the engine's `typeOf`): a slot is reused only by rows of its type. */
  itemType?: ((item: T, index: number) => string) | undefined;
  estimatedItemHeight?: number | undefined;
  numColumns?: number | undefined;
  overscan?: number | undefined;
  hasRowReuse?: boolean | undefined;
  header?: React.ReactNode;
  isRefreshing?: boolean | undefined;
  onRefresh?: (() => void) | undefined;
  onEndReached?: (() => void) | undefined;
  baseProps: BaseTargetProps;
  style?: StyleProp<ViewStyle>;
  /** Called with the row count once the rows block has laid out (List's `astryx.list.first-rows`); given only while measuring. */
  onFirstRows?: ((rows: number) => void) | undefined;
  /** Sized as a plain ScrollView (grows to its rows, shrinks to a bounded parent) instead of filling its parent: children mode. */
  sizeToContent?: boolean | undefined;
  /** The screen's scroll-view props (`List.scrollProps`), merged with the List's own (see the header). */
  scrollProps?: ListScrollProps | undefined;
  /** The List's own chrome scroll source (data mode): fed by the scroller, provided to what the List holds. */
  source?: ChromeScroll | undefined;
  /** The recycling engine's scroll handle (List's `ref`). */
  listRef?: React.Ref<RecyclerHandle> | undefined;
}

/** `List.scrollProps`: React Native ScrollView props plus a ref to the scroll view (the router's `useScreenScrollProps()` result fits). */
export type ListScrollProps = ScrollViewProps & {
  /** The scroll view (a screen's scroll target, a chrome scroll source's `scrollViewRef`). */
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>> | undefined;
};

/** Hands `node` to a ref (a callback or an object ref). */
function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null): void {
  if (typeof ref === 'function') ref(node);
  else if (ref != null)
    (ref as React.MutableRefObject<T | null>).current = node;
}

export function RecycledRows<T>({
  data,
  renderItem,
  extraData,
  keyOf,
  itemHeight,
  itemType,
  estimatedItemHeight,
  numColumns = 1,
  overscan,
  hasRowReuse = false,
  header,
  isRefreshing = false,
  onRefresh,
  onEndReached,
  baseProps,
  style,
  onFirstRows,
  sizeToContent = false,
  scrollProps,
  source,
  listRef,
}: RecycledRowsProps<T>): React.JSX.Element {
  const a = useAstryx();
  const s = useListStyles().recycled;
  const estimate =
    estimatedItemHeight !== undefined && estimatedItemHeight > 0
      ? estimatedItemHeight
      : a.scaled(MIN_TOUCH_TARGET);
  // Each row gets its position (RowIndexContext) and is memoised on its item, index, `renderItem` and `extraData`.
  // Every row and the header is one screen-reader stop (internal/rowStop): no container stop reads every row on Android.
  const drawRow = React.useCallback(
    (item: T, index: number) => (
      <PositionedRow
        row={item}
        index={index}
        renderRow={renderItem}
        extraData={extraData}
        hasRowStops
      />
    ),
    [renderItem, extraData],
  );
  // Assistive technology on: no row waits off screen, the row a screen reader focused keeps its slot through the page
  // scroll it makes at the edge, and a jump hands focus to the row it lands on.
  const assistive = useAssistiveTechnologyEnabled();
  // The engine's adaptive window (a viewport each way at rest; internal/recycler/geometry). Android's window ticks land
  // later than iOS's (JS renders and mounts the lead rows slower; up to 0.15 s after a fling from rest starts): a higher
  // floor at rest and a longer lead while moving. An explicit `overscan` fixes the distance.
  const draw = React.useMemo(
    () =>
      overscan !== undefined
        ? {fixedViewports: overscan}
        : isAndroid()
          ? ANDROID_DRAW
          : undefined,
    [overscan],
  );
  const refreshControl =
    onRefresh !== undefined ? (
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={onRefresh}
        tintColor={a.tokens.color.accent}
        colors={[a.tokens.color.accent]}
        progressBackgroundColor={a.tokens.color.backgroundSurface}
      />
    ) : undefined;
  // The caller's ref, onLayout and onContentSizeChange run beside the List's chrome scroll source's (and the inspector's
  // ref, from the base props); everything else merges in `merged` below.
  const {
    ref: callerRef,
    onLayout: callerLayout,
    onContentSizeChange: callerContentSize,
    refreshControl: callerRefresh,
    style: callerStyle,
    nativeID: callerNativeID,
    ...caller
  } = scrollProps ?? {};
  const {ref: inspectRef, style: baseStyle, ...base} = baseProps;
  const composed = React.useMemo(
    () => ({
      ref: (node: React.ComponentRef<typeof ScrollView> | null) => {
        source?.scrollViewRef(node);
        assignRef(callerRef, node);
        assignRef(inspectRef as React.Ref<unknown> | undefined, node);
      },
      onLayout: (event: LayoutChangeEvent) => {
        source?.boundsProps.onLayout(event);
        callerLayout?.(event);
      },
      onContentSizeChange: (width: number, height: number) => {
        source?.boundsProps.onContentSizeChange(width, height);
        callerContentSize?.(width, height);
      },
    }),
    [source, callerRef, inspectRef, callerLayout, callerContentSize],
  );
  const refresh = refreshControl ?? callerRefresh;
  const nativeID = callerNativeID ?? base.nativeID;
  const merged: ListScrollProps = {
    ...KEYBOARD_PERSIST_TAPS,
    ...caller,
    ...(isAndroid() ? ANDROID_NESTED : null),
    ...base,
    ...(nativeID !== undefined ? {nativeID} : null),
    accessibilityRole: 'list',
    ...(refresh !== undefined ? {refreshControl: refresh} : null),
    ...(callerStyle !== undefined ? {style: callerStyle} : null),
    ...composed,
  };
  const rows = (
    <Recycler
      {...(listRef !== undefined ? {ref: listRef} : null)}
      data={data}
      renderItem={drawRow}
      extraData={extraData}
      keyOf={keyOf}
      itemHeight={itemHeight}
      typeOf={itemType}
      estimatedItemHeight={estimate}
      // Rows not measured yet sit at the measured rows' mean height (a fast fling drew 61 dp rows at the 48 dp
      // touch-target estimate for a frame: overlapping rows on Android; iOS draws ahead at the same guess).
      estimateFromMeasured
      numColumns={numColumns}
      draw={draw}
      reuseRows={hasRowReuse}
      // Slots keep their child places on both platforms (no native view moves on recycle): VoiceOver and TalkBack order
      // rows by their frames (Android sorts a view's accessibility children by location), and a moved view loses
      // TalkBack's focus (Android clears it from a removed view), so a recycle at a page scroll sent TalkBack back to the
      // top of the screen (Labs › Performance, build 145; internal/recycler slotOrder).
      slotOrder="stable"
      screenReader={assistive}
      // Android: TalkBack's page scroll moves the scroller by its whole height, under the screen's drawn chrome (the
      // content padding); the engine backs it off by that padding so the next row rests in view (internal/recycler).
      pagesClearPadding={isAndroid()}
      focusHost={setAccessibilityFocus}
      header={
        header !== undefined && header !== null && header !== false
          ? rowStop(header)
          : header
      }
      onEndReached={onEndReached}
      onFirstRows={onFirstRows}
      sizing={sizeToContent ? 'content' : 'fill'}
      // Children mode behaves as the FlatList it replaces: an insert at the top shows the new row (no position hold).
      holdVisibleRows={sizeToContent ? false : undefined}
      // Children mode on iOS draws ahead in batches: keyed rows remount their content per recycle, and one recycle per
      // frame cost scroll frame p50 0.73 ms vs FlatList's 0.58; batched it is 0.25 ms with p99 equal to FlatList's
      // (1.84 vs 1.86; iOS 26.2 simulator). Android stays unbatched (not slower than FlatList there).
      batchScrollUpdates={sizeToContent && isIOS()}
      style={[sizeToContent ? null : s.root, style, baseStyle]}
      scrollProps={merged}
    />
  );
  // Data mode: the List's own scroller is the chrome scroll source of what it holds (its header's windowed content).
  return (
    <RowCountContext.Provider value={data.length}>
      {source !== undefined ? (
        <ChromeScrollProvider source={source}>{rows}</ChromeScrollProvider>
      ) : (
        rows
      )}
    </RowCountContext.Provider>
  );
}
