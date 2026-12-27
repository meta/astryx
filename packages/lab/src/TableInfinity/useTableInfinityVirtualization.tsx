// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableInfinityVirtualization.tsx
 * @input Row and column providers indexed by position, with fixed or per-item sizes
 * @output useTableInfinityVirtualization and its TableInfinityOptions type:
 *   bounded data and an ordinary Table plugin with two logical scroll axes
 * @position Experimental Table windowing in Lab; stable Table stays unchanged
 */
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  pixel,
  type TableColumn,
  type TablePlugin,
  type TableProps,
} from '@astryxdesign/core/Table';
import {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  PanGestureRecognizer,
  useGestureRecognizer,
} from '@astryxdesign/core/internal/touch';
import {mergeProps, mergeRefs} from '@astryxdesign/core/utils';
import {InfinityScrollbar} from './InfinityScrollbar';
import {
  endPosition,
  fitMinimums,
  itemDistance,
  itemSize,
  jumpToItem,
  logicalPosition,
  scrollFraction,
  stepPosition,
  typicalSize,
  type ScrollGeometry,
} from './scrollWindow';
import {useTableInfinityScroll} from './useTableInfinityScroll';
import type {TableInfinityMeasuredRows} from './useTableInfinityMeasuredRows';

const styles = stylex.create({
  frame: {
    display: 'grid',
    gridTemplateColumns: `minmax(0, 1fr) ${spacingVars['--spacing-3']}`,
    gridTemplateRows: 'minmax(0, 1fr) auto',
    justifySelf: 'start',
  },
  viewport: {overflow: 'clip'},
  height: (height: number) => ({blockSize: height}),
  frameWidth: (width: number) => ({
    inlineSize: `calc(${width}px + ${spacingVars['--spacing-3']})`,
  }),
  tableWidth: (width: number) => ({inlineSize: width}),
  cell: {boxSizing: 'border-box', paddingBlock: 0},
  // The body rows scroll under the header, so each header cell paints over
  // them.
  headerCell: {
    position: 'relative',
    zIndex: 1,
    backgroundColor: colorVars['--color-background-surface'],
  },
});

function Viewport({
  children,
  htmlProps,
  xstyle,
  beforeTable,
  afterTable,
}: ComponentProps<
  NonNullable<TableProps<Record<string, unknown>>['scrollWrapper']>
>) {
  const {style, className, ...props} = htmlProps ?? {};
  return (
    <div
      {...props}
      {...mergeProps(
        stylex.props(styles.viewport, ...(xstyle ?? [])),
        className,
        style,
      )}>
      {beforeTable}
      {children}
      {afterTable}
    </div>
  );
}

/** One size in CSS pixels for every item, or each item's size by its zero-based index. */
type ItemSize = number | ((index: number) => number);

/** Options of `useTableInfinityVirtualization`. */
export interface TableInfinityOptions<T extends Record<string, unknown>> {
  rowCount: number;
  columnCount: number;
  rowHeight: ItemSize;
  columnWidth: ItemSize;
  /**
   * The smallest height a `rowHeight` function gives a row. A very large
   * viewport can raise it so the mounted cells fit the cell budget.
   */
  minimumRowHeight?: number;
  /**
   * The smallest width a `columnWidth` function gives a column. A very large
   * viewport can raise it so the mounted cells fit the cell budget.
   */
  minimumColumnWidth?: number;
  /** Change it when the data behind the indices changes. */
  dataGeneration?: string | number;
  /** Change it when a size function gives other sizes for the same data. */
  sizeGeneration?: string | number;
  /**
   * Rows take the height of one column's cell: pass the value of
   * `useTableInfinityMeasuredRows`. `rowHeight` is the estimate until a row is
   * measured.
   */
  measuredRows?: TableInfinityMeasuredRows;
  viewportWidth: number;
  /** Body viewport only; the header stays above it. */
  viewportHeight: number;
  headerHeight: number;
  direction?: 'ltr' | 'rtl';
  viewportLabel: string;
  rowScrollbarLabel: string;
  columnScrollbarLabel: string;
  getRow: (index: number) => T;
  getColumn: (index: number) => TableColumn<T>;
}

const DEFAULT_MINIMUM_ROW_HEIGHT = 16;
const DEFAULT_MINIMUM_COLUMN_WIDTH = 24;

function validateAxis({itemCount, itemHeight, viewportHeight}: ScrollGeometry) {
  if (
    !Number.isInteger(itemCount) ||
    itemCount < 1 ||
    itemCount > 1_000_000_000 ||
    !Number.isInteger(itemHeight) ||
    itemHeight <= 0 ||
    itemHeight > 65_536 ||
    !Number.isInteger(viewportHeight) ||
    viewportHeight <= 0 ||
    viewportHeight > 65_536
  ) {
    throw new RangeError(
      'Table Infinity requires a positive count and fixed, whole-pixel geometry.',
    );
  }
}

function buildAxis(
  itemCount: number,
  size: ItemSize,
  minimum: number,
  viewportHeight: number,
): ScrollGeometry {
  if (typeof size === 'number') {
    return {itemCount, itemHeight: size, viewportHeight};
  }
  return {
    itemCount,
    itemHeight: typicalSize(itemCount, size, minimum),
    viewportHeight,
    itemSizes: {getSize: size, minimum},
  };
}

const sameGenerations = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length &&
  a.every((value, index) => Object.is(value, b[index]));

/**
 * Holds a size function until a generation changes, so an inline function
 * does not rebuild the axis on every render. `Object.is` keeps NaN one generation.
 */
function useHeldSize(size: ItemSize, generations: readonly unknown[]) {
  const [held, setHeld] = useState({size, generations});
  if (typeof size !== 'function') {
    if (typeof held.size === 'function') {
      setHeld({size, generations});
    }
    return size;
  }
  if (
    typeof held.size !== 'function' ||
    !sameGenerations(held.generations, generations)
  ) {
    setHeld({size, generations});
    return size;
  }
  return held.size;
}

function thumbSize({itemCount, itemHeight, viewportHeight}: ScrollGeometry) {
  return Math.min(
    viewportHeight,
    Math.max(24, viewportHeight ** 2 / (itemCount * itemHeight)),
  );
}

/** Lab prototype for a read-only Table with fixed or per-item row and column sizes. */
export function useTableInfinityVirtualization<
  T extends Record<string, unknown>,
>({
  rowCount,
  columnCount,
  rowHeight,
  columnWidth,
  minimumRowHeight = DEFAULT_MINIMUM_ROW_HEIGHT,
  minimumColumnWidth = DEFAULT_MINIMUM_COLUMN_WIDTH,
  dataGeneration,
  sizeGeneration,
  measuredRows,
  viewportWidth,
  viewportHeight,
  headerHeight,
  direction,
  viewportLabel,
  rowScrollbarLabel,
  columnScrollbarLabel,
  getRow,
  getColumn,
}: TableInfinityOptions<T>) {
  const heldRowSize = useHeldSize(rowHeight, [dataGeneration, sizeGeneration]);
  const rowSize = useMemo(
    () => measuredRows?.rowSize(heldRowSize, dataGeneration) ?? heldRowSize,
    [heldRowSize, measuredRows, dataGeneration],
  );
  const columnSize = useHeldSize(columnWidth, [dataGeneration, sizeGeneration]);
  // A generation rebuilds the axes even when a size function keeps its identity.
  const axes = useMemo(() => {
    // A size function has no fixed size to check here; its minimum is checked below.
    validateAxis({
      itemCount: rowCount,
      itemHeight: typeof heldRowSize === 'number' ? heldRowSize : 1,
      viewportHeight,
    });
    validateAxis({
      itemCount: columnCount,
      itemHeight: typeof columnSize === 'number' ? columnSize : 1,
      viewportHeight: viewportWidth,
    });
    const [rowMinimum, columnMinimum] = fitMinimums(
      {
        count: rowCount,
        viewport: viewportHeight,
        minimum: typeof rowSize === 'number' ? rowSize : minimumRowHeight,
        isVariable: typeof rowSize !== 'number',
      },
      {
        count: columnCount,
        viewport: viewportWidth,
        minimum:
          typeof columnSize === 'number' ? columnSize : minimumColumnWidth,
        isVariable: typeof columnSize !== 'number',
      },
      // A measured column's copy is one more cell in each row.
      measuredRows ? 1 : 0,
    );
    return {
      row: buildAxis(rowCount, rowSize, rowMinimum, viewportHeight),
      column: buildAxis(columnCount, columnSize, columnMinimum, viewportWidth),
    };
  }, [
    rowCount,
    columnCount,
    heldRowSize,
    rowSize,
    columnSize,
    measuredRows,
    minimumRowHeight,
    minimumColumnWidth,
    viewportHeight,
    viewportWidth,
    dataGeneration,
    sizeGeneration,
  ]);
  if (
    !Number.isInteger(headerHeight) ||
    headerHeight <= 0 ||
    headerHeight > 65_536
  ) {
    throw new RangeError(
      'Table Infinity requires a positive whole-pixel header height.',
    );
  }

  const id = useId();
  const table = useRef<HTMLTableElement>(null);
  const rowThumb = useRef<HTMLDivElement>(null);
  const columnThumb = useRef<HTMLDivElement>(null);
  // Measured rows change the axis length without new axes.
  const rowThumbSize = thumbSize(measuredRows?.thumbAxis(axes.row) ?? axes.row);
  const columnThumbSize = thumbSize(axes.column);
  const paint: Parameters<typeof useTableInfinityScroll>[2] = useCallback(
    (position, range, sign) => {
      const node = table.current;
      const body = node?.tBodies[0];
      if (!node || !body) {
        return;
      }
      measuredRows?.paint(range);
      const dx =
        itemDistance(axes.column, range.column.start, position.column.index) +
        position.column.offset;
      const dy =
        itemDistance(axes.row, range.row.start, position.row.index) +
        position.row.offset;
      node.style.translate = `${-sign * dx}px 0px`;
      body.style.translate = `0px ${-dy}px`;
      for (const [axis, thumb, size] of [
        ['row', rowThumb.current, rowThumbSize],
        ['column', columnThumb.current, columnThumbSize],
      ] as const) {
        if (thumb) {
          const geometry = axes[axis];
          const offset =
            scrollFraction(geometry, position[axis]) *
            (geometry.viewportHeight - size);
          thumb.style.setProperty(
            '--infinity-thumb-offset',
            `${axis === 'column' ? sign * offset : offset}px`,
          );
          const value = String(logicalPosition(geometry, position[axis]));
          if (thumb.getAttribute('aria-valuenow') !== value) {
            thumb.setAttribute('aria-valuenow', value);
          }
          // Measured rows move the end without a render.
          const maximum = String(
            logicalPosition(geometry, endPosition(geometry)),
          );
          if (thumb.getAttribute('aria-valuemax') !== maximum) {
            thumb.setAttribute('aria-valuemax', maximum);
          }
        }
      }
    },
    [axes, columnThumbSize, measuredRows, rowThumbSize],
  );

  const {
    range,
    attach,
    navigate,
    navigateAxis,
    moveAxis,
    readPosition,
    readInlineSign,
    panBy,
    isRowAtEnd,
    refreshRows,
    startDrag,
    dragAxis,
    endDrag,
  } = useTableInfinityScroll(axes, direction, paint);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  // The shared pan recognizer sets the viewport's touch-action. It follows the
  // pointer outside the viewport.
  useGestureRecognizer(
    viewportRef,
    () =>
      new PanGestureRecognizer({
        name: 'table-infinity-pan',
        allowedPointerTypes: ['touch', 'pen'],
      }),
    pan => {
      if (pan.state !== 'began' && pan.state !== 'changed') {
        return;
      }
      const {x, y} = pan.translation();
      pan.setTranslation({x: 0, y: 0});
      // The content moves with the finger, so a move down shows earlier rows.
      panBy(-x, -y);
    },
  );
  const [, refreshScrollbars] = useReducer((count: number) => count + 1, 0);
  // Effect: synchronizes the ResizeObserver-backed measured-rows object with
  // the table, the row axis and the scroll position after each commit, before
  // the browser paints. Not a callback, ref callback or CSS because every
  // commit can change them, and the object diffs what it gets, so it runs
  // idempotently after each commit.
  useLayoutEffect(() => {
    measuredRows?.update({
      table,
      rowAxis: axes.row,
      generation: dataGeneration,
      isRowAtEnd,
      refreshRows,
      refreshScrollbars,
    });
  });
  // Effect: releases the measured-rows object's ResizeObserver subscriptions,
  // pending frame and written row heights when that object changes or goes.
  // Not a callback, ref callback or CSS because the release follows the
  // object's identity, which can change while the table frame stays mounted.
  useLayoutEffect(() => () => measuredRows?.detach(), [measuredRows]);
  // A new data generation reads the rows again, even through the same getRow.
  const data = useMemo(
    () =>
      Array.from({length: range.row.end - range.row.start}, (_, i) =>
        getRow(range.row.start + i),
      ),
    [getRow, range.row, dataGeneration],
  );
  const columns = useMemo(() => {
    const window = Array.from(
      {length: range.column.end - range.column.start},
      (_, i) => ({
        ...getColumn(range.column.start + i),
        width: pixel(itemSize(axes.column, range.column.start + i)),
      }),
    );
    return measuredRows?.withCopy(window, getColumn, axes.column) ?? window;
  }, [getColumn, range.column, axes.column, measuredRows]);

  const plugin = useMemo<TablePlugin<T>>(() => {
    const base: TablePlugin<T> = {
      rowModel: 'flat',
      transformTable: render => ({
        ...render,
        htmlProps: {...render.htmlProps, 'aria-colcount': columnCount},
        xstyle: [
          ...render.xstyle,
          styles.tableWidth(
            itemDistance(axes.column, range.column.start, range.column.end),
          ),
        ],
      }),
      transformHeaderRow: render => ({
        ...render,
        htmlProps: {...render.htmlProps, 'aria-rowindex': 1},
        xstyle: [...render.xstyle, styles.height(headerHeight)],
      }),
      transformHeaderCell: (render, _column, index) => ({
        ...render,
        htmlProps: {
          ...render.htmlProps,
          'aria-colindex': range.column.start + index + 1,
        },
        xstyle: [...render.xstyle, styles.cell, styles.headerCell],
      }),
      transformBodyCell: (render, _column, _row, index) => ({
        ...render,
        htmlProps: {
          ...render.htmlProps,
          'aria-colindex': range.column.start + index + 1,
        },
        xstyle: [...render.xstyle, styles.cell],
      }),
      transformBodyRow: (render, _row, index) => ({
        ...render,
        xstyle: [
          ...render.xstyle,
          styles.height(itemSize(axes.row, range.row.start + index)),
        ],
      }),
      transformScrollWrapper: render => ({
        ...render,
        htmlProps: {
          ...render.htmlProps,
          id,
          role: 'group',
          'aria-label': viewportLabel,
          ref:
            render.htmlProps?.ref == null
              ? viewportRef
              : mergeRefs(render.htmlProps.ref, viewportRef),
        },
        xstyle: [
          ...render.xstyle,
          styles.height(viewportHeight + headerHeight),
        ],
      }),
      transformTableContext: content => (
        <div
          dir={direction}
          ref={attach}
          {...stylex.props(styles.frame, styles.frameWidth(viewportWidth))}>
          {content}
          {(['row', 'column'] as const).map(axis => {
            const end = endPosition(axes[axis]);
            const vertical = axis === 'row';
            if (end.index === 0 && end.offset === 0) {
              return <div key={axis} aria-hidden="true" />;
            }
            return (
              <InfinityScrollbar
                key={axis}
                orientation={vertical ? 'vertical' : 'horizontal'}
                readInlineSign={readInlineSign}
                geometry={axes[axis]}
                controls={id}
                label={vertical ? rowScrollbarLabel : columnScrollbarLabel}
                thumbHeight={vertical ? rowThumbSize : columnThumbSize}
                thumbRef={vertical ? rowThumb : columnThumb}
                navigate={next => navigateAxis(axis, next)}
                move={delta => moveAxis(axis, delta)}
                onDragStart={() => startDrag(axis)}
                onDrag={next => dragAxis(axis, next)}
                onDragEnd={() => endDrag(axis)}
                step={direction =>
                  navigateAxis(
                    axis,
                    stepPosition(axes[axis], readPosition(axis), direction),
                  )
                }
                readFraction={() =>
                  scrollFraction(axes[axis], readPosition(axis))
                }
              />
            );
          })}
        </div>
      ),
    };
    return (
      measuredRows?.extend(
        base,
        range.column.start,
        range.row.start,
        axes.column,
      ) ?? base
    );
  }, [
    attach,
    axes,
    columnCount,
    columnScrollbarLabel,
    columnThumbSize,
    direction,
    dragAxis,
    endDrag,
    headerHeight,
    id,
    measuredRows,
    moveAxis,
    navigateAxis,
    range.column.end,
    range.column.start,
    range.row.start,
    readPosition,
    readInlineSign,
    rowScrollbarLabel,
    rowThumbSize,
    startDrag,
    viewportHeight,
    viewportLabel,
    viewportWidth,
  ]);

  const tableProps = {
    ref: table,
    data,
    columns,
    rowCount: rowCount + 1,
    rowIndexStart: range.row.start + 2,
    plugins: {infinity: plugin},
    scrollWrapper: Viewport,
    // Measured cells wrap; the measured rows truncate every other cell.
    textOverflow: measuredRows ? 'wrap' : 'truncate',
    dividers: 'none',
  } satisfies Partial<TableProps<T>>;
  return {
    tableProps,
    scrollToCell(rowIndex: number, columnIndex: number) {
      if (Number.isSafeInteger(rowIndex) && Number.isSafeInteger(columnIndex)) {
        navigate({
          row: jumpToItem(axes.row, rowIndex),
          column: jumpToItem(axes.column, columnIndex),
        });
      }
    },
  };
}
