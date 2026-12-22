// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List — a vertical collection of ListItem rows with density, dividers, edge alignment and a header (core List).
 * @input children (ListItem rows), header, density, hasDividers, edge (core's legacy edgeCompensation="inline" sets
 *   edge="outset"); id/isHidden
 * @output the header, then the rows; role list on the root; every row is one screen-reader stop (B06's Item reads a row
 *   as one element, a control in a slot its own stop; an app's own row is framed as one TalkBack stop on Android), so the root keeps its list role with no container stop that reads every row (Android computes a
 *   role's missing label from its non-focusable descendants)
 * Data mode: `data` + `renderItem`
 *   draw one row per item through List's recycling engine when the List is its own scroller:
 *   only the rows near the viewport are mounted, in reused slot views; a row's own state starts fresh for each item
 *   unless `hasRowReuse` keeps its component across items. Inside an owner's ScrollView the items are drawn in flow
 *   (every item; a `numColumns` grid as wrapping equal cells, each keyed by its item).
 *   `scrollProps` (as CodeBlock's `scrollable` + `scrollProps`): the scroll-view props a screen gives
 *   its body scroller (the router's `useScreenScrollProps()` result fits), applied only while the data-mode List owns
 *   its scroller and ignored when it flows inside a parent's scroll (the scroll-ownership rule is unchanged; no mode
 *   flag). The List provides its own scroller as the chrome scroll source of what it holds, as CodeBlock's does.
 *   A `scrollProps.style` that holds Animated values (a native-driven scale and translate) renders the scroller as an
 *   Animated.ScrollView, so the style runs on the UI thread; it is still the screen's first native scroll view.
 *   `itemHeight` (one number or a function per item) places rows at exact offsets with no measuring; `itemType` keeps
 *   each kind of row in its own slots.
 * @position screens, cards and sections; `outset`/`bleed` reach into the padding the nearest container publishes
 *   through ContainerInsetContext (Section, Dialog, Drawer, BottomSheet; Card when it provides it)
 * RN/system control: the library's internal recycling engine (a ScrollView holding only the live
 *   rows) as its own vertical scroller, in children mode and data mode alike; a `View` in flow inside an owner's
 *   ScrollView, where a nested scroller cannot window; no system list view in RN core.
 * Composition: ListContext carries density, dividers, the separator inset and the row inline offset; PositionContext
 *   gives each row its index so it draws a divider above itself after the first.
 * Library additions (ahead of core 0.7.17): data mode (above), `density="table"` (Item's table rows) and `separatorInset` — where the
 *   dividers `hasDividers` draws run: `full` (core's divider across the row), `text` (at the row's text,
 *   past any start slot or ItemGlyph, to the trailing edge; logical, so it mirrors in RTL; UIKit's default inset),
 *   `content` (between the row's content edges: inset by the density's inline padding at both ends, from a leading
 *   glyph's edge to a trailing chevron's; symmetric, so the same in RTL; the doc site's pick for rows in a rounded
 *   group or card, where a one-sided text inset reads as a gap), `auto` (rows with a leading
 *   icon/glyph use iOS's text→trailing separator; rows without one get a symmetric inset at the text margin; per row, each
 *   row's line at its own bottom as UIKit's, so the upper row of a boundary decides; the default, plain and insetGrouped), or
 *   `none` (no hairline; the rows stay square in their group). Also `rowMinHeight`: the rows' minimum
 *   height at the default text size, grown with it, raised to the platform's minimum touch target (MIN_TOUCH_TARGET);
 *   it reaches each Item through RowMinHeightContext, as insetGrouped's iOS 52 pt does.
 * insetGrouped's page metrics and header/footer parts are public (useGroupedListMetrics,
 *   ListGroupedHeader, ListGroupedFooter); List reads that hook and draws those parts, so a grouped page that windows its
 *   own rows matches it. insetGrouped owns the page edge (don't pad its container horizontally); ListGroupedPage holds
 *   several groups on one scroll and applies the edge once.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, RowCountContext} from '../internal/composition';
import {ListContext} from './internal/context';
import {useListValue} from './internal/useListValue';
import {RecycledRows, type ListScrollProps} from './internal/RecycledRows';
import type {RecyclerHandle} from '../internal/recycler/Recycler';
import {createChromeScroll, type ChromeScroll} from '../platform/chromeScroll';
import {
  PositionedRow,
  RowList,
  useIsInVerticalScroller,
} from './internal/RowList';
import {rowStop} from './internal/rowStop';
import {
  ListRowGestureContext,
  ListRowRetiredContext,
  useReorderHold,
} from './internal/reorderHold';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../platform/performance/marks';
import type {PendingMeasure} from '../platform/performance/marks';
import type {ListSeparatorInset} from './internal/separator';
import type {ListCoreProps} from './List.contract';
import {useListStyles} from './List.styles';
import {lightnessStep} from '../internal/paint';
import {AUTO_EDGE_BELOW} from '../SearchField/internal/fill';
import {
  groupedBackground,
  separatorColor as separatorColorOf,
} from '../theme/contrast';
import {useAstryx} from '../theme/useAstryx';
import {isIOS, MIN_TOUCH_TARGET} from '../platform/constants';
import {Text} from '../Text/Text';
import {View} from 'react-native';
import {useGroupedListMetrics} from './groupedListMetrics';
import {GroupedFooterView, GroupedHeaderView} from './internal/groupedText';
import {useInspectable} from '../platform/inspect/InspectProvider';

/** Props this library adds to List's contract (not in core 0.7.17; recorded in List's gaps). */
export interface ListLibraryProps {
  /** Where the dividers `hasDividers` draws run: per row (`auto`, default — rows with a leading icon/glyph use iOS's text→trailing separator, rows without one a symmetric inset at the text margin, and each row's line is its own bottom line so the upper row of a boundary decides, as UIKit's), across the row (`full`), from the row's text (`text`), between the row's content edges (`content`), or no divider (`none`). */
  separatorInset?: ListSeparatorInset;
  /**
   * `insetGrouped` (iOS Settings' grouped list): the rows sit in a rounded, borderless grouped card (`groupedCard`) on the
   * screen's grouped page (paint the screen with `groupedBackground(a)`, theme/contrast: the token pair), the header and footer outside it on the rows' text
   * line as plain secondary words (iOS: the header in the body size, as iOS 26 Settings); on iOS the List insets itself
   * by the system layout margin from its container's edges (16 pt, 20 from 414 pt wide) and its rows are 52 pt at the default text size (place it full width); dividers default to `separatorInset="auto"`; the rows are square and
   * gapless and `edge` does not apply (the card owns the insets and corners). Default `plain`.
   * insetGrouped owns the page edge: don't pad its container horizontally. It already applies UIKit's layout margin on
   * iOS (16 pt on phones up to 402 pt wide, 20 from 414, as Settings), so a padded container puts the cards at 32 and the
   * text at 48 instead of 16 and 32. Put the groups in ListGroupedPage (one scroll; it pads the screen gutter only where the List adds none).
   */
  variant?: 'plain' | 'insetGrouped';
  /** Supporting words under the rows (a string is drawn as secondary supporting text; anything else as given). */
  footer?: React.ReactNode;
  /** The dividers' colour: the theme's separator (`auto`, default: borderEmphasized in dark) or the plain border in every mode (`border`). */
  separatorColor?: 'auto' | 'border';
  /**
   * The rows' minimum height in pt/dp at the default text size; each row grows it with the text size (Dynamic Type),
   * uncapped, and the whole row stays the tap target. A floor, never a fixed height: content taller than it grows the row.
   * A value under the platform's minimum touch target (44 pt iOS, 48 dp Android) is raised to it (a development warning
   * says so); to draw shorter rows leave it unset and pick a density. Unset: the density decides, and iOS `insetGrouped`
   * rows keep their 52 pt. For example, sheet rows of 50 pt with the table density's padding:
   * `<List density="table" rowMinHeight={50}>`.
   */
  rowMinHeight?: number;
}

/** Data mode (library addition): one row per item, drawn by `renderItem`, windowed and recycled when the List is its own scroller. */
export interface ListDataProps<T> {
  /** The items: one row each (one cell each with `numColumns`). With `renderItem`, List draws them in place of `children`. */
  data?: ReadonlyArray<T>;
  /**
   * Draws one item (usually a ListItem). A row is drawn again only when its item, index, this function's identity or
   * `extraData` changes (as React Native's FlatList): keep it stable (`useCallback`, or a function outside the
   * component), and when it reads state outside its arguments (a selection, an editing flag) change its identity with
   * that state (list the state in its `useCallback` deps), carry the state in the items, or pass it as `extraData`.
   */
  renderItem?: (item: T, index: number) => React.ReactNode;
  /** Anything the rows read beside their items (a selection, an editing flag): a change draws every row again, as FlatList's `extraData`. */
  extraData?: unknown;
  /** A stable key per item: a row's own state belongs to its item (default: the index). */
  keyOf?: (item: T, index: number) => string;
  /**
   * Row heights with no measuring, the fastest path: one number (every row's exact height in pt/dp), or a function that
   * gives each item's row its exact height (a section header row and a photo row of different heights; with
   * `numColumns`, a row's first item decides). Rows sit at exact offsets from the first frame: nothing is measured and
   * no estimate is corrected. A function result that is not a finite number of at least 0 measures that row instead (a
   * development warning says so once). Unset: rows are measured as they are drawn. Applies while the List is its own
   * scroller; inside a parent's ScrollView every row lays out in flow at its own height.
   */
  itemHeight?: number | ((item: T, index: number) => number);
  /**
   * The kind of row an item draws (`'header'`, `'photos'`): the List reuses a row's views only for another row of the
   * same kind, so a section header's views never become a photo row's (as RecyclerView's view types and UITableView's
   * reuse identifiers). With `numColumns`, a row's first item decides. Unset: every row is one kind. Applies while the
   * List is its own scroller.
   */
  itemType?: (item: T, index: number) => string;
  /** A first guess for a row's height before it is measured (default: the touch floor grown with the text size). */
  estimatedItemHeight?: number;
  /** Items per row: a grid of equal cells, windowed or (inside an owner's ScrollView) in flow. */
  numColumns?: number;
  /** How far ahead rows are drawn, in viewport heights above and below what is visible. Unset (default): adaptive — a viewport each way at rest (at least 900 pt; Android 1,200 pt), a quarter second of travel ahead while scrolling (at most two viewports; Android 0.35 s, three), so a fast fling from rest never outruns the drawn rows. */
  overscan?: number;
  /** Keep each row's component across items (React updates its props only): for rows with no state of their own. Default false: a row starts fresh for each item. */
  hasRowReuse?: boolean;
  /** Whether a refresh is running (the pull-to-refresh indicator shows). */
  isRefreshing?: boolean;
  /** Called when the person pulls to refresh; unset: no pull to refresh. */
  onRefresh?: () => void;
  /** Called once each time the end of the data comes within a viewport of being visible (load more). */
  onEndReached?: () => void;
  /**
   * When the List is its own scroller (data mode, not inside a parent ScrollView): the scroll-view props a screen gives
   * its body scroller (`contentInset`, `scrollIndicatorInsets`, `contentInsetAdjustmentBehavior`, `refreshControl`,
   * `contentContainerStyle`, `onScroll`, `onLayout` … and a ref to the scroll view; the router's
   * `useScreenScrollProps()` result fits, so a screen whose body is one List collapses its large title and minimizes its
   * tab bar with it). The List's own scroll handling runs beside the given `onScroll`, `onLayout`, `onScrollEndDrag`,
   * `onMomentumScrollEnd`, `onContentSizeChange` and ref, which all keep working; `contentContainerStyle`'s padding is
   * honoured (rows start below it and the last row ends above it; numbers only). The List's own `onRefresh` wins over a
   * given `refreshControl`, and on Android it keeps nested scrolling on. Ignored when the List flows inside a parent's
   * scroll (that scroller takes the screen's props), as CodeBlock's `scrollProps` without `scrollable`.
   * A `style` that holds Animated values (a native-driven `transform` such as a pinch's scale and translate) renders the
   * scroller as an Animated.ScrollView, so the style runs on the UI thread; it stays the screen's scroll view (a large
   * title still collapses with it). While the scale is not 1, iOS collapses the bar but keeps the large title in place of
   * the inline one (UIKit reads the scroller's transformed frame); at scale 1 the collapse is the usual one, so a pinch
   * that settles back to 1 leaves the title as UIKit draws it. The rows near the viewport are computed in unscaled content coordinates (a transform
   * changes neither the scroll offset nor the laid-out viewport), so the same rows are live at any scale. Keep the style
   * Animated for the scroller's life (an Animated value at 1 when idle): changing between a plain and an Animated style
   * mounts a new scroller.
   */
  scrollProps?: ListScrollProps;
  /**
   * The List's own scroller (data mode, not inside a parent ScrollView): `scrollToOffset`, `scrollToIndex` and
   * `scrollToEnd` draw the rows at the target in the same render that moves the scroll, so a jump never shows rows not
   * drawn yet (a grid that changes its column count and keeps the item under the fingers in place). Use it rather than
   * the scroll view's own `scrollTo`, which the List learns of only from the next scroll event. On iOS `scrollToOffset`
   * keeps an offset above 0 as given (a page's scroller rests under the bars at minus its adjusted top inset);
   * `scrollToIndex`, `scrollToEnd` and every Android scroll stop at the top.
   */
  ref?: React.Ref<ListHandle>;
}

/** The List's own scroller (data mode): scrolls that draw the target rows in the same render. */
export type ListHandle = RecyclerHandle;

/** `itemHeight` and `itemType` are typed per item by ListDataProps (the contract records them with an unknown item). */
export type ListProps<T = unknown> = Omit<
  ListCoreProps,
  'itemHeight' | 'itemType'
> &
  ListLibraryProps &
  ListDataProps<T> &
  RNBaseProps;

/** A header or footer: a string or number as plain secondary supporting words (sentence case, wrapping); anything else as given. */
function groupWords(node: React.ReactNode): React.ReactNode {
  return typeof node === 'string' || typeof node === 'number' ? (
    <Text type="supporting" color="secondary">
      {String(node)}
    </Text>
  ) : (
    node
  );
}

/** Children mode: a row is the child element itself, keyed by the element's key (the index otherwise). */
const elementRow = (row: React.ReactNode): React.ReactNode => row;
const elementKey = (row: React.ReactNode, index: number): string =>
  React.isValidElement(row) && row.key != null
    ? String(row.key)
    : `row-${index}`;

/** The row drawer of a List without `renderItem` (children mode never calls it). */
const noRow = (): React.ReactNode => null;

export function List<T = unknown>({
  children,
  header,
  density = 'balanced',
  hasDividers = false,
  edge,
  edgeCompensation,
  separatorInset: separatorInsetProp,
  variant = 'plain',
  footer,
  separatorColor = 'auto',
  rowMinHeight,
  data,
  renderItem,
  extraData,
  keyOf,
  itemHeight,
  itemType,
  estimatedItemHeight,
  numColumns,
  overscan,
  hasRowReuse,
  isRefreshing,
  onRefresh,
  onEndReached,
  scrollProps,
  ref,
  ...base
}: ListProps<T>): React.JSX.Element {
  useInspectable('List', base);
  const s = useListStyles();
  const a = useAstryx();
  const isInsetGrouped = variant === 'insetGrouped';
  // insetGrouped's page metrics (margin, text line, header/footer gaps): one source, shared with windowed grouped pages.
  const grouped = useGroupedListMetrics(density);
  // Dividers follow `auto` by default (plain and insetGrouped alike); an explicit inset wins.
  const separatorInset: ListSeparatorInset = separatorInsetProp ?? 'auto';
  // insetGrouped: the card owns the rows' insets and corners, so `edge` does not apply (the rows stay padded) and the rows
  // are square and gapless with or without dividers.
  const {value, resolvedEdge} = useListValue({
    density,
    hasDividers,
    edge: isInsetGrouped ? 'padded' : edge,
    edgeCompensation: isInsetGrouped ? undefined : edgeCompensation,
    separatorInset,
    separatorColor,
    isGrouped: isInsetGrouped,
    rowMinHeight,
  });
  React.useEffect(() => {
    if (
      __DEV__ &&
      rowMinHeight !== undefined &&
      Number.isFinite(rowMinHeight) &&
      rowMinHeight < MIN_TOUCH_TARGET
    ) {
      console.warn(
        `Astryx: List rowMinHeight ${rowMinHeight} is under the ${MIN_TOUCH_TARGET} minimum touch target; the rows use ${MIN_TOUCH_TARGET}. Leave rowMinHeight unset and pick a density for shorter rows.`,
      );
    }
  }, [rowMinHeight]);
  const isDataMode = data !== undefined && renderItem !== undefined;
  const inFlow = useIsInVerticalScroller();
  // Performance marks (platform/performance): the first render to the first rows laid out, once per mount; the
  // layout handlers exist only while that measure is pending (a List mounted while recording).
  const opening = React.useRef<PendingMeasure | null | undefined>(undefined);
  if (opening.current === undefined) {
    opening.current = beginMeasure(ASTRYX_PERFORMANCE_METRICS.listFirstRows, {
      component: 'List',
      mode: inFlow ? 'flow' : 'recycled',
    });
  }
  const onFirstRows = React.useCallback((rows: number) => {
    endMeasure(opening.current, {rows});
    opening.current = null;
  }, []);
  const firstRows = opening.current ? onFirstRows : undefined;
  if (!isDataMode) {
    checkSlotChildren('List', 'children', children, ['ListItem']);
  }
  const hasHeader = header !== undefined && header !== null && header !== false;
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  // insetGrouped: the header and footer on the rows' text line (the density's inline padding), plain secondary words
  // (the views ListGroupedHeader / ListGroupedFooter draw, the same parts a windowed grouped page draws; drawn directly so the List registers with the inspector as List alone).
  const headerView = !hasHeader ? undefined : isInsetGrouped ? (
    <GroupedHeaderView metrics={grouped}>{header}</GroupedHeaderView>
  ) : (
    <View style={s.header}>{header}</View>
  );
  const footerView = !hasFooter ? null : isInsetGrouped ? (
    <GroupedFooterView metrics={grouped}>{footer}</GroupedFooterView>
  ) : (
    <View style={s.footer}>{groupWords(footer)}</View>
  );
  const style = [s.root, resolvedEdge === 'flush' && s.clip];
  // Android and the web: the card's hairline frame only where its surface is faint on the page (SearchField's faint-fill rule), in the
  // dividers' colour.
  // iOS draws no frame around an inset-grouped card in either mode (Settings, a native reference app: in dark a dark-grey card on
  // black, dividers 32→370 on a 402 pt screen); Android and the web keep the hairline where the surface is faint on the
  // page, so the card still reads as a surface without iOS's grouped-background contrast.
  // Against the page a grouped screen paints (groupedBackground), which already separates the card on most themes.
  const framed =
    !isIOS() &&
    lightnessStep(a.tokens.color.backgroundSurface, groupedBackground(a)) <
      AUTO_EDGE_BELOW[a.mode];
  // A windowed list (its own scroller) fills its bounded parent, card included.
  const fills = isDataMode && !inFlow;
  const cardStyle = [
    s.card,
    fills && s.recycled.root,
    framed && [
      s.cardFrame,
      {
        borderColor:
          separatorColor === 'border' ? a.border() : separatorColorOf(a),
      },
    ],
  ];
  // Wrapped (an insetGrouped card, or a footer): the outer View takes the base props; the rows keep the list role.
  const isWrapped = isInsetGrouped || hasFooter;
  const rowBase = isWrapped ? {} : baseTargetProps(base);
  const rowHeader = isInsetGrouped ? undefined : headerView;
  const rowStyle = isWrapped ? null : style;
  const wrap = (rows: React.ReactElement): React.ReactElement =>
    !isWrapped ? (
      rows
    ) : isInsetGrouped ? (
      <View
        {...baseTargetProps(base)}
        style={[
          style,
          fills && s.recycled.root,
          grouped.marginHorizontal !== 0 && {
            marginHorizontal: grouped.marginHorizontal,
          },
        ]}>
        {headerView ?? null}
        <View style={cardStyle}>{rows}</View>
        {footerView}
      </View>
    ) : (
      <View
        {...baseTargetProps(base)}
        style={[style, fills && s.recycled.root]}>
        {rows}
        {footerView}
      </View>
    );
  const columns = Math.max(1, Math.floor(numColumns ?? 1));
  // Stable while `keyOf` is: the row collections memoise each row on its item, position and drawer.
  const itemKey = React.useCallback(
    (item: T, index: number) =>
      keyOf !== undefined ? keyOf(item, index) : `item-${index}`,
    [keyOf],
  );
  // While a row is mid-swipe on Android, a change of the rows' order waits for the swipe's end (internal/reorderHold).
  const hold = useReorderHold<unknown>(
    isDataMode ? data : React.Children.toArray(children),
    (isDataMode ? itemKey : elementKey) as (
      row: unknown,
      index: number,
    ) => string,
  );
  const heldData = hold.rows as ReadonlyArray<T>;
  const heldChildren = hold.rows as React.ReactNode[];
  // During a hold renderItem gets each row's index in the current data; a row that left the data keeps its last index
  // and is retired (its swipe actions do not fire). The caller's renderItem passes through unchanged otherwise.
  const holdIndexOf = hold.indexOf;
  const drawItem: (item: T, index: number) => React.ReactNode =
    renderItem === undefined
      ? noRow
      : holdIndexOf === null
        ? renderItem
        : (item: T, drawnIndex: number) => {
            const index = holdIndexOf(itemKey(item, drawnIndex));
            return index === undefined ? (
              <ListRowRetiredContext.Provider value>
                {renderItem(item, drawnIndex)}
              </ListRowRetiredContext.Provider>
            ) : (
              renderItem(item, index)
            );
          };
  // The List's own scroller's chrome scroll source (as CodeBlock's own scroller's): made once, while it owns its scroll.
  const ownSource = React.useRef<ChromeScroll | null>(null);
  if (isDataMode && !inFlow) {
    ownSource.current ??= createChromeScroll();
  }
  if (isDataMode && !inFlow) {
    return (
      <ListContext.Provider value={value}>
        <ListRowGestureContext.Provider value={hold.gestures}>
          {wrap(
            <RecycledRows
              data={heldData}
              renderItem={drawItem}
              extraData={extraData}
              keyOf={keyOf}
              itemHeight={itemHeight}
              itemType={itemType}
              estimatedItemHeight={estimatedItemHeight}
              numColumns={numColumns}
              overscan={overscan}
              hasRowReuse={hasRowReuse}
              header={rowHeader}
              isRefreshing={isRefreshing}
              onRefresh={onRefresh}
              onEndReached={onEndReached}
              baseProps={rowBase}
              style={rowStyle ?? s.root}
              onFirstRows={firstRows}
              scrollProps={scrollProps}
              source={ownSource.current!}
              listRef={ref}
            />,
          )}
        </ListRowGestureContext.Provider>
      </ListContext.Provider>
    );
  }
  return (
    <ListContext.Provider value={value}>
      <ListRowGestureContext.Provider value={hold.gestures}>
        {wrap(
          isDataMode && columns > 1 ? (
            // A grid in flow: one wrapping row of cells, each a direct child keyed by its item's key (keyOf, else the index),
            // so a cell's own state stays with its item when the data changes, even when the item moves to another row;
            // each cell keeps its item's position (index, count).
            <View
              {...rowBase}
              accessibilityRole="list"
              style={rowStyle ?? s.root}>
              {rowHeader !== undefined ? rowStop(rowHeader) : null}
              <RowCountContext.Provider value={heldData.length}>
                <View
                  style={s.recycled.wrapGrid}
                  onLayout={
                    firstRows ? () => firstRows(heldData.length) : undefined
                  }>
                  {heldData.map((item, index) => (
                    <View
                      key={itemKey(item, index)}
                      style={[
                        s.recycled.wrapCell,
                        {width: `${100 / columns}%`},
                      ]}>
                      <PositionedRow
                        row={item}
                        index={index}
                        renderRow={drawItem}
                        extraData={extraData}
                        hasRowStops
                      />
                    </View>
                  ))}
                </View>
              </RowCountContext.Provider>
            </View>
          ) : isDataMode ? (
            <RowList
              rows={heldData}
              keyOf={itemKey}
              renderRow={drawItem}
              extraData={extraData}
              header={rowHeader}
              baseProps={rowBase}
              role="list"
              style={rowStyle ?? s.root}
              onFirstRows={firstRows}
              hasRowStops
            />
          ) : inFlow ? (
            <RowList
              rows={heldChildren}
              keyOf={elementKey}
              renderRow={elementRow}
              header={rowHeader}
              baseProps={rowBase}
              role="list"
              style={rowStyle ?? s.root}
              onFirstRows={firstRows}
              hasRowStops
            />
          ) : (
            // Children mode as its own scroller: the same recycling engine as data mode, over the keyed children (each
            // child's content stays keyed by its element key; slots keep their child places on iOS), sized as a ScrollView.
            <RecycledRows
              data={heldChildren}
              renderItem={elementRow}
              keyOf={elementKey}
              header={rowHeader}
              baseProps={rowBase}
              style={rowStyle ?? s.root}
              onFirstRows={firstRows}
              sizeToContent
            />
          ),
        )}
      </ListRowGestureContext.Provider>
    </ListContext.Provider>
  );
}
