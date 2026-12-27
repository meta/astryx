// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableInfinityMeasuredRows.tsx
 * @input The column whose cell sets each row's height
 * @output The measuredRows value for useTableInfinityVirtualization
 * @position Opt-in measured rows for the Lab Table Infinity plugin: only this
 *   import reaches the measuring code
 */

import {useMemo, type RefObject} from 'react';
import type {StyleXStyles} from '@stylexjs/stylex';
import * as stylex from '@stylexjs/stylex';
import {
  pixel,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {mergeRefs, observeResize} from '@astryxdesign/core/utils';
import {
  infinityKeyProps,
  readInfinityKey,
} from '../privateAttributes/infinityKey.stylex';
import {RowMeasurements} from './rowMeasurements';
import {
  endPosition,
  itemSize,
  typicalSize,
  type ScrollGeometry,
} from './scrollWindow';

const COPY_KEY = 'astryx-infinity-measured-copy';

const styles = stylex.create({
  cell: {boxSizing: 'border-box', paddingBlock: 0},
  truncate: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  // Out of flow, so the row heights written for it never resize it.
  copy: {
    position: 'absolute',
    insetInlineStart: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
    // An empty cell still lays its row out one line tall.
    minBlockSize: '1lh',
  },
  copyWidth: (width: number) => ({inlineSize: width}),
});

/** What Table Infinity gives measured rows after each commit. */
export interface MeasuredRowsHost {
  table: RefObject<HTMLTableElement | null>;
  rowAxis: ScrollGeometry;
  generation: unknown;
  isRowAtEnd: () => boolean;
  refreshRows: (wasAtEnd: boolean) => void;
  /** Renders again, so the row scrollbar can appear, go or resize. */
  refreshScrollbars: () => void;
}

/** The row axis with its typical size read from the measurements so far. */
function measuredAxis(axis: ScrollGeometry): ScrollGeometry {
  return axis.itemSizes
    ? {
        ...axis,
        itemHeight: typicalSize(
          axis.itemCount,
          axis.itemSizes.getSize,
          axis.itemSizes.minimum,
        ),
      }
    : axis;
}

// Whether the row axis scrolls, and the whole-pixel typical row size its thumb uses.
function scrollbarState(axis: ScrollGeometry) {
  const end = endPosition(axis);
  return `${end.index > 0 || end.offset > 0}|${Math.round(measuredAxis(axis).itemHeight)}`;
}

type Cell = {htmlProps: object; xstyle: StyleXStyles[]};

/** The measured copy: it follows the window's cells. */
function copyOf(row: HTMLTableRowElement): Element | null {
  const copy = row.cells[row.cells.length - 1];
  return copy?.getAttribute('aria-hidden') === 'true' ? copy : null;
}

function rowIndexOf(row: Element) {
  return Number(row.getAttribute('aria-rowindex')) - 2;
}

/**
 * Measured row heights for one Table Infinity. Each mounted row renders a
 * hidden, inert, out-of-flow copy of the measured cell, and a ResizeObserver
 * on that copy gives the row its height.
 */
export class TableInfinityMeasuredRows {
  readonly columnIndex: number;
  private readonly measurements = new RowMeasurements();
  private host: MeasuredRowsHost | null = null;
  private source: string | null = null;
  // The committed data generation, told apart with Object.is.
  private generation: unknown = {};
  private generationCount = 0;
  private scrollbar = '';
  private rowAxis: ScrollGeometry | null = null;
  private writtenFor: object | null = null;
  private readonly observed = new Map<
    Element,
    {key: string; index: number; source: string | null; stop: () => void}
  >();
  private batch: {wasAtEnd: boolean; changed: boolean} | null = null;
  // Observing a copy during a delivery reports a ResizeObserver loop.
  private isApplying = false;
  private readonly deferred = new Map<Element, string>();
  private deferredFrame: number | null = null;

  constructor(columnIndex: number) {
    this.columnIndex = columnIndex;
  }

  /** The row size: the measured height, else the estimate. */
  rowSize(
    estimate: number | ((index: number) => number),
    generation: unknown,
  ): (index: number) => number {
    // A render that never commits leaves the committed generation alone.
    return index =>
      (Object.is(generation, this.generation) && this.source != null
        ? this.measurements.heightAt(this.source, index)
        : undefined) ??
      (typeof estimate === 'number' ? estimate : estimate(index));
  }

  /** The row axis the row thumb is sized from. */
  thumbAxis(axis: ScrollGeometry): ScrollGeometry {
    return measuredAxis(axis);
  }

  /** The window's columns and, after them, the measured column's copy. */
  withCopy<T extends Record<string, unknown>>(
    columns: TableColumn<T>[],
    getColumn: (index: number) => TableColumn<T>,
    columnAxis: ScrollGeometry,
  ): TableColumn<T>[] {
    if (this.columnIndex >= columnAxis.itemCount) {
      throw new RangeError(
        `Table Infinity measured rows need a column index below columnCount (${columnAxis.itemCount}), got ${this.columnIndex}.`,
      );
    }
    return [
      ...columns,
      {
        ...getColumn(this.columnIndex),
        key: COPY_KEY,
        width: pixel(itemSize(columnAxis, this.columnIndex)),
      },
    ];
  }

  /** The plugin with hidden copies, truncated cells and observed rows. */
  extend<T extends Record<string, unknown>>(
    plugin: TablePlugin<T>,
    columnStart: number,
    rowStart: number,
    columnAxis: ScrollGeometry,
  ): TablePlugin<T> {
    const width = itemSize(columnAxis, this.columnIndex);
    const copyCell = <R extends Cell>(render: R): R => ({
      ...render,
      htmlProps: {...render.htmlProps, 'aria-hidden': true, inert: true},
      xstyle: [
        ...render.xstyle,
        styles.cell,
        styles.copy,
        styles.copyWidth(width),
      ],
    });
    const truncate = <R extends Cell>(render: R): R => ({
      ...render,
      xstyle: [...render.xstyle, styles.truncate],
    });
    const {transformHeaderCell, transformBodyCell, transformBodyRow} = plugin;
    return {
      ...plugin,
      transformHeaderCell: (render, column, ...rest) => {
        if (column.key === COPY_KEY) {
          return copyCell(render);
        }
        const cell = truncate(render);
        return transformHeaderCell?.(cell, column, ...rest) ?? cell;
      },
      transformBodyCell: (render, column, item, index, ...rest) => {
        if (column.key === COPY_KEY) {
          return copyCell(render);
        }
        // Only the measured column wraps, so only it sets row heights.
        const cell =
          columnStart + index === this.columnIndex ? render : truncate(render);
        return transformBodyCell?.(cell, column, item, index, ...rest) ?? cell;
      },
      transformBodyRow: (render, item, index, context) => {
        const next = transformBodyRow?.(render, item, index, context) ?? render;
        return {
          ...next,
          htmlProps: {
            ...next.htmlProps,
            ...infinityKeyProps(
              context?.identityStatus === 'valid'
                ? `k:${String(context.key)}`
                : `i:${rowStart + index}`,
            ),
          },
          ref:
            next.ref == null
              ? this.measureRow
              : mergeRefs(next.ref, this.measureRow),
        };
      },
    };
  }

  /** Takes the latest host after each commit. */
  update(host: MeasuredRowsHost): void {
    const isAttaching = this.host == null;
    const isNewSource = !Object.is(host.generation, this.generation);
    if (isNewSource) {
      this.generation = host.generation;
      this.generationCount++;
    }
    this.host = host;
    this.source = `${this.generationCount}|${this.columnIndex}`;
    this.scrollbar = scrollbarState(host.rowAxis);
    if (isAttaching || isNewSource) {
      // A new observation reports each copy again, now for this source.
      this.observeMounted();
    }
    if (isAttaching || isNewSource || host.rowAxis !== this.rowAxis) {
      this.rowAxis = host.rowAxis;
      this.writeRowHeights();
    }
  }

  /** Stops measuring and removes the heights written for rows. */
  detach(): void {
    for (const {stop} of this.observed.values()) {
      stop();
    }
    this.observed.clear();
    this.deferred.clear();
    if (this.deferredFrame != null) {
      cancelAnimationFrame(this.deferredFrame);
      this.deferredFrame = null;
    }
    this.writeRowHeights(true);
    // The source stays, so measured rows read their heights again when they come back.
    this.host = null;
    this.rowAxis = null;
    this.writtenFor = null;
  }

  /** Runs with each paint: rows that changed need their heights written. */
  paint(range: object): void {
    if (this.writtenFor !== range) {
      this.writtenFor = range;
      this.writeRowHeights();
    }
  }

  readonly measureRow = (row: HTMLTableRowElement | null) => {
    const copy = row == null ? null : copyOf(row);
    if (row == null || copy == null) {
      return;
    }
    this.observe(copy, readInfinityKey(row) ?? '');
    return () => {
      this.deferred.delete(copy);
      this.observed.get(copy)?.stop();
      this.observed.delete(copy);
    };
  };

  private observeMounted() {
    for (const row of this.host?.table.current?.tBodies[0]?.rows ?? []) {
      const copy = copyOf(row);
      const key = readInfinityKey(row);
      if (copy != null && key != null) {
        this.observe(copy, key);
      }
    }
  }

  // A row element that now shows another index, as rows without keys do when
  // the window moves, needs a new measurement.
  private observe(copy: Element, key: string) {
    const row = copy.closest('tr');
    const index = row == null ? -1 : rowIndexOf(row);
    const observed = this.observed.get(copy);
    if (
      observed?.key === key &&
      observed.index === index &&
      observed.source === this.source
    ) {
      return;
    }
    if (this.isApplying) {
      this.deferred.set(copy, key);
      this.deferredFrame ??= requestAnimationFrame(() => {
        this.deferredFrame = null;
        const copies = [...this.deferred];
        this.deferred.clear();
        for (const [deferred, deferredKey] of copies) {
          if (deferred.isConnected) {
            this.observe(deferred, deferredKey);
          }
        }
      });
      return;
    }
    observed?.stop();
    this.observed.set(copy, {
      key,
      index,
      source: this.source,
      stop: observeResize(copy, this.onResize),
    });
  }

  private readonly onResize = (entry: ResizeObserverEntry) => {
    // The registration call carries no size; the observer's own entries do.
    // A copy reported below the row minimum counts as the minimum.
    const height =
      entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect?.height;
    const row = entry.target.isConnected ? entry.target.closest('tr') : null;
    const host = this.host;
    const source = this.source;
    if (
      !Number.isFinite(height) ||
      row == null ||
      host == null ||
      source == null
    ) {
      return;
    }
    const index = rowIndexOf(row);
    if (this.batch == null) {
      this.batch = {wasAtEnd: host.isRowAtEnd(), changed: false};
      // Entries of one delivery arrive together; this runs once after them, before paint.
      queueMicrotask(() => this.apply());
    }
    if (
      this.measurements.set(
        source,
        index,
        readInfinityKey(row) ?? `i:${index}`,
        height,
      )
    ) {
      this.batch.changed = true;
    }
  };

  private apply() {
    const batch = this.batch;
    this.batch = null;
    const host = this.host;
    if (batch == null || host == null || this.source == null) {
      return;
    }
    this.isApplying = true;
    try {
      if (batch.changed) {
        host.refreshRows(batch.wasAtEnd);
        // The row scrollbar appears, goes or resizes with the measured length.
        const scrollbar = scrollbarState(host.rowAxis);
        if (scrollbar !== this.scrollbar) {
          this.scrollbar = scrollbar;
          host.refreshScrollbars();
        }
        const mounted = new Set<string>();
        for (const {key} of this.observed.values()) {
          mounted.add(key);
        }
        this.measurements.trim(this.source, mounted);
      }
      // An unchanged height still corrects a row element that showed another row.
      this.writeRowHeights();
    } finally {
      this.isApplying = false;
    }
  }

  // Rows render the heights known when they render. Later measurements and
  // rows a window move gives to another row need DOM writes: React does not
  // rewrite a style value it rendered before.
  private writeRowHeights(isClearing = false) {
    const host = this.host;
    if (host == null) {
      return;
    }
    for (const row of host.table.current?.tBodies[0]?.rows ?? []) {
      const height = isClearing
        ? ''
        : `${itemSize(host.rowAxis, rowIndexOf(row))}px`;
      if (row.style.blockSize !== height) {
        row.style.blockSize = height;
      }
    }
    if (!isClearing) {
      // A row element that now shows another row needs a new observation.
      this.observeMounted();
    }
  }
}

/**
 * Rows take the height that their cell in column `columnIndex` renders at.
 * Pass the value as `measuredRows` to `useTableInfinityVirtualization`.
 */
export function useTableInfinityMeasuredRows({
  columnIndex,
}: {
  columnIndex: number;
}): TableInfinityMeasuredRows {
  if (!(Number.isInteger(columnIndex) && columnIndex >= 0)) {
    throw new RangeError(
      `Table Infinity measured rows need a whole column index of 0 or more, got ${columnIndex}.`,
    );
  }
  return useMemo(
    () => new TableInfinityMeasuredRows(columnIndex),
    [columnIndex],
  );
}
