// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Grid — children in rows of equal columns with token gaps (core Grid).
 * @input columns (a number of equal tracks, or `{minWidth, max?, repeat?}`: as many tracks as fit the measured width), gap, rowGap, columnGap, rowHeight, align, justify, children; id/isHidden
 * @output a View holding a wrapping row of cells, each `span / columns` of the width
 * @position galleries, dashboards, fixed rows such as a 7-day week; GridSpan widens one item
 * RN/system control: none fits — React Native has no CSS grid and no grid view (FlatList `numColumns` virtualizes
 * a data list and has no spans or gaps). A flex-wrap row of percentage-width cells; the column gap is half-gap
 * padding per cell inside a row pulled out by half a gap, so the tracks stay equal without measuring.
 * Composition: each child gets a cell; GridSpan sets its cell's span through GridCellContext (no cloning).
 */
import React from 'react';
import {View, useWindowDimensions} from 'react-native';
import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {spaceValue} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import {useGridStyles} from './Grid.styles';
import type {GridColumns, GridCoreProps} from './Grid.contract';
import {GridCellContext, type GridCellContextValue} from './internal/cell';
import {useInspectable} from '../platform/inspect/InspectProvider';

/** Core's `columns: number | {minWidth, max?, repeat?}`, restated (the portable contract keeps the numeric arm). */
export type GridProps = Omit<GridCoreProps, 'columns'> & {
  columns?: number | GridColumns;
} & RNBaseProps;

/**
 * Tracks for `{minWidth, max, repeat}` at a measured width: as many as fit (each at least minWidth, the column gaps
 * between them), at least 1, at most `max`; `repeat: 'fit'` drops tracks beyond the item count (core CSS auto-fit).
 */
export function autoColumns(
  width: number,
  gap: number,
  spec: GridColumns,
  items: number,
): number {
  const min = Math.max(1, spec.minWidth);
  let count = Math.max(1, Math.floor((width + gap) / (min + gap)));
  if (spec.max !== undefined) {
    count = Math.min(count, Math.max(1, Math.floor(spec.max)));
  }
  if (spec.repeat === 'fit') {
    count = Math.min(count, Math.max(1, items));
  }
  return count;
}

interface Tracks {
  readonly columns: number;
  readonly columnGap: number;
  readonly rowGap: number;
  readonly rowHeight: number | undefined;
}

function GridCell({
  tracks,
  cellStyle,
  stretch,
  children,
}: {
  tracks: Tracks;
  cellStyle: ReadonlyArray<ViewStyle | undefined>;
  stretch: boolean;
  children: React.ReactNode;
}) {
  const [span, setSpan] = React.useState<{
    columns: number;
    rows: number;
  } | null>(null);
  const columns = Math.min(
    Math.max(1, Math.round(span?.columns ?? 1)),
    tracks.columns,
  );
  const rows = Math.max(1, Math.round(span?.rows ?? 1));
  const context = React.useMemo<GridCellContextValue>(
    () => ({setSpan, stretch}),
    [stretch],
  );
  const size: ViewStyle = {
    width: `${(columns / tracks.columns) * 100}%`,
    paddingHorizontal: tracks.columnGap / 2,
    ...(tracks.rowHeight === undefined
      ? null
      : {height: rows * tracks.rowHeight + (rows - 1) * tracks.rowGap}),
  };
  return (
    <View style={[...cellStyle, size]}>
      <GridCellContext.Provider value={context}>
        {children}
      </GridCellContext.Provider>
    </View>
  );
}

export function Grid({
  columns = 1,
  gap,
  rowGap,
  columnGap,
  rowHeight,
  align,
  justify,
  children,
  ...base
}: GridProps): React.JSX.Element {
  useInspectable('Grid', base);
  const [width, setWidth] = React.useState<number | null>(null);
  const windowWidth = useWindowDimensions().width;
  const s = useGridStyles();
  const a = useAstryx();
  const column = columnGap ?? gap;
  const row = rowGap ?? gap;
  const columnGapValue = column === undefined ? 0 : spaceValue(a, column);
  const items = React.Children.toArray(textContent(children));
  // Auto-fit columns draw one column until the grid's width is measured (then as many as fit).
  // Before the grid is measured, the window width is the estimate, so a phone does not draw one column and then jump.
  const count =
    typeof columns === 'number'
      ? columns
      : autoColumns(
          width ?? windowWidth,
          columnGapValue,
          columns,
          items.length,
        );
  const tracks: Tracks = {
    columns: Math.max(1, Math.floor(count)),
    columnGap: columnGapValue,
    rowGap: row === undefined ? 0 : spaceValue(a, row),
    rowHeight,
  };
  const cellStyle = [
    s.cell,
    align === undefined ? undefined : s.align[align],
    s.justify[justify ?? 'stretch'],
  ];
  const stretch = align === undefined || align === 'stretch';
  const baseProps = baseTargetProps(base);
  const onLayout =
    typeof columns === 'number'
      ? undefined
      : (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  return (
    <View
      {...baseProps}
      style={baseProps.style}
      {...(onLayout !== undefined ? {onLayout} : null)}>
      <View
        style={[
          s.tracks,
          {rowGap: tracks.rowGap, marginHorizontal: -tracks.columnGap / 2},
        ]}>
        {items.map((child, index) => (
          <GridCell
            key={
              React.isValidElement(child) && child.key !== null
                ? child.key
                : index
            }
            tracks={tracks}
            cellStyle={cellStyle}
            stretch={stretch}>
            {child}
          </GridCell>
        ))}
      </View>
    </View>
  );
}
