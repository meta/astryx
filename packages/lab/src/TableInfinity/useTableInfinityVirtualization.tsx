// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableInfinityVirtualization.tsx
 * @input Row and column providers indexed by position, with fixed or per-item sizes
 * @output Bounded data and an ordinary Table plugin with two logical scroll axes
 * @position Experimental Table windowing in Lab; stable Table stays unchanged
 */
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
} from 'react';
import type {StyleXStyles} from '@stylexjs/stylex';
import * as stylex from '@stylexjs/stylex';
import {
  pixel,
  type TableColumn,
  type TablePlugin,
  type TableProps,
} from '@astryxdesign/core/Table';
import {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  useCommittedRef,
  useCommittedRefInto,
} from '@astryxdesign/core/internal/committed-ref';
import {mergeProps, observeResize} from '@astryxdesign/core/utils';
import {InfinityScrollbar} from './InfinityScrollbar';
import {
  infinityKeyProps,
  readInfinityKey,
} from '../privateAttributes/infinityKey.stylex';
import {RowMeasurements} from './rowMeasurements';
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
  truncate: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  // Out of flow, so the row heights written for it never resize it.
  measuredCopy: {
    position: 'absolute',
    insetInlineStart: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
  },
  copyWidth: (width: number) => ({inlineSize: width}),
  header: {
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

interface TableInfinityOptions<T extends Record<string, unknown>> {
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
   * Rows take the height of this column's cell. `rowHeight` is the estimate
   * until a row is measured.
   */
  measuredColumnIndex?: number;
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
const MEASURED_COPY_KEY = 'astryx-infinity-measured-copy';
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

/** The measured copy: the plugin puts it after the window's cells. */
function measuredCopyOf(row: HTMLTableRowElement): Element | null {
  const copy = row.cells[row.cells.length - 1];
  return copy?.getAttribute('aria-hidden') === 'true' ? copy : null;
}

function setRef<E>(ref: Ref<E>, element: E | null) {
  if (typeof ref === 'function') {
    ref(element);
  } else if (ref != null) {
    (ref as {current: E | null}).current = element;
  }
}

/** The hidden, inert copy of the measured cell: out of flow and out of the accessibility tree. */
function measuredCopyCell<
  R extends {htmlProps: object; xstyle: StyleXStyles[]},
>(render: R, width: number): R {
  return {
    ...render,
    htmlProps: {
      ...render.htmlProps,
      'aria-hidden': true,
      inert: true,
    },
    xstyle: [
      ...render.xstyle,
      styles.cell,
      styles.measuredCopy,
      styles.copyWidth(width),
    ],
  };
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
  measuredColumnIndex,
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
  if (
    measuredColumnIndex != null &&
    !(
      Number.isInteger(measuredColumnIndex) &&
      measuredColumnIndex >= 0 &&
      measuredColumnIndex < columnCount
    )
  ) {
    throw new RangeError(
      `Table Infinity measuredColumnIndex must be a column index below columnCount (${columnCount}), got ${measuredColumnIndex}.`,
    );
  }
  const heldRowSize = useHeldSize(rowHeight, [dataGeneration, sizeGeneration]);
  const [measurements] = useState(() => new RowMeasurements());
  // Measurements belong to one data generation and one measured column.
  const measurementSource =
    measuredColumnIndex == null
      ? null
      : `${String(dataGeneration)}|${measuredColumnIndex}`;
  const rowSize = useMemo<ItemSize>(() => {
    if (measurementSource == null) {
      return heldRowSize;
    }
    return (index: number) =>
      measurements.heightAt(measurementSource, index) ??
      (typeof heldRowSize === 'number' ? heldRowSize : heldRowSize(index));
  }, [heldRowSize, measurementSource, measurements]);
  const extraColumns = measurementSource == null ? 0 : 1;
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
      extraColumns,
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
    minimumRowHeight,
    minimumColumnWidth,
    extraColumns,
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
  const rowThumbSize = thumbSize(axes.row);
  const columnThumbSize = thumbSize(axes.column);
  const observeCopyRef = useRef<((copy: Element, key: string) => void) | null>(
    null,
  );
  // Rows render the heights known when they render. Later measurements and
  // rows a window move gives to another row need DOM writes: React does not
  // rewrite a style value it rendered before.
  const writeRowHeights = useCallback(() => {
    const rows = table.current?.tBodies[0]?.rows ?? [];
    for (const row of rows) {
      const index = Number(row.getAttribute('aria-rowindex')) - 2;
      const height =
        measurementSource == null ? '' : `${itemSize(axes.row, index)}px`;
      if (row.style.blockSize !== height) {
        row.style.blockSize = height;
      }
      if (measurementSource != null) {
        const copy = measuredCopyOf(row);
        const key = readInfinityKey(row);
        if (copy != null && key != null) {
          // A new observation reports the copy again for the row it shows now.
          observeCopyRef.current?.(copy, key);
        }
      }
    }
  }, [axes.row, measurementSource]);
  const heightsWrittenFor = useRef<object | null>(null);

  const paint: Parameters<typeof useTableInfinityScroll>[2] = useCallback(
    (position, range, sign) => {
      const node = table.current;
      const body = node?.tBodies[0];
      if (!node || !body) {
        return;
      }
      if (measurementSource != null && heightsWrittenFor.current !== range) {
        heightsWrittenFor.current = range;
        writeRowHeights();
      }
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
    [axes, columnThumbSize, measurementSource, rowThumbSize, writeRowHeights],
  );

  const {
    range,
    attach,
    navigate,
    navigateAxis,
    moveAxis,
    readPosition,
    readInlineSign,
    isRowAtEnd,
    refreshRows,
  } = useTableInfinityScroll(axes, direction, paint);

  const isMeasuring = measurementSource != null;
  const wasMeasuring = useRef(false);
  // Effect: syncs the DOM-written row heights with new geometry, and removes
  // them when rows stop being measured.
  useLayoutEffect(() => {
    if (isMeasuring || wasMeasuring.current) {
      writeRowHeights();
    }
    wasMeasuring.current = isMeasuring;
  }, [isMeasuring, writeRowHeights]);

  const latest = useCommittedRef({
    measurementSource,
    rowAxis: axes.row,
    isRowAtEnd,
    refreshRows,
    writeRowHeights,
  });
  const observedCopies = useRef(
    new Map<Element, {key: string; stop: () => void}>(),
  );
  const pendingBatch = useRef<{wasAtEnd: boolean; changed: boolean} | null>(
    null,
  );
  // A copy mounted while a delivery is applied is observed on the next frame:
  // observing it during the delivery skips it and reports a ResizeObserver loop.
  const isApplying = useRef(false);
  const deferredCopies = useRef(new Map<Element, string>());
  const deferredFrame = useRef<number | null>(null);
  const onCopyResize = useCallback(
    (entry: ResizeObserverEntry) => {
      // The registration call carries no size; the observer's own entries do.
      const height =
        entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect?.height;
      const source = latest.current.measurementSource;
      const row = entry.target.closest('tr');
      if (!(height > 0) || source == null || row == null) {
        return;
      }
      const index = Number(row.getAttribute('aria-rowindex')) - 2;
      const key = readInfinityKey(row) ?? `i:${index}`;
      if (pendingBatch.current == null) {
        pendingBatch.current = {
          wasAtEnd: latest.current.isRowAtEnd(),
          changed: false,
        };
        // Entries of one delivery arrive together; this runs once after them, before paint.
        queueMicrotask(() => {
          const batch = pendingBatch.current;
          pendingBatch.current = null;
          const current = latest.current;
          if (batch == null || current.measurementSource == null) {
            return;
          }
          isApplying.current = true;
          try {
            if (batch.changed) {
              current.refreshRows(batch.wasAtEnd);
              const mounted = new Set<string>();
              for (const {key: mountedKey} of observedCopies.current.values()) {
                mounted.add(mountedKey);
              }
              measurements.trim(current.measurementSource, mounted);
            }
            // An unchanged height still corrects a row element that showed another row.
            current.writeRowHeights();
          } finally {
            isApplying.current = false;
          }
        });
      }
      if (measurements.set(source, index, key, height)) {
        pendingBatch.current.changed = true;
      }
    },
    [latest, measurements],
  );
  const observeCopy = useCallback(
    (copy: Element, key: string) => {
      const observed = observedCopies.current.get(copy);
      if (observed?.key === key) {
        return;
      }
      if (isApplying.current) {
        deferredCopies.current.set(copy, key);
        deferredFrame.current ??= requestAnimationFrame(() => {
          deferredFrame.current = null;
          const copies = [...deferredCopies.current];
          deferredCopies.current.clear();
          for (const [deferred, deferredKey] of copies) {
            if (deferred.isConnected) {
              observeCopyRef.current?.(deferred, deferredKey);
            }
          }
        });
        return;
      }
      observed?.stop();
      observedCopies.current.set(copy, {
        key,
        stop: observeResize(copy, onCopyResize),
      });
    },
    [onCopyResize],
  );
  useCommittedRefInto(observeCopyRef, observeCopy);
  const measureRow = useCallback(
    (row: HTMLTableRowElement | null) => {
      const copy = row == null ? null : measuredCopyOf(row);
      if (row == null || copy == null) {
        return;
      }
      observeCopy(copy, readInfinityKey(row) ?? '');
      return () => {
        deferredCopies.current.delete(copy);
        observedCopies.current.get(copy)?.stop();
        observedCopies.current.delete(copy);
      };
    },
    [observeCopy],
  );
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
    if (measuredColumnIndex == null) {
      return window;
    }
    // Every row renders the measured cell once more, whatever columns show.
    window.push({
      ...getColumn(measuredColumnIndex),
      key: MEASURED_COPY_KEY,
      width: pixel(itemSize(axes.column, measuredColumnIndex)),
    });
    return window;
  }, [getColumn, range.column, axes.column, measuredColumnIndex]);
  const measuredCopyWidth =
    measuredColumnIndex == null
      ? 0
      : itemSize(axes.column, measuredColumnIndex);

  const plugin = useMemo<TablePlugin<T>>(
    () => ({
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
        xstyle: [...render.xstyle, styles.header, styles.height(headerHeight)],
      }),
      transformHeaderCell: (render, column, index) =>
        column.key === MEASURED_COPY_KEY
          ? measuredCopyCell(render, measuredCopyWidth)
          : {
              ...render,
              htmlProps: {
                ...render.htmlProps,
                'aria-colindex': range.column.start + index + 1,
              },
              xstyle: [
                ...render.xstyle,
                styles.cell,
                isMeasuring && styles.truncate,
              ],
            },
      transformBodyCell: (render, column, _row, index) =>
        column.key === MEASURED_COPY_KEY
          ? measuredCopyCell(render, measuredCopyWidth)
          : {
              ...render,
              htmlProps: {
                ...render.htmlProps,
                'aria-colindex': range.column.start + index + 1,
              },
              xstyle: [
                ...render.xstyle,
                styles.cell,
                // Only the measured column wraps, so only it sets row heights.
                isMeasuring &&
                  range.column.start + index !== measuredColumnIndex &&
                  styles.truncate,
              ],
            },
      transformBodyRow: (render, _row, index, context) => {
        const logical = range.row.start + index;
        const xstyle = [
          ...render.xstyle,
          styles.height(itemSize(axes.row, logical)),
        ];
        if (!isMeasuring) {
          return {...render, xstyle};
        }
        const previousRef = render.ref;
        return {
          ...render,
          htmlProps: {
            ...render.htmlProps,
            ...infinityKeyProps(
              context?.identityStatus === 'valid'
                ? `k:${String(context.key)}`
                : `i:${logical}`,
            ),
          },
          xstyle,
          ref:
            previousRef == null
              ? measureRow
              : (row: HTMLTableRowElement | null) => {
                  setRef(previousRef, row);
                  const stop = measureRow(row);
                  return () => {
                    setRef(previousRef, null);
                    stop?.();
                  };
                },
        };
      },
      transformScrollWrapper: render => ({
        ...render,
        htmlProps: {
          ...render.htmlProps,
          id,
          role: 'group',
          'aria-label': viewportLabel,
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
    }),
    [
      attach,
      axes,
      columnCount,
      isMeasuring,
      measureRow,
      measuredColumnIndex,
      measuredCopyWidth,
      columnScrollbarLabel,
      columnThumbSize,
      direction,
      headerHeight,
      id,
      moveAxis,
      navigateAxis,
      range.column.end,
      range.column.start,
      range.row.start,
      readPosition,
      readInlineSign,
      rowScrollbarLabel,
      rowThumbSize,
      viewportHeight,
      viewportLabel,
      viewportWidth,
    ],
  );

  const tableProps = {
    ref: table,
    data,
    columns,
    rowCount: rowCount + 1,
    rowIndexStart: range.row.start + 2,
    plugins: {infinity: plugin},
    scrollWrapper: Viewport,
    // Measured cells wrap; the plugin truncates every other cell.
    textOverflow: isMeasuring ? 'wrap' : 'truncate',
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
