// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/RowList.tsx
 * @input Rows (already-built elements or data), a key per row, an optional header, the root's base props, role and style
 * @output One vertical collection: a React Native `FlatList` (virtualized) when the collection is its own vertical
 *   scroller, or a plain `View` with the rows in flow when it sits inside an owner's vertical `ScrollView`
 * @position Shared by List, TreeList (B14) so long collections window their rows with React Native's own list. A
 *   FlatList inside a vertical ScrollView would nest two same-orientation scrollers: React Native warns against it and
 *   windowing cannot work there, because the outer view does the scrolling. The owner's scroller is read from
 *   `ScrollView.Context` (React Native sets it for every ScrollView); a horizontal scroller does not count.
 */
import React from 'react';
import {FlatList, ScrollView, View} from 'react-native';
import type {
  ListRenderItemInfo,
  Role,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type {BaseTargetProps} from '../../internal/base';
import {
  PositionContext,
  RowCountContext,
  RowIndexContext,
} from '../../internal/composition';
import {KEYBOARD_PERSIST_TAPS} from '../../internal/scroll/keyboardTaps';
import {rowStop} from './rowStop';

type ScrollContextValue = {horizontal: boolean} | null;
const NO_SCROLLER = React.createContext<ScrollContextValue>(null);
/** React Native's own scroller context; the fallback only guards an environment that drops the static. */
const ScrollViewContext: React.Context<ScrollContextValue> =
  (ScrollView as unknown as {Context?: React.Context<ScrollContextValue>})
    .Context ?? NO_SCROLLER;

/** True inside an owner's vertical ScrollView (or FlatList): the rows then render in flow. */
export function useIsInVerticalScroller(): boolean {
  const scroller = React.useContext(ScrollViewContext);
  return scroller != null && !scroller.horizontal;
}

export interface RowListProps<T> {
  rows: readonly T[];
  keyOf: (row: T, index: number) => string;
  /** Draws one row; it gets its position (index, and the collection's count) either way. */
  renderRow: (row: T, index: number) => React.ReactNode;
  /** Anything the rows read beside their row objects: a change draws every row again (FlatList's `extraData`). */
  extraData?: unknown;
  header?: React.ReactNode;
  baseProps: BaseTargetProps;
  role: Role;
  style?: StyleProp<ViewStyle>;
  /** Called with the row count once the rows have laid out (List's `astryx.list.first-rows`); given only while measuring. */
  onFirstRows?: ((rows: number) => void) | undefined;
  /** Every row and the header one screen-reader stop (internal/rowStop: an app's own row framed on Android); List sets it. */
  hasRowStops?: boolean | undefined;
}

interface PositionedRowProps<T> {
  row: T;
  index: number;
  renderRow: (row: T, index: number) => React.ReactNode;
  /** Compared, never read: a change draws the row again. */
  extraData?: unknown;
  /** The row is one screen-reader stop (internal/rowStop). */
  hasRowStops?: boolean | undefined;
}

function PositionedRowView<T>({
  row,
  index,
  renderRow,
  hasRowStops = false,
}: PositionedRowProps<T>): React.JSX.Element {
  // The row's index for its parts (`useRowIndex()`; `useRowPosition()` adds the collection's RowCountContext); an owner
  // group's position does not reach into a row.
  return (
    <PositionContext.Provider value={null}>
      <RowIndexContext.Provider value={index}>
        {hasRowStops ? rowStop(renderRow(row, index)) : renderRow(row, index)}
      </RowIndexContext.Provider>
    </PositionContext.Provider>
  );
}

/**
 * One row of a collection with its position, memoised on its props: a render of the collection that keeps the row's
 * item, index, `renderRow` identity and `extraData` draws the row again neither here nor in its parts, and a row count
 * that changes (rows appended or removed) reaches only the parts that read it (`useRowPosition()`), through the
 * collection's `RowCountContext`. A `renderRow` the owner recreates each render (an inline arrow) still renders every
 * row, as FlatList's `renderItem` does; List and TreeList pass stable ones, and List's data mode passes the caller's
 * `renderItem` through unchanged. The other side of that rule holds too: a stable `renderRow` that reads state outside
 * its arguments is not drawn again when that state changes unless its identity or `extraData` changes (FlatList's
 * stale-closure rule), and a row object mutated in place is not drawn again. Every collection of rows wraps them in
 * `RowCountContext.Provider`.
 */
export const PositionedRow = React.memo(PositionedRowView) as <T>(
  props: PositionedRowProps<T>,
) => React.JSX.Element;

export function RowList<T>({
  rows,
  keyOf,
  renderRow,
  extraData,
  header,
  baseProps,
  role,
  style,
  onFirstRows,
  hasRowStops = false,
}: RowListProps<T>): React.JSX.Element {
  const inFlow = useIsInVerticalScroller();
  const count = rows.length;
  // Stable while `renderRow` and `extraData` are, so FlatList's pure cells skip rows that did not change.
  const renderItem = React.useCallback(
    ({item, index}: ListRenderItemInfo<T>) => (
      <PositionedRow
        row={item}
        index={index}
        renderRow={renderRow}
        extraData={extraData}
        hasRowStops={hasRowStops}
      />
    ),
    [renderRow, extraData, hasRowStops],
  );
  const hasHeader = header !== undefined && header !== null && header !== false;
  const headerNode = hasHeader && hasRowStops ? rowStop(header) : header;
  if (inFlow) {
    return (
      <RowCountContext.Provider value={count}>
        <View
          {...baseProps}
          role={role}
          style={[style, baseProps.style]}
          onLayout={onFirstRows ? () => onFirstRows(count) : undefined}>
          {hasHeader ? headerNode : null}
          {rows.map((row, index) => (
            <PositionedRow
              key={keyOf(row, index)}
              row={row}
              index={index}
              renderRow={renderRow}
              extraData={extraData}
              hasRowStops={hasRowStops}
            />
          ))}
        </View>
      </RowCountContext.Provider>
    );
  }
  return (
    <RowCountContext.Provider value={count}>
      <FlatList
        {...KEYBOARD_PERSIST_TAPS}
        {...baseProps}
        role={role}
        data={rows}
        keyExtractor={keyOf}
        renderItem={renderItem}
        {...(hasHeader ? {ListHeaderComponent: <>{headerNode}</>} : null)}
        {...(onFirstRows
          ? {onContentSizeChange: () => onFirstRows(count)}
          : null)}
        style={[style, baseProps.style]}
      />
    </RowCountContext.Provider>
  );
}
