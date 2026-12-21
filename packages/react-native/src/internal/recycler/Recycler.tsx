// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/recycler/Recycler.tsx
 * @input data + renderItem (+ keyOf, typeOf, extraData), row sizing (one exact itemHeight, an exact height per
 *   row, or measured rows with an estimate), numColumns, the draw policy, row reuse, sticky rows, anchoring (start or end), an initial index, a
 *   header and footer, start/end reached callbacks, the scroll view's own props
 * @output One vertical ScrollView whose content holds only the live rows (the visible rows plus a draw distance that
 *   leans in the direction of travel), each in a recycled slot placed at its row's offset; an imperative handle
 *   (scrollToIndex, scrollToOffset, scrollToEnd)
 * @position The internal recycling engine behind the library's long collections (List's data mode first; TreeList,
 *   CommandPaletteList and ChatMessageList next). Not public API: components keep their own props and pick defaults.
 *   Imports only React and React Native, so benchmark screens use the same file.
 *
 * How it stays cheap (the costs measured on the 100-row todo and 1,000-row scroll screens):
 *   - Mounted rows: at rest the visible rows plus a viewport each way (at least 900 pt by default), so a fling from rest
 *     never outruns its first window tick; while scrolling, 0.25 s of travel ahead (at most two viewports) and a little behind. A row that leaves the window gives its slot (React subtree + native
 *     views) to the row that enters, so scrolling re-renders one slot per row instead of mounting one.
 *   - Rows are memoised per slot on their items, index, renderItem and extraData: a one-row data change renders one row.
 *   - Off-screen rows wait: when the data changes, rows in the draw distance but not on screen keep their last render
 *     for one frame and are refreshed in a follow-up render, so the input frame pays for the visible rows only (as
 *     UIKit reconfigures only visible cells). A scroll that reaches a waiting row refreshes it in the same render.
 *   - No motion in JS: the scroll is the platform's; JS only places a slot when it changes rows. Sticky rows follow the
 *     scroll through a native-driver interpolation of the scroll offset (UI thread).
 *   - Assistive technology reads live rows in row order. Screen readers order siblings by their frames; with
 *     `slotOrder` `row` the views are in row order too. While a screen reader runs, the row it focused keeps its slot
 *     through the page scroll it makes at the edge.
 *   - Parked slots are off screen and inert (InertView). They are hidden from assistive technology and take no touch.
 *     On Android they take no keyboard focus, and a focus search from a live row, the header or the footer passes over
 *     them.
 */
import React from 'react';
import {
  Animated,
  Dimensions,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {
  drawDistance,
  EMPTY_EXTENT,
  inExtent,
  keepDistance,
  keepDrawn,
  limitGrowth,
  liveExtent,
  prefixOffsets,
  rowsBetween,
  screenReaderDistance,
  stickyAt,
  stickyRange,
  type DrawDistance,
  type DrawPolicy,
  type RowExtent,
} from './geometry';
import {SlotPool, type LiveRow, type Slot} from './pool';
import {
  sidePadding,
  splitContentPadding,
  type SideInsets,
} from './contentPadding';
import {isIOS} from '../../platform/constants';
import {InertView} from '../../../platform/src/focus/InertView';

export interface RecyclerHandle {
  /** Scrolls so row `index`'s item sits at `viewPosition` (0 top, 0.5 middle, 1 bottom) of the viewport. */
  scrollToIndex(params: {
    index: number;
    animated?: boolean;
    viewPosition?: number;
  }): void;
  scrollToOffset(params: {offset: number; animated?: boolean}): void;
  scrollToEnd(params?: {animated?: boolean}): void;
}

export interface RecyclerProps<T> {
  data: ReadonlyArray<T>;
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Compared, never read: a change draws every row again (FlatList's extraData). */
  extraData?: unknown;
  /** A stable key per item (default: the index). */
  keyOf?: ((item: T, index: number) => string) | undefined;
  /** An item's type: slots are reused only between rows of the same type (default: one type). */
  typeOf?: ((item: T, index: number) => string) | undefined;
  /**
   * Row heights with no measuring: one number for every row, or a function that gives each row its exact height (with
   * `numColumns`, the row's first item decides). A function result that is not a finite number of at least 0 measures
   * that row instead; a development warning says so once per list.
   */
  itemHeight?: number | ((item: T, index: number) => number) | undefined;
  /** First guess for an unmeasured row (default 44). */
  estimatedItemHeight?: number | undefined;
  /**
   * Place a row not measured yet at the mean of the measured rows (the estimate only until the first row is measured).
   * Without it, rows taller than the estimate that a fast scroll draws ahead overlap at the estimate's pitch for a frame
   * until they are measured (Android: 61 dp rows drawn at 48 dp). Default false.
   */
  estimateFromMeasured?: boolean | undefined;
  numColumns?: number | undefined;
  draw?: DrawPolicy | undefined;
  /** Keep a slot's row component across items (default false: the row content is keyed by its item). */
  reuseRows?: boolean | undefined;
  /** Refresh off-screen rows one frame after a data change (default true). */
  deferOffscreenUpdates?: boolean | undefined;
  /** Rows (item indices with one column) that pin to the top while their section scrolls. Sorted ascending. */
  stickyIndices?: readonly number[] | undefined;
  /** `end`: open at the last row and keep the visible rows in place when rows are added above (a transcript). */
  anchor?: 'start' | 'end' | undefined;
  /** Opens with this row at the top (ignored with anchor `end`). */
  initialIndex?: number | undefined;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  onEndReached?: (() => void) | undefined;
  onStartReached?: (() => void) | undefined;
  /**
   * Child order of the slot views: `stable` (by slot, so a recycled slot keeps its place and only its props change: no
   * native view moves) or `row` (row order: a recycled slot moves to its new row's place; default). Screen readers order
   * siblings by their frames on both platforms (VoiceOver; Android's ViewGroup.addChildrenForAccessibility sorts children
   * by location), so List passes `stable` everywhere: in `row` order a recycle that sends rows from the top to the bottom
   * moves every slot that stays (React Native's differ removes and re-inserts each), and Android clears accessibility
   * focus from a view it removes (ViewGroup.removeViewInternal), so TalkBack would lose the focused row and start over at the
   * top of the screen. The engine reads no platform itself, so benchmark screens use this
   * file unchanged.
   */
  slotOrder?: 'stable' | 'row' | undefined;
  /**
   * Batch window updates while scrolling: render only when the drawn rows ahead of the viewport fall under half the
   * draw distance, then draw the whole distance (fewer, larger commits; FlatList batches the same way). Default false.
   */
  batchScrollUpdates?: boolean | undefined;
  /**
   * Assistive technology is running (the component reads it: List passes useAssistiveTechnologyEnabled): no row waits
   * off screen (every live row is drawn in its frame), a viewport stays drawn on both sides while moving (the focused row
   * keeps its slot through a screen reader's page scroll: geometry's screenReaderDistance), and a jump hands focus to
   * the row it lands on via `focusHost`.
   */
  screenReader?: boolean | undefined;
  /**
   * A screen reader's page scroll clears the content padding (List passes it on Android). TalkBack's linear navigation
   * scrolls a page when it passes the last row on screen (ACTION_SCROLL_FORWARD / BACKWARD), and React Native's
   * ScrollView pages by its whole height: it does not know that the content padding is drawn chrome (a screen's top bar
   * and status bar, a tab bar). The row after the last one on screen then comes to rest under the status bar, TalkBack
   * drops the focus it has just given it and starts over at the top of the screen (the screen title), and that row
   * is never read. With this on and a screen reader running, a scroll that no touch
   * drives and the engine did not issue, and that moves exactly one viewport, is backed off by the padding it ran
   * under the moment it ends (forward: the top padding; backward: the bottom one), so the next row rests below the
   * top chrome (above the bottom chrome), as a native list pages by its height minus its padding.
   */
  pagesClearPadding?: boolean | undefined;
  /** Moves screen-reader focus to a slot's host view (List passes setAccessibilityFocus). */
  focusHost?: ((host: never) => void) | undefined;
  /** Parked slots kept per type for reuse (default: a viewport of rows, at least 4). */
  keepParked?: number | undefined;
  /**
   * The scroll view's own props (style, accessibility, refreshControl, testID…). Its `ref` gets the scroll view beside
   * the engine's own; `onScroll`, `onLayout`, `onScrollBeginDrag`, `onScrollEndDrag`, `onMomentumScrollBegin` and
   * `onMomentumScrollEnd` run beside the engine's.
   * `contentContainerStyle`'s numeric padding is laid out by the engine (contentPadding.ts): the top before the header
   * and the rows, the bottom after the last row (both in the content height), the sides as every slot's and the
   * header's insets; its other keys stay on the content container.
   */
  scrollProps?:
    | (ScrollViewProps & {
        ref?: React.Ref<React.ComponentRef<typeof ScrollView>> | undefined;
      })
    | undefined;
  /**
   * `fill` (default): the scroll view fills its parent (`flex: 1`; the parent must be bounded). `content`: sized as a
   * plain ScrollView — it grows to its content and shrinks to a bounded parent, so a short list in an unbounded parent
   * keeps its height (List's children mode, as the FlatList it replaces).
   */
  sizing?: 'fill' | 'content' | undefined;
  /**
   * Keep the visible rows in place when rows above them are added, removed or measured (the scroll view's
   * maintainVisibleContentPosition). Default: with anchor `end` or measured rows. List's children mode turns it off, as
   * the FlatList it replaces: an insert at the top of a list scrolled to the top shows the new row (UITableView too).
   */
  holdVisibleRows?: boolean | undefined;
  style?: StyleProp<ViewStyle>;
  /** Called with the row count once the first rows laid out (performance marks). */
  onFirstRows?: ((rows: number) => void) | undefined;
  /** Diagnostics: each render's live rows, slots created/recycled and the pool size. */
  onWindow?:
    | ((info: {
        first: number;
        last: number;
        live: number;
        parked: number;
        created: number;
        recycled: number;
        deferred: number;
      }) => void)
    | undefined;
}

const PARKED_TOP = -1e6;
const DEFAULT_ESTIMATE = 44;
const DEFAULT_KEEP_PARKED = 4;
const REST_AFTER_MS = 120;
/**
 * A row closer than this to the viewport (a tenth of it, at least one 44 pt row) is never left waiting after a data
 * change: a scroll that starts in that frame cannot bring a waiting row into view before its refresh lands.
 */
const REVEAL_MARGIN_VIEWPORTS = 0.1;
const REVEAL_MARGIN_MIN = 44;
/** Velocity is measured over at least one 60 Hz frame and clamped (points per second). */
const MIN_EVENT_GAP_MS = 16;
const MAX_VELOCITY = 8000;
/** A scroll event against the measured direction faster than this is a reversal: velocity restarts from it. */
const REVERSAL_MIN_VELOCITY = 100;
/**
 * The maintainVisibleContentPosition anchor's base offset (a power of two: exact in float layout). It lies below any
 * content offset a list reaches, so the native search for the first visible child, which starts at the anchor, always
 * takes the anchor. Its own offset moves only by how far the rows near the viewport move, never when slots recycle.
 */
const ANCHOR_BASE = 2 ** 21;
/** An Android jump no scroll event has shown landed is sent (again) as a command after this long. */
const LANDING_MS = 300;

const styles = StyleSheet.create({
  fill: {flex: 1},
  slot: {position: 'absolute', left: 0, right: 0},
  grid: {flexDirection: 'row'},
  cell: {flex: 1},
  sticky: {zIndex: 1},
});

/** What a slot last rendered: kept as is while a row waits off screen. */
interface Shown<T> {
  readonly items: readonly T[];
  readonly first: number;
  readonly renderItem: (item: T, index: number) => React.ReactNode;
  readonly extraData: unknown;
  readonly contentKey: string;
}

interface SlotViewProps<T> {
  top: number;
  height: number | undefined;
  parked: boolean;
  columns: number;
  shown: Shown<T>;
  onLayout: ((event: LayoutChangeEvent) => void) | undefined;
  /** Sticky pin [from, to] in content offsets, or null. */
  pin: {from: number; to: number} | null;
  scrollValue: Animated.Value | null;
  /** The slot's host view (stable per slot), for moving accessibility focus after a jump. */
  hostRef: ((instance: unknown) => void) | undefined;
  /** The content padding's side edges (the same object while they stay), or null. */
  side: SideInsets | null;
}

function RowContent<T>({
  items,
  first,
  renderItem,
  columns,
}: {
  items: readonly T[];
  first: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  columns: number;
}): React.JSX.Element {
  if (columns <= 1) {
    return <>{items.length > 0 ? renderItem(items[0] as T, first) : null}</>;
  }
  return (
    <View style={styles.grid}>
      {Array.from({length: columns}, (_, column) => (
        <View key={column} style={styles.cell}>
          {column < items.length
            ? renderItem(items[column] as T, first + column)
            : null}
        </View>
      ))}
    </View>
  );
}

const sameItems = (x: readonly unknown[], y: readonly unknown[]) =>
  x === y || (x.length === y.length && x.every((item, at) => item === y[at]));
const sameShown = <T,>(x: Shown<T>, y: Shown<T>) =>
  x === y ||
  (x.first === y.first &&
    x.renderItem === y.renderItem &&
    x.extraData === y.extraData &&
    x.contentKey === y.contentKey &&
    sameItems(x.items, y.items));

/** The row inside a slot: drawn again only when what it shows changes (not when the slot moves). */
const MemoRow = React.memo(
  function MemoRowView<T>({
    shown,
    columns,
  }: {
    shown: Shown<T>;
    columns: number;
  }) {
    return (
      <RowContent
        items={shown.items}
        first={shown.first}
        renderItem={shown.renderItem}
        columns={columns}
      />
    );
  },
  (x, y) => x.columns === y.columns && sameShown(x.shown, y.shown),
) as <T>(props: {shown: Shown<T>; columns: number}) => React.JSX.Element;

function SlotViewInner<T>({
  top,
  height,
  parked,
  columns,
  shown,
  onLayout,
  pin,
  scrollValue,
  hostRef,
  side,
}: SlotViewProps<T>): React.JSX.Element {
  const translate = React.useMemo(
    () =>
      pin !== null && scrollValue !== null
        ? scrollValue.interpolate({
            inputRange: [pin.from, Math.max(pin.from + 1, pin.to)],
            outputRange: [0, Math.max(1, pin.to - pin.from)],
            extrapolate: 'clamp',
          })
        : null,
    [pin, scrollValue],
  );
  const style: StyleProp<ViewStyle> = [
    styles.slot,
    side,
    {top: parked ? PARKED_TOP : top},
    height !== undefined ? {height} : null,
  ];
  const content = (
    <MemoRow key={shown.contentKey} shown={shown} columns={columns} />
  );
  const hidden = parked
    ? {
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : null;
  if (translate !== null && pin !== null && !parked) {
    // Keyed by its pin: a slot reused for another sticky row mounts a fresh native-driven view (Fabric kept the old
    // interpolation on a reused Animated.View: the header drew at the previous section's pushed-out offset).
    return (
      <Animated.View
        key={`pin-${pin.from}-${pin.to}`}
        ref={hostRef}
        style={[style, styles.sticky, {transform: [{translateY: translate}]}]}
        onLayout={onLayout}
        {...hidden}>
        {content}
      </Animated.View>
    );
  }
  // Android's focus search ignores position and the accessibility tree. Inert keeps a parked row's controls out of it.
  return (
    <InertView
      ref={parked ? undefined : hostRef}
      style={style}
      onLayout={parked ? undefined : onLayout}
      inert={parked}>
      {content}
    </InertView>
  );
}

const SlotView = React.memo(
  SlotViewInner,
  (x, y) =>
    x.top === y.top &&
    x.height === y.height &&
    x.parked === y.parked &&
    x.hostRef === y.hostRef &&
    x.columns === y.columns &&
    x.onLayout === y.onLayout &&
    x.pin === y.pin &&
    x.scrollValue === y.scrollValue &&
    x.side === y.side &&
    sameShown(x.shown, y.shown),
) as <T>(props: SlotViewProps<T>) => React.JSX.Element;

function sameExtent(x: RowExtent, y: RowExtent): boolean {
  return x.first === y.first && x.last === y.last;
}

/** True when `outer` holds every row of `inner`. */
function covers(outer: RowExtent, inner: RowExtent): boolean {
  return (
    inner.last < inner.first ||
    (outer.first <= inner.first && outer.last >= inner.last)
  );
}

function RecyclerInner<T>(
  props: RecyclerProps<T>,
  ref: React.ForwardedRef<RecyclerHandle>,
): React.JSX.Element {
  const {
    data,
    renderItem,
    extraData,
    keyOf,
    typeOf,
    itemHeight,
    estimatedItemHeight,
    estimateFromMeasured = false,
    numColumns = 1,
    draw,
    reuseRows = false,
    deferOffscreenUpdates = true,
    stickyIndices,
    anchor = 'start',
    initialIndex,
    header,
    footer,
    onEndReached,
    onStartReached,
    keepParked: keepParkedProp,
    slotOrder = 'row',
    batchScrollUpdates = false,
    screenReader = false,
    pagesClearPadding = false,
    focusHost,
    scrollProps,
    sizing = 'fill',
    holdVisibleRows,
    style,
    onFirstRows,
    onWindow,
  } = props;
  const columns = Math.max(1, Math.floor(numColumns));
  const rowCount = Math.ceil(data.length / columns);
  const fixedHeight =
    typeof itemHeight === 'number' && itemHeight > 0 ? itemHeight : undefined;
  const isFixed = fixedHeight !== undefined;
  const heightOf = typeof itemHeight === 'function' ? itemHeight : undefined;
  const estimate =
    fixedHeight !== undefined
      ? fixedHeight
      : estimatedItemHeight !== undefined && estimatedItemHeight > 0
        ? estimatedItemHeight
        : DEFAULT_ESTIMATE;
  const stickyRows = React.useMemo(
    () =>
      (stickyIndices ?? [])
        .map(index => Math.floor(index / columns))
        .filter(
          (row, at, all) => row < rowCount && (at === 0 || row !== all[at - 1]),
        ),
    [stickyIndices, columns, rowCount],
  );
  const hasSticky = stickyRows.length > 0;

  const rowKey = React.useCallback(
    (row: number): string => {
      const first = row * columns;
      if (columns === 1) {
        return keyOf !== undefined
          ? keyOf(data[first] as T, first)
          : `i${first}`;
      }
      const parts: string[] = [];
      for (
        let index = first;
        index < Math.min(data.length, first + columns);
        index += 1
      ) {
        parts.push(
          keyOf !== undefined ? keyOf(data[index] as T, index) : `i${index}`,
        );
      }
      return parts.join('|');
    },
    [data, keyOf, columns],
  );
  const rowType = (row: number): string =>
    typeOf !== undefined ? typeOf(data[row * columns] as T, row * columns) : '';

  // Exact heights per row (`itemHeight` as a function): read once per data, columns and function; NaN marks a row whose
  // result was not a usable height, which is measured like any unsized row.
  const warnedHeight = React.useRef(false);
  const exact = React.useMemo(() => {
    if (heightOf === undefined) {
      return null;
    }
    const heights = new Float64Array(rowCount);
    let measuredRows = 0;
    for (let row = 0; row < rowCount; row += 1) {
      const first = row * columns;
      const height = heightOf(data[first] as T, first);
      if (
        typeof height === 'number' &&
        Number.isFinite(height) &&
        height >= 0
      ) {
        heights[row] = height;
        continue;
      }
      heights[row] = Number.NaN;
      measuredRows += 1;
      if (__DEV__ && !warnedHeight.current) {
        warnedHeight.current = true;
        console.warn(
          `Astryx: List itemHeight returned ${String(height)} for item ${first}; a row height must be a finite number of at least 0. That row is measured instead.`,
        );
      }
    }
    return {heights, measuredRows};
  }, [heightOf, data, columns, rowCount]);
  const exactHeight = (row: number): number | undefined => {
    if (exact === null) {
      return undefined;
    }
    const height = exact.heights[row];
    return height === undefined || Number.isNaN(height) ? undefined : height;
  };

  // Measured heights by row key (rows keep their height when the data moves them). Cleared when the text size
  // changes: rows not mounted would otherwise keep heights measured at the old size.
  const {fontScale} = useWindowDimensions();
  const measured = React.useRef(new Map<string, number>());
  const measuredScale = React.useRef(fontScale);
  if (measuredScale.current !== fontScale) {
    measuredScale.current = fontScale;
    measured.current.clear();
  }
  // The running mean of the measured heights (estimateFromMeasured): a row not measured yet is placed at it.
  const measuredTotal = React.useRef({sum: 0, count: 0});
  if (measured.current.size === 0) {
    measuredTotal.current = {sum: 0, count: 0};
  }
  const [measureVersion, setMeasureVersion] = React.useState(0);
  const measureFrame = React.useRef<number | null>(null);
  const guess =
    !isFixed && estimateFromMeasured && measuredTotal.current.count > 0
      ? measuredTotal.current.sum / measuredTotal.current.count
      : estimate;
  const offsets = React.useMemo(
    () =>
      prefixOffsets(rowCount, row =>
        isFixed
          ? estimate
          : (exactHeight(row) ?? measured.current.get(rowKey(row)) ?? guess),
      ),
    // measureVersion / fontScale: re-read the measured heights.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      rowCount,
      isFixed,
      estimate,
      exact,
      guess,
      rowKey,
      measureVersion,
      fontScale,
    ],
  );
  const total = offsets[rowCount] ?? 0;

  // Viewport and header: estimated from the window before the first layout so the first frame draws a full screen.
  const [viewport, setViewport] = React.useState(0);
  const viewportOrGuess =
    viewport > 0 ? viewport : Dimensions.get('window').height;
  const [measuredHeader, setHeaderHeight] = React.useState(0);
  // The content container's padding, laid out here (the container's height is set and the slots are absolute): the
  // top counts as part of the header's height, so every offset below that adds the header adds it too; the bottom is
  // added to the content height; the sides inset each slot, the header and the footer.
  const contentStyle = scrollProps?.contentContainerStyle;
  const padding = React.useMemo(
    () => splitContentPadding(contentStyle),
    [contentStyle],
  );
  const sideKey = `${padding.side.left}|${padding.side.right}|${padding.side.start}|${padding.side.end}`;
  const side = React.useMemo(
    () =>
      sideKey === 'undefined|undefined|undefined|undefined'
        ? null
        : padding.side, // eslint-disable-next-line react-hooks/exhaustive-deps -- one object while the side values stay (SlotView compares it by identity)
    [sideKey],
  );
  const headerHeight = padding.top + measuredHeader;
  const [footerHeight, setFooterHeight] = React.useState(0);
  const hasHeader = header !== undefined && header !== null && header !== false;
  const hasFooter = footer !== undefined && footer !== null && footer !== false;

  // Scroll state lives in refs: a scroll renders only when the rows it needs are not live.
  const initialY = React.useRef<number | null>(null);
  if (initialY.current === null) {
    initialY.current =
      anchor === 'end'
        ? Math.max(
            0,
            total +
              headerHeight +
              footerHeight +
              padding.bottom -
              viewportOrGuess,
          )
        : initialIndex !== undefined && initialIndex > 0
          ? (offsets[Math.min(rowCount, Math.floor(initialIndex / columns))] ??
              0) + headerHeight
          : 0;
  }
  const scrollY = React.useRef(initialY.current);
  const velocity = React.useRef(0);
  const lastEvent = React.useRef<{y: number; t: number} | null>(null);
  const restTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, setTick] = React.useState(0);
  const rerender = React.useCallback(() => setTick(tick => tick + 1), []);
  // A jump the handle issued, drawn in the render that follows it (`from`: the offset it leaves; `shiftBase`: the anchor
  // view's shift when it was issued), and the content height the native scroller last reported.
  const pendingScroll = React.useRef<{
    y: number;
    animated: boolean;
    focusRow: number;
    from: number;
    shiftBase: number;
  } | null>(null);
  const nativeContentHeight = React.useRef(-1);
  // An animated jump past the native end (Android), until the native content height reaches it.
  const pastNativeEnd = React.useRef<{y: number; animated: boolean} | null>(
    null,
  );
  // An Android jump until a scroll event shows the scroller at it (`viaAnchor`: landed by the anchor view's move;
  // `inReach`: the native content already reached the target when it was issued).
  const landing = React.useRef<{
    y: number;
    viaAnchor: boolean;
    inReach: boolean;
  } | null>(null);
  // The jump this render sends through the anchor view (read by the layout effect that sends jumps).
  const jumpViaAnchor = React.useRef<object | null>(null);

  // Content that shrank in this render far under the offset (a grid that gains columns, a filter that drops most rows):
  // the window would be drawn past the new end, an empty page, until the scroller's own correction reached the engine as
  // a scroll event. The rows at the new end are drawn in this render instead. On iOS the scroller is sent there with them
  // (UIScrollView keeps an offset past a shrunk content); Android's scroll view clamps itself as it lays the content out,
  // and a scroll command would run before the batch's mount items, so there the native clamp moves it.
  // Only when the content shrank (a bounce past the end never moves) and more than half a viewport is past the new end
  // (a scroller resting under a bottom inset, iOS's bars, stays where it is).
  const contentHeightNow = headerHeight + total + footerHeight + padding.bottom;
  const previousContentHeight = React.useRef(contentHeightNow);
  const shrank = contentHeightNow < previousContentHeight.current - 0.5;
  previousContentHeight.current = contentHeightNow;
  const contentEnd =
    Math.max(0, contentHeightNow - viewportOrGuess) +
    (scrollProps?.contentInset?.bottom ?? 0);
  const shrankTo = React.useRef<number | null>(null);
  // A shrink the native side has not reported yet (its clamp's scroll event): a jump until then goes as a command.
  const shrankUnseen = React.useRef(false);
  if (
    shrank &&
    viewport > 0 &&
    anchor !== 'end' &&
    scrollY.current > contentEnd + viewportOrGuess / 2
  ) {
    scrollY.current = contentEnd;
    shrankTo.current = contentEnd;
    shrankUnseen.current = true;
  }

  // The draw distance of the last render: growth per render is capped by `draw.maxGrowthViewports`.
  const lastDistance = React.useRef<DrawDistance | null>(null);
  const extentsAt = (y: number, v: number) => {
    const contentY = y - headerHeight;
    const visible = rowsBetween(offsets, contentY, contentY + viewportOrGuess);
    // Before the first layout only the rows the window can show are drawn (the first frame pays for no buffer).
    // A screen reader running: a viewport (at least the floor) stays drawn on both sides while moving, so the row it has
    // focused keeps its slot through the page scroll it makes at the edge (geometry: screenReaderDistance).
    const moving = drawDistance(viewportOrGuess, v, draw);
    const wanted =
      viewport > 0
        ? screenReader
          ? screenReaderDistance(moving, viewportOrGuess, draw)
          : moving
        : {before: 0, after: 0};
    const distance =
      viewport > 0
        ? limitGrowth(
            lastDistance.current,
            wanted,
            draw?.maxGrowthViewports !== undefined
              ? draw.maxGrowthViewports * viewportOrGuess
              : undefined,
          )
        : wanted;
    const live = liveExtent(offsets, contentY, viewportOrGuess, distance);
    return {visible, live, distance};
  };
  const rendered = React.useRef<RowExtent>(EMPTY_EXTENT);
  const {
    live: wanted,
    distance: renderedDistance,
    visible: visibleNow,
  } = extentsAt(scrollY.current, velocity.current);
  lastDistance.current = viewport > 0 ? renderedDistance : null;
  // While moving, rows already drawn behind the scroll stay drawn for 0.1 s of travel (at most the lead): a reversing
  // fling comes back to rows that are still there (they were recycled at once before, and a reversal outran the next
  // window tick).
  const live =
    viewport > 0
      ? keepDrawn(
          offsets,
          scrollY.current - headerHeight,
          viewportOrGuess,
          wanted,
          rendered.current,
          keepDistance(renderedDistance, velocity.current),
        )
      : wanted;
  const geometry = React.useRef({
    offsets,
    headerHeight,
    viewport: viewportOrGuess,
    rows: rowCount,
    extent: 0,
    padTop: 0,
    padBottom: 0,
  });
  geometry.current = {
    offsets,
    headerHeight,
    viewport: viewportOrGuess,
    rows: rowCount,
    extent: headerHeight + total + footerHeight + padding.bottom,
    padTop: padding.top,
    padBottom: padding.bottom,
  };
  const latest = React.useRef(extentsAt);
  latest.current = extentsAt;

  // Inputs that redraw rows: a change defers off-screen rows by a frame (deferOffscreenUpdates).
  const inputs = React.useRef<{
    data: ReadonlyArray<T>;
    renderItem: unknown;
    extraData: unknown;
  } | null>(null);
  const inputsChanged =
    inputs.current !== null &&
    (inputs.current.data !== data ||
      inputs.current.renderItem !== renderItem ||
      inputs.current.extraData !== extraData);
  inputs.current = {data, renderItem, extraData};

  // Keeping the visible rows in place (maintainVisibleContentPosition: measured rows, or an end anchor). The native
  // side remembers a VIEW (the first child at or past `minIndexForVisible` below the viewport's top) and, after a
  // mount, scrolls by how far that view moved. Any slot view can be that child, and a recycled slot moves to another
  // row: with stable slot order (iOS) the lowest slot id below the top, often a slot drawn ahead of the scroll; with row
  // order (Android) the row under the top edge, which a window tick that lands after a fast fling has moved on recycles
  // ahead. Either way the native side shifted the content offset by the whole recycle (iOS: jumps of 1,000 rows;
  // Android: a fling from row 126 jumped to row 1193, blank viewports on the way). So a dedicated anchor view
  // comes first in either order and moves only by how far the first visible row moved (rows measured, rows added above,
  // the header resized): never when slots recycle.
  // holdVisibleRows overrides the default (List's children mode passes false, as the FlatList it replaces).
  // Exact heights per row move nothing as rows draw (unless some row fell back to measuring), as one fixed height.
  const measuresRows = !isFixed && (exact === null || exact.measuredRows > 0);
  const holdsVisible = holdVisibleRows ?? (anchor === 'end' || measuresRows);
  const anchored = holdsVisible;
  // Android jumps through the anchor view too (a List given a scroll handle). Fabric on Android runs a view command
  // before the mount items of its batch, so a scrollTo past the end the native content has (a grid that drops columns
  // grows taller in the same render) stops at the old end, where no rows are drawn, until a later frame sends it again.
  // A command is not tied to the mount that draws the target rows either: it is queued when the layout effect sends
  // it, and the UI thread can run it a frame or more before that commit's mount items arrive (the JavaScript task that
  // sent it still running), scrolling the views drawn for the old offset to rows not drawn yet: a blank page until the
  // mount lands (a grid that gains columns mid-list, 3 to 4 frames on an emulator). maintainVisibleContentPosition
  // scrolls after the mount items of the batch that moves the anchor view, so every jump that moves (not animated)
  // moves the anchor view by the jump's distance in the render that draws the target rows, and the native side scrolls
  // by exactly that distance in that mount. Not after a shrink the native side has not reported (the native clamp to the new end comes
  // between, and the anchor's move would add to it): that jump goes as a command. The anchor moves for nothing else.
  const jumpAnchor = !isIOS() && ref !== null;
  const anchorRow = React.useRef<{
    key: string;
    index: number;
    top: number;
  } | null>(null);
  const anchorShift = React.useRef(0);
  const anchorGeneration = React.useRef(0);
  // How far this render moved the anchor to hold the visible rows (0 when nothing above them moved).
  let held = 0;
  if (anchored) {
    const heldRow = anchorRow.current;
    if (heldRow !== null) {
      let at =
        heldRow.index < rowCount && rowKey(heldRow.index) === heldRow.key
          ? heldRow.index
          : -1;
      if (at < 0 && inputsChanged) {
        for (let row = 0; row < rowCount; row += 1) {
          if (rowKey(row) === heldRow.key) {
            at = row;
            break;
          }
        }
      }
      if (at >= 0) {
        held = headerHeight + (offsets[at] ?? 0) - heldRow.top;
        anchorShift.current += held;
      }
    }
    const first = visibleNow.first;
    anchorRow.current =
      first <= visibleNow.last && first < rowCount
        ? {
            key: rowKey(first),
            index: first,
            top: headerHeight + (offsets[first] ?? 0),
          }
        : null;
  }
  const issued = pendingScroll.current;
  const pastNative =
    issued !== null &&
    issued.y > nativeContentHeight.current - viewportOrGuess + 0.5;
  const jumpThroughAnchor =
    jumpAnchor &&
    issued !== null &&
    !issued.animated &&
    nativeContentHeight.current >= 0 &&
    (pastNative ||
      (Math.abs(issued.y - issued.from) > 0.5 && !shrankUnseen.current));
  jumpViaAnchor.current = jumpThroughAnchor ? issued : null;
  if (jumpThroughAnchor) {
    // The whole distance from the offset the scroller has (any hold of the visible rows is part of it).
    anchorShift.current = issued.shiftBase + (issued.y - issued.from);
  } else if (
    jumpAnchor &&
    issued === null &&
    Math.abs(held) < 0.5 &&
    Math.abs(anchorShift.current) > ANCHOR_BASE / 2
  ) {
    // Jumps add up (a list scrolled far down and jumped back to the top, again and again); well before the anchor could
    // reach the content, a fresh anchor view starts at the base (the native side measures the view it picked before the
    // batch, which keeps its frame once removed: nothing scrolls). Only in a render that moves the anchor for nothing
    // else: no jump, and, where it holds the visible rows, nothing to hold.
    anchorShift.current = 0;
    anchorGeneration.current += 1;
  }
  const refreshPending = React.useRef(false);

  // Slots: the sticky row that owns the top joins the live rows (it must stay mounted while pinned).
  const owner = hasSticky
    ? stickyAt(stickyRows, offsets, scrollY.current - headerHeight)
    : -1;
  const liveRows: LiveRow[] = [];
  if (owner >= 0 && owner < live.first) {
    liveRows.push({index: owner, key: rowKey(owner), type: rowType(owner)});
  }
  for (let row = live.first; row <= live.last; row += 1) {
    liveRows.push({index: row, key: rowKey(row), type: rowType(row)});
  }
  const pool = React.useRef<SlotPool | null>(null);
  if (pool.current === null) {
    pool.current = new SlotPool();
  }
  // Default: a viewport of rows stays parked, so a fling that widens the window, then settles, does not unmount and
  // mount slots again (the high-water mark of mounted rows is unchanged; UITableView keeps its reuse pool too).
  const keepParked =
    keepParkedProp ??
    Math.max(
      DEFAULT_KEEP_PARKED,
      Math.ceil(viewportOrGuess / Math.max(1, estimate)),
    );
  // A data change with keyed content (no row reuse): rows that enter mount new slots and rows that leave unmount theirs,
  // so an app's layout animation for an insert, removal or move animates rows in place, as FlatList cells do. Scroll
  // renders (no input change) recycle.
  const assignment = pool.current.assign(
    liveRows,
    keepParked,
    reuseRows || !inputsChanged,
  );
  rendered.current = live;

  // One stable layout handler per slot, reading the slot's current row.
  const handlers = React.useRef(
    new Map<number, (event: LayoutChangeEvent) => void>(),
  );
  const handlerFor = (slot: Slot) => {
    let handler = handlers.current.get(slot.id);
    if (handler === undefined) {
      handler = (event: LayoutChangeEvent) => {
        if (slot.parked || slot.index < 0) {
          return;
        }
        const height = event.nativeEvent.layout.height;
        const previous = measured.current.get(slot.key);
        if (previous !== undefined && Math.abs(previous - height) < 0.5) {
          return;
        }
        measured.current.set(slot.key, height);
        measuredTotal.current = {
          sum: measuredTotal.current.sum + height - (previous ?? 0),
          count: measuredTotal.current.count + (previous === undefined ? 1 : 0),
        };
        if (measureFrame.current === null) {
          measureFrame.current = requestAnimationFrame(() => {
            measureFrame.current = null;
            setMeasureVersion(version => version + 1);
          });
        }
      };
      handlers.current.set(slot.id, handler);
    }
    return handler;
  };

  // Host views by slot, and the live slot of each row this render (moving accessibility focus after a jump).
  const hosts = React.useRef(new Map<number, unknown>());
  const hostRefs = React.useRef(new Map<number, (instance: unknown) => void>());
  const hostRefFor = (slot: Slot) => {
    let refFn = hostRefs.current.get(slot.id);
    if (refFn === undefined) {
      refFn = (instance: unknown) => {
        if (instance === null) {
          hosts.current.delete(slot.id);
        } else {
          hosts.current.set(slot.id, instance);
        }
      };
      hostRefs.current.set(slot.id, refFn);
    }
    return refFn;
  };
  const slotOfRow = React.useRef(new Map<number, number>());
  slotOfRow.current = new Map(
    assignment.live.map(slot => [slot.index, slot.id]),
  );
  const pins = React.useRef(new Map<number, {from: number; to: number}>());
  const pinFor = (row: number) => {
    const range = stickyRange(stickyRows, offsets, row);
    const from = range.from + headerHeight;
    const to = range.to + headerHeight;
    const previous = pins.current.get(row);
    if (
      previous !== undefined &&
      previous.from === from &&
      previous.to === to
    ) {
      return previous;
    }
    const next = {from, to};
    pins.current.set(row, next);
    return next;
  };
  const scrollValue = React.useRef<Animated.Value | null>(null);
  if (hasSticky && scrollValue.current === null) {
    scrollValue.current = new Animated.Value(scrollY.current);
  }

  let deferred = 0;
  const staleSlots = new Set<number>();
  const deferring = deferOffscreenUpdates && !screenReader;
  const atRest = restTimer.current === null && velocity.current === 0;
  const margin = Math.max(
    REVEAL_MARGIN_MIN,
    viewportOrGuess * REVEAL_MARGIN_VIEWPORTS,
  );
  const viewTop = scrollY.current - headerHeight;
  const beyondMargin = (row: number) =>
    (offsets[row] ?? 0) >= viewTop + viewportOrGuess + margin ||
    (offsets[row + 1] ?? 0) <= viewTop - margin;
  const shownFor = (slot: Slot): Shown<T> => {
    const first = slot.index * columns;
    const fresh: Shown<T> = {
      items: data.slice(first, first + columns),
      first,
      renderItem,
      extraData,
      contentKey: reuseRows ? `t${slot.type}` : slot.key,
    };
    const previous = slot.shown as Shown<T> | undefined;
    if (previous !== undefined && sameShown(previous, fresh)) {
      return previous;
    }
    // Off screen and still showing this row: keep its last render for a frame (refreshed below). Only at rest, and only
    // rows beyond the reveal margin, so a waiting row is never seen: a scroll that starts now reaches it only after its
    // refresh (and a scroll that does reach one renders at once). No row waits while a screen reader runs.
    if (
      deferring &&
      inputsChanged &&
      !refreshPending.current &&
      atRest &&
      previous !== undefined &&
      previous.contentKey === fresh.contentKey &&
      previous.first === fresh.first &&
      slot.index !== owner &&
      beyondMargin(slot.index)
    ) {
      deferred += 1;
      staleSlots.add(slot.id);
      return previous;
    }
    slot.shown = fresh;
    return fresh;
  };
  refreshPending.current = false;

  // Keyed content (no row reuse): a parked slot keeps its row mounted only while that row is still in the data (it may
  // scroll back); a row the data no longer holds is unmounted, as React unmounts a removed keyed child (its effects stop,
  // its state goes). The key set is built only when a parked slot needs it, once per data.
  const keySet = React.useRef<{
    data: ReadonlyArray<T>;
    keys: Set<string>;
  } | null>(null);
  const stillInData = (key: string): boolean => {
    if (keySet.current === null || keySet.current.data !== data) {
      const keys = new Set<string>();
      for (let row = 0; row < rowCount; row += 1) {
        keys.add(rowKey(row));
      }
      keySet.current = {data, keys};
    }
    return keySet.current.keys.has(key);
  };

  const slotViews: React.ReactNode[] = [];
  const ordered =
    slotOrder === 'stable'
      ? [...assignment.live, ...assignment.parked].sort((x, y) => x.id - y.id)
      : [...assignment.live, ...assignment.parked];
  for (const slot of ordered) {
    if (slot.parked) {
      if (
        !reuseRows &&
        slot.shown !== undefined &&
        (slot.shown as Shown<T>).items.length > 0 &&
        !stillInData(slot.key)
      ) {
        slot.shown = {
          items: [],
          first: -1,
          renderItem,
          extraData,
          contentKey: '',
        } satisfies Shown<T>;
      }
      slotViews.push(
        <SlotView<T>
          key={slot.id}
          top={PARKED_TOP}
          height={isFixed ? estimate : undefined}
          parked
          columns={columns}
          shown={slot.shown as Shown<T>}
          onLayout={undefined}
          pin={null}
          scrollValue={null}
          hostRef={undefined}
          side={side}
        />,
      );
      continue;
    }
    const isSticky = hasSticky && stickyRows.includes(slot.index);
    const shown = shownFor(slot);
    const rowHeight = isFixed ? estimate : exactHeight(slot.index);
    slotViews.push(
      <SlotView<T>
        key={slot.id}
        top={headerHeight + (offsets[slot.index] ?? 0)}
        height={rowHeight}
        parked={false}
        columns={columns}
        shown={shown}
        onLayout={rowHeight !== undefined ? undefined : handlerFor(slot)}
        pin={isSticky ? pinFor(slot.index) : null}
        scrollValue={isSticky ? scrollValue.current : null}
        hostRef={hostRefFor(slot)}
        side={side}
      />,
    );
  }

  // Rows waiting off screen this render: a scroll that brings one into view renders at once (it is never shown stale).
  const staleRows = React.useRef<number[]>([]);
  staleRows.current = assignment.live
    .filter(slot => staleSlots.has(slot.id))
    .map(slot => slot.index);

  // Follow-up render for rows that waited off screen.
  React.useEffect(() => {
    if (deferred === 0) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      refreshPending.current = true;
      rerender();
    });
    return () => cancelAnimationFrame(frame);
  });
  React.useEffect(
    () => () => {
      if (measureFrame.current !== null) {
        cancelAnimationFrame(measureFrame.current);
      }
      if (restTimer.current !== null) {
        clearTimeout(restTimer.current);
      }
    },
    [],
  );
  React.useEffect(() => {
    onWindow?.({
      first: live.first,
      last: live.last,
      live: assignment.live.length,
      parked: assignment.parked.length,
      created: assignment.created,
      recycled: assignment.recycled,
      deferred,
    });
  });

  // Start / end reached: once per data length.
  const endFiredAt = React.useRef(-1);
  const startFiredAt = React.useRef(-1);
  React.useEffect(() => {
    if (rowCount === 0 || viewport <= 0) {
      return;
    }
    if (
      onEndReached !== undefined &&
      live.last >= rowCount - 1 &&
      endFiredAt.current !== data.length
    ) {
      endFiredAt.current = data.length;
      onEndReached();
    }
    if (
      onStartReached !== undefined &&
      live.first === 0 &&
      startFiredAt.current !== data.length
    ) {
      startFiredAt.current = data.length;
      onStartReached();
    }
  }, [
    onEndReached,
    onStartReached,
    rowCount,
    live.first,
    live.last,
    data.length,
    viewport,
  ]);

  // Scrolling: compose the caller's onScroll; render only when the needed rows are not live, or (at rest) when the
  // window can shrink.
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  // The caller's ref gets the scroll view too (a screen's scroll target, a chrome scroll source's `scrollViewRef`).
  const callerRef = scrollProps?.ref;
  const setScrollRef = React.useCallback(
    (node: React.ComponentRef<typeof ScrollView> | null) => {
      scrollRef.current = node;
      if (typeof callerRef === 'function') {
        callerRef(node);
      } else if (callerRef != null) {
        (
          callerRef as React.MutableRefObject<React.ComponentRef<
            typeof ScrollView
          > | null>
        ).current = node;
      }
    },
    [callerRef],
  );
  const callerOnScroll = scrollProps?.onScroll;
  // A screen reader's page scroll (pagesClearPadding): where the current scroll run started, until when the scroll is a
  // touch's (a drag and its fling) or the engine's own, and whether the check runs.
  const pageStart = React.useRef<number | null>(null);
  const touchUntil = React.useRef(0);
  const ownUntil = React.useRef(0);
  const dragEnded = React.useRef(0);
  const pageCheck = React.useRef(false);
  pageCheck.current = pagesClearPadding && screenReader;
  const settle = React.useCallback(() => {
    restTimer.current = null;
    pageStart.current = null;
    velocity.current = 0;
    const next = latest.current(scrollY.current, 0).live;
    if (!sameExtent(next, rendered.current)) {
      rerender();
    }
  }, [rerender]);
  const onScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const t = Date.now();
      shrankUnseen.current = false;
      // An Android jump until the scroller is seen at it: an event from before it reached the scroller (the native clamp
      // of a content that shrank in the render before, or, for one the anchor view lands, any event while the native
      // content is still short of the target) leaves the window drawn at the target, so the rows the scroller is about
      // to show stay drawn. The event at the target ends it; one the anchor view landed elsewhere (the scroller had
      // moved on from where the jump left) sends the jump once from there. The jump is no travel: the velocity starts
      // again from the landing.
      const jump = landing.current;
      if (jump !== null) {
        if (Math.abs(y - jump.y) > 1) {
          const nativeHeight = event.nativeEvent.contentSize?.height;
          const mounted =
            nativeHeight === undefined ||
            nativeHeight + 0.5 >= jump.y + geometry.current.viewport;
          // A jump inside the content the native side had: its height cannot tell an event from before the mount (the
          // anchor's move still to come) from one after, so only the timer sends it again.
          if (jump.viaAnchor && !jump.inReach && mounted) {
            landing.current = null;
            lastEvent.current = null;
            velocity.current = 0;
            ownUntil.current = t + 250;
            scrollRef.current?.scrollTo?.({y: jump.y, animated: false});
          }
          callerOnScroll?.(event);
          return;
        }
        landing.current = null;
        lastEvent.current = null;
        velocity.current = 0;
      }
      const last = lastEvent.current;
      if (last !== null && t > last.t) {
        // Events can reach JS back to back (queued behind a render): measure over at least one frame and clamp, or a
        // 1 ms gap reads as a 40,000 pt/s fling and the window jumps to its widest (a batch of new slots, then parking).
        // Scroll events come every frame while the scroll moves: after a pause, the first one carries one frame of
        // travel (measured over the pause it read a 7,000 pt/s start as almost still, and the window leaned nowhere).
        const gap =
          t - last.t > REST_AFTER_MS
            ? MIN_EVENT_GAP_MS
            : Math.max(MIN_EVENT_GAP_MS, t - last.t);
        const instant = Math.max(
          -MAX_VELOCITY,
          Math.min(MAX_VELOCITY, ((y - last.y) * 1000) / gap),
        );
        const previous = velocity.current;
        // A reversal restarts the velocity (averaging across it read a 7,000 pt/s turn as rest for a frame and leaned the
        // draw distance the old way).
        const reversed =
          previous !== 0 &&
          Math.abs(instant) >= REVERSAL_MIN_VELOCITY &&
          Math.sign(instant) !== Math.sign(previous);
        velocity.current = reversed ? instant : previous * 0.5 + instant * 0.5;
      }
      lastEvent.current = {y, t};
      // A screen reader's page scroll that ran a whole viewport under the content padding: back it off by that padding
      // the moment it ends (see `pagesClearPadding`). The engine issues the correction, so its own event is skipped.
      if (
        pageCheck.current &&
        t >= touchUntil.current &&
        t >= ownUntil.current
      ) {
        // A run starts at the first event after a pause (or after a touch's or the engine's scroll), where it was at rest.
        if (
          pageStart.current === null ||
          last === null ||
          t - last.t > REST_AFTER_MS
        ) {
          pageStart.current = scrollY.current;
        }
        const g = geometry.current;
        const moved = y - pageStart.current;
        if (g.viewport > 0 && Math.abs(Math.abs(moved) - g.viewport) <= 1) {
          pageStart.current = null;
          const back = moved > 0 ? g.padTop : -g.padBottom;
          if (back !== 0) {
            const target = Math.max(
              0,
              Math.min(y - back, Math.max(0, g.extent - g.viewport)),
            );
            ownUntil.current = t + 250;
            scrollRef.current?.scrollTo?.({y: target, animated: false});
          }
        }
      } else {
        pageStart.current = null;
      }
      scrollY.current = y;
      const {
        visible: needVisible,
        live: needLive,
        distance,
      } = latest.current(y, velocity.current);
      let needed =
        !covers(rendered.current, needVisible) ||
        staleRows.current.some(row => inExtent(needVisible, row));
      if (!needed && !batchScrollUpdates) {
        needed = !covers(rendered.current, needLive);
      } else if (!needed) {
        // Batched: render when the rows drawn ahead (in the direction of travel) fall under half the draw distance.
        const g = geometry.current;
        const top = y - g.headerHeight;
        const drawn = rendered.current;
        if (velocity.current >= 0) {
          needed =
            drawn.last < g.rows - 1 &&
            (g.offsets[drawn.last + 1] ?? 0) - (top + g.viewport) <
              distance.after / 2;
        } else {
          needed =
            drawn.first > 0 &&
            top - (g.offsets[drawn.first] ?? 0) < distance.before / 2;
        }
      }
      // A window tick, not a position: the rows' places never change while scrolling (allow-listed move-handler-state).
      if (needed) {
        setTick(tick => tick + 1);
      }
      if (restTimer.current !== null) {
        clearTimeout(restTimer.current);
      }
      restTimer.current = setTimeout(settle, REST_AFTER_MS);
      callerOnScroll?.(event);
    },
    [callerOnScroll, settle, batchScrollUpdates],
  );
  const animatedOnScroll = React.useMemo(
    () =>
      hasSticky && scrollValue.current !== null
        ? Animated.event(
            [{nativeEvent: {contentOffset: {y: scrollValue.current}}}],
            {useNativeDriver: true, listener: onScroll},
          )
        : null,
    [hasSticky, onScroll],
  );

  // Anchored to the end: keep the last row in view while the reader is at the end (rows appended, rows measured).
  const atEnd = React.useRef(anchor === 'end');
  const contentHeight = headerHeight + total + footerHeight + padding.bottom;
  React.useLayoutEffect(() => {
    if (anchor !== 'end' || !atEnd.current || viewport <= 0) {
      return;
    }
    const y = Math.max(0, contentHeight - viewport);
    if (Math.abs(y - scrollY.current) > 0.5) {
      scrollY.current = y;
      ownUntil.current = Date.now() + 250;
      scrollRef.current?.scrollTo?.({y, animated: false});
      rerender();
    }
  }, [anchor, contentHeight, viewport, rerender]);
  const trackEnd = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (anchor !== 'end') {
        return;
      }
      const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
      atEnd.current =
        contentOffset.y + layoutMeasurement.height >= contentSize.height - 8;
    },
    [anchor],
  );

  // Imperative scrolling: the target rows are made live in the same render that issues the native scroll.
  const screenReaderOn = React.useRef(screenReader);
  screenReaderOn.current = screenReader;
  const focusHostRef = React.useRef(focusHost);
  focusHostRef.current = focusHost;
  React.useLayoutEffect(() => {
    const y = shrankTo.current;
    if (y === null) {
      return;
    }
    shrankTo.current = null;
    // A jump issued in the same render goes on its own (it sets its own target).
    if (pendingScroll.current !== null) {
      return;
    }
    scrollValue.current?.setValue(y);
    if (!isIOS()) {
      return;
    }
    ownUntil.current = Date.now() + 250;
    scrollRef.current?.scrollTo?.({y, animated: false});
  });
  // A jump past the end the native scroller has, on Android: one that the anchor view lands needs no command (a command
  // would run first, and the anchor's move would add to where it stopped); the scroll event that shows it there ends it.
  // Any other (an animated jump) stops at the old end as its command runs before the batch's mount items: the native
  // content height comes with onContentSizeChange, and the jump is sent again once that height reaches it, and on the
  // frame after.
  React.useLayoutEffect(() => {
    const pending = pendingScroll.current;
    if (pending === null) {
      return;
    }
    pendingScroll.current = null;
    shrankUnseen.current = false;
    ownUntil.current = Date.now() + (pending.animated ? 1000 : 250);
    const viaAnchor = jumpViaAnchor.current === pending;
    jumpViaAnchor.current = null;
    if (!viaAnchor) {
      scrollRef.current?.scrollTo?.({y: pending.y, animated: pending.animated});
    }
    const nativeEnd = nativeContentHeight.current - viewportOrGuess;
    pastNativeEnd.current =
      !isIOS() &&
      pending.animated &&
      nativeContentHeight.current >= 0 &&
      pending.y > nativeEnd + 0.5
        ? {y: pending.y, animated: true}
        : null;
    const inReach =
      nativeContentHeight.current >= 0 && pending.y <= nativeEnd + 0.5;
    landing.current =
      !isIOS() &&
      !pending.animated &&
      (viaAnchor || Math.abs(pending.y - pending.from) > 0.5)
        ? {y: pending.y, viaAnchor, inReach}
        : null;
    const sent = landing.current;
    // A command lands where it is sent: if no event shows it there in time, it is sent once more (a no-op if it did).
    // So does a jump the anchor view lands inside the content the native side has (its mount is long done by then); one
    // past the native end waits for the native content height (onContentSizeChange) instead.
    if (sent !== null && (!sent.viaAnchor || sent.inReach)) {
      setTimeout(() => {
        if (landing.current !== sent || touchUntil.current > Date.now()) {
          return;
        }
        landing.current = null;
        ownUntil.current = Date.now() + 250;
        scrollRef.current?.scrollTo?.({y: sent.y, animated: false});
      }, LANDING_MS);
    }
    // With a screen reader, a jump hands focus to the row it lands on: focus never stays on a row that left the window
    // (whose slot another row may now use), so nothing jumps to, or announces, another row's content.
    if (screenReaderOn.current && pending.focusRow >= 0) {
      const slotId = slotOfRow.current.get(pending.focusRow);
      const host = slotId !== undefined ? hosts.current.get(slotId) : undefined;
      if (host !== undefined) {
        focusHostRef.current?.(host as never);
      }
    }
  });
  const scrollToY = React.useCallback(
    (y: number, animated: boolean, focusRow?: number, aboveTop = false) => {
      // `aboveTop` (scrollToOffset on iOS): an offset above 0 is kept as given, since iOS rests a page's scroller at minus
      // its adjusted top inset (under the bars). Everything else, and every Android scroll, floors at 0.
      const top = aboveTop ? Math.min(0, y) : 0;
      const clamped = Math.max(
        top,
        Math.min(y, Math.max(0, contentHeight - viewportOrGuess)),
      );
      // Where the scroller is (a second jump before the render keeps the first one's start), and the anchor's shift.
      const earlier = pendingScroll.current;
      const from = earlier !== null ? earlier.from : scrollY.current;
      const shiftBase =
        earlier !== null ? earlier.shiftBase : anchorShift.current;
      if (!animated) {
        scrollY.current = clamped;
        // A jump sends no scroll event to the native-driven value (cloud check s1: no header pinned after a jump):
        // set it once so sticky pins start from the new offset.
        scrollValue.current?.setValue(clamped);
      }
      const contentY = clamped - headerHeight;
      pendingScroll.current = {
        y: clamped,
        animated,
        focusRow:
          focusRow ??
          rowsBetween(offsets, contentY, contentY + viewportOrGuess).first,
        from,
        shiftBase,
      };
      rerender();
    },
    [contentHeight, viewportOrGuess, rerender, headerHeight, offsets],
  );
  React.useImperativeHandle(
    ref,
    () => ({
      scrollToIndex: ({index, animated = false, viewPosition = 0}) => {
        const row = Math.max(
          0,
          Math.min(rowCount - 1, Math.floor(index / columns)),
        );
        const top = headerHeight + (offsets[row] ?? 0);
        const height = (offsets[row + 1] ?? 0) - (offsets[row] ?? 0);
        // Under a pinned section row the target sits just below it (UITableView's scroll-to-row with floating headers).
        const owner = hasSticky
          ? stickyAt(stickyRows, offsets, offsets[row] ?? 0)
          : -1;
        const pinned =
          owner >= 0 && owner !== row && viewPosition === 0
            ? (offsets[owner + 1] ?? 0) - (offsets[owner] ?? 0)
            : 0;
        scrollToY(
          top - pinned - viewPosition * (viewportOrGuess - height),
          animated,
          row,
        );
      },
      scrollToOffset: ({offset, animated = false}) =>
        scrollToY(offset, animated, undefined, isIOS()),
      scrollToEnd: ({animated = false} = {}) =>
        scrollToY(contentHeight, animated),
    }),
    [
      rowCount,
      columns,
      headerHeight,
      offsets,
      viewportOrGuess,
      contentHeight,
      scrollToY,
      hasSticky,
      stickyRows,
    ],
  );

  // Animated.ScrollView when sticky rows pin through the native scroll value, or when the caller's style holds Animated
  // values (a native-driven transform), so that style runs on the UI thread. It stays the same native scroll view.
  const animatedStyle =
    hasAnimatedValue(scrollProps?.style) || hasAnimatedValue(style);
  const ScrollComponent = (hasSticky || animatedStyle
    ? Animated.ScrollView
    : ScrollView) as unknown as typeof ScrollView;
  const composedOnScroll = (animatedOnScroll ??
    onScroll) as unknown as ScrollViewProps['onScroll'];
  const onMomentumScrollEnd = scrollProps?.onMomentumScrollEnd;
  return (
    <ScrollComponent
      {...scrollProps}
      ref={setScrollRef}
      style={[
        sizing === 'fill' ? styles.fill : null,
        style,
        scrollProps?.style,
      ]}
      contentOffset={
        initialY.current > 0
          ? {x: 0, y: initialY.current}
          : scrollProps?.contentOffset
      }
      scrollEventThrottle={16}
      onScroll={composedOnScroll}
      onContentSizeChange={(width: number, height: number) => {
        nativeContentHeight.current = height;
        const anchorJump = landing.current;
        if (
          anchorJump !== null &&
          anchorJump.viaAnchor &&
          height + 0.5 >= anchorJump.y + viewportOrGuess
        ) {
          // The anchor view's move scrolls in the mount that brings this height, and its scroll event ends the jump. If no
          // scroll event shows it by then, the jump is sent once (the mount is long done: the command cannot run first).
          setTimeout(() => {
            if (
              landing.current !== anchorJump ||
              touchUntil.current > Date.now()
            ) {
              return;
            }
            landing.current = null;
            ownUntil.current = Date.now() + 250;
            scrollRef.current?.scrollTo?.({y: anchorJump.y, animated: false});
          }, LANDING_MS);
        }
        const jump = pastNativeEnd.current;
        if (jump !== null && height + 0.5 >= jump.y + viewportOrGuess) {
          pastNativeEnd.current = null;
          ownUntil.current = Date.now() + (jump.animated ? 1000 : 250);
          scrollRef.current?.scrollTo?.({y: jump.y, animated: jump.animated});
          // The layout event that reports the height can reach JavaScript before the native view takes it (it is sent
          // from the commit, ahead of its mount items): sent once more on the next frame, when the new height is mounted.
          requestAnimationFrame(() => {
            if (
              pastNativeEnd.current === null &&
              touchUntil.current <= Date.now()
            ) {
              scrollRef.current?.scrollTo?.({
                y: jump.y,
                animated: jump.animated,
              });
            }
          });
        }
        scrollProps?.onContentSizeChange?.(width, height);
      }}
      onScrollBeginDrag={event => {
        // A touch drives the scroll (a drag, then its fling): no page scroll of a screen reader's, and no jump sent again.
        touchUntil.current = Number.POSITIVE_INFINITY;
        pastNativeEnd.current = null;
        landing.current = null;
        scrollProps?.onScrollBeginDrag?.(event);
      }}
      onMomentumScrollBegin={event => {
        if (Date.now() - dragEnded.current < 300) {
          touchUntil.current = Number.POSITIVE_INFINITY;
        }
        scrollProps?.onMomentumScrollBegin?.(event);
      }}
      onScrollEndDrag={event => {
        dragEnded.current = Date.now();
        touchUntil.current = dragEnded.current + 300;
        trackEnd(event);
        scrollProps?.onScrollEndDrag?.(event);
      }}
      onMomentumScrollEnd={event => {
        if (touchUntil.current === Number.POSITIVE_INFINITY) {
          touchUntil.current = Date.now() + 100;
        }
        trackEnd(event);
        onMomentumScrollEnd?.(event);
      }}
      {...(holdsVisible || jumpAnchor
        ? {maintainVisibleContentPosition: {minIndexForVisible: 0}}
        : null)}
      onLayout={(event: LayoutChangeEvent) => {
        const height = event.nativeEvent.layout.height;
        setViewport(previous =>
          Math.abs(previous - height) < 0.5 ? previous : height,
        );
        scrollProps?.onLayout?.(event);
      }}
      contentContainerStyle={[padding.rest, {height: contentHeight}]}>
      {anchored || jumpAnchor ? (
        <View
          key={`anchor-${anchorGeneration.current}`}
          collapsable={false}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.slot,
            {top: ANCHOR_BASE + anchorShift.current, height: 0},
          ]}
        />
      ) : null}
      {hasHeader ? (
        // Always this wrapper (the header keeps its place in the tree when the padding comes or goes): the padding's top
        // and sides; the inner view measures the header alone, again on every size change. An InertView that is never
        // inert: on Android a focus search from the header passes over a parked row, as from a live slot.
        <InertView
          inert={false}
          style={
            padding.top > 0 || side !== null
              ? [
                  {paddingTop: padding.top},
                  side !== null ? sidePadding(side) : null,
                ]
              : undefined
          }>
          <View
            onLayout={event => {
              const height = event.nativeEvent.layout.height;
              setHeaderHeight(previous =>
                Math.abs(previous - height) < 0.5 ? previous : height,
              );
            }}>
            {header}
          </View>
        </InertView>
      ) : null}
      {slotViews}
      {hasFooter ? (
        <InertView
          inert={false}
          style={[styles.slot, side, {top: headerHeight + total}]}
          onLayout={event => {
            const height = event.nativeEvent.layout.height;
            setFooterHeight(previous =>
              Math.abs(previous - height) < 0.5 ? previous : height,
            );
          }}>
          {footer}
        </InertView>
      ) : null}
      {onFirstRows !== undefined ? (
        <View
          style={[styles.slot, {top: 0, height: 0}]}
          onLayout={() => onFirstRows(rowCount)}
        />
      ) : null}
    </ScrollComponent>
  );
}

/**
 * True when a style (an object, an array or a nested array, transforms included) holds an Animated value. Animated
 * nodes are recognised by their `__getValue` method, as Animated's own props processing does.
 */
export function hasAnimatedValue(style: unknown, depth = 0): boolean {
  if (style === null || typeof style !== 'object' || depth > 8) {
    return false;
  }
  if (typeof (style as {__getValue?: unknown}).__getValue === 'function') {
    return true;
  }
  if (Array.isArray(style)) {
    return style.some(entry => hasAnimatedValue(entry, depth + 1));
  }
  for (const value of Object.values(style as Record<string, unknown>)) {
    if (hasAnimatedValue(value, depth + 1)) {
      return true;
    }
  }
  return false;
}

/** The internal recycling engine (see the file header). */
export const Recycler = React.forwardRef(RecyclerInner) as <T>(
  props: RecyclerProps<T> & {ref?: React.Ref<RecyclerHandle>},
) => React.JSX.Element;
