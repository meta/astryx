// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollWindow.ts
 * @input Logical item position and a viewport of fixed or per-item sizes
 * @output Viewport bounds and a range from the shared planner or a bounded walk
 * @position Geometry adapter for logical Table scrolling
 */
import {calculateListWindow} from '@astryxdesign/core/internal/virtualization';

/**
 * Per-item sizes. A size below `minimum`, or not finite, counts as `minimum`.
 * A move, step, end, window or scrollbar call reads at most
 * 3 × ceil(viewport / minimum) + ceil(typical / minimum) + 3 sizes, whatever
 * the item count. `itemDistance` reads every size in its range.
 */
export interface ItemSizes {
  getSize: (index: number) => number;
  minimum: number;
}

export interface ScrollGeometry {
  itemCount: number;
  /** The size of every item, or the typical size when `itemSizes` is set. */
  itemHeight: number;
  viewportHeight: number;
  itemSizes?: ItemSizes;
}

export interface ScrollPosition {
  index: number;
  offset: number;
}

export const INITIAL_POSITION: ScrollPosition = {index: 0, offset: 0};

export function endPosition(geometry: ScrollGeometry): ScrollPosition {
  if (geometry.itemSizes) {
    return variableEndPosition(geometry);
  }
  const {itemCount, itemHeight, viewportHeight} = geometry;
  const fullRows = Math.floor(viewportHeight / itemHeight);
  const remainder = viewportHeight % itemHeight;
  if (itemCount <= viewportHeight / itemHeight) {
    return INITIAL_POSITION;
  }
  return remainder === 0
    ? {index: itemCount - fullRows, offset: 0}
    : {index: itemCount - fullRows - 1, offset: itemHeight - remainder};
}

export function movePosition(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  delta: number,
): ScrollPosition {
  if (!Number.isFinite(delta) || delta === 0) {
    return position;
  }
  if (geometry.itemSizes) {
    return clampPosition(geometry, position.index, position.offset + delta);
  }
  const height = geometry.itemHeight;
  const offset = position.offset + delta;
  const rows = Math.floor(offset / height);
  const end = endPosition(geometry);
  if (rows > end.index - position.index) {
    return end;
  }
  if (rows < -position.index) {
    return INITIAL_POSITION;
  }
  const index = position.index + rows;
  const remainder = Math.max(0, offset - rows * height);
  return index === end.index && remainder > end.offset
    ? end
    : {index, offset: remainder};
}

export function jumpToItem(
  geometry: ScrollGeometry,
  index: number,
): ScrollPosition {
  const end = endPosition(geometry);
  return index > end.index ? end : {index: Math.max(0, index), offset: 0};
}

export function logicalPosition(
  geometry: ScrollGeometry,
  position: ScrollPosition,
): number {
  return position.index + position.offset / itemSize(geometry, position.index);
}

export function scrollFraction(
  geometry: ScrollGeometry,
  position: ScrollPosition,
): number {
  const last = logicalPosition(geometry, endPosition(geometry));
  return last === 0 ? 0 : logicalPosition(geometry, position) / last;
}

export function positionAtFraction(
  geometry: ScrollGeometry,
  fraction: number,
): ScrollPosition {
  if (fraction <= 0) {
    return INITIAL_POSITION;
  }
  const end = endPosition(geometry);
  if (fraction >= 1) {
    return end;
  }
  const target = fraction * logicalPosition(geometry, end);
  const index = Math.floor(target);
  return {index, offset: (target - index) * itemSize(geometry, index)};
}

export function readScrollWindow(
  geometry: ScrollGeometry,
  position: ScrollPosition,
) {
  if (geometry.itemSizes) {
    return variableScrollWindow(geometry, position);
  }
  const {itemCount, itemHeight, viewportHeight} = geometry;
  const {index, offset} = position;
  // Plan in viewport-local coordinates so large indices cannot round away input deltas.
  const origin = Math.max(0, index - 4);
  const plan = calculateListWindow({
    rowCount: Math.min(
      itemCount - origin,
      Math.ceil(viewportHeight / itemHeight) + 10,
    ),
    rowHeight: itemHeight,
    viewportHeight,
    scrollTop: (index - origin) * itemHeight + offset,
    startOffset: 0,
    isMeasured: true,
  });
  return {start: origin + (plan?.start ?? 0), end: origin + (plan?.end ?? 0)};
}

export function coversViewport(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  range: ReturnType<typeof readScrollWindow>,
) {
  const {itemCount, itemHeight, viewportHeight} = geometry;
  const {index, offset} = position;
  if (geometry.itemSizes) {
    return (
      index >= range.start &&
      Math.min(itemCount, lastVisible(geometry, position) + 1) <= range.end
    );
  }
  const end = Math.min(
    itemCount,
    index + Math.ceil((offset + viewportHeight) / itemHeight),
  );
  return index >= range.start && end <= range.end;
}

/** The items that intersect the viewport, without overscan. */
export function visibleWindow(
  geometry: ScrollGeometry,
  position: ScrollPosition,
) {
  const {itemCount, itemHeight, viewportHeight} = geometry;
  const {index, offset} = position;
  if (itemCount === 0) {
    return {start: 0, end: 0};
  }
  const end = geometry.itemSizes
    ? lastVisible(geometry, position) + 1
    : index + Math.ceil((offset + viewportHeight) / itemHeight);
  return {start: index, end: Math.min(itemCount, end)};
}

/** Whether two half-open ranges share an item. */
export function overlaps(
  a: {start: number; end: number},
  b: {start: number; end: number},
): boolean {
  return a.start < b.end && b.start < a.end;
}

const OVERSCAN = 4;
const MAX_MOUNTED_CELLS = 16_384;

/** Throws unless `value` is finite and above 0. A minimum of 0 never ends a walk. */
export function assertMinimumSize(name: string, value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `Table Infinity ${name} must be a finite number above 0, got ${value}.`,
    );
  }
}

export function itemSize(geometry: ScrollGeometry, index: number): number {
  const sizes = geometry.itemSizes;
  if (!sizes) {
    return geometry.itemHeight;
  }
  const size = sizes.getSize(index);
  return Number.isFinite(size) && size > sizes.minimum ? size : sizes.minimum;
}

/** The average of up to 32 sizes sampled evenly across the axis, at least `minimum`. */
export function typicalSize(
  itemCount: number,
  getSize: (index: number) => number,
  minimum: number,
): number {
  const samples = Math.min(itemCount, 32);
  if (samples === 0) {
    return minimum;
  }
  let total = 0;
  for (let sample = 0; sample < samples; sample++) {
    // Divide first: `sample * (itemCount - 1)` can exceed the safe-integer range.
    const index =
      samples === 1
        ? 0
        : Math.min(
            itemCount - 1,
            Math.floor(sample * ((itemCount - 1) / (samples - 1))),
          );
    const size = getSize(index);
    total += Number.isFinite(size) && size > minimum ? size : minimum;
  }
  return total / samples;
}

/** The total size from `from` up to `to`. Callers bound the distance. */
export function itemDistance(
  geometry: ScrollGeometry,
  from: number,
  to: number,
): number {
  if (!geometry.itemSizes) {
    return (to - from) * geometry.itemHeight;
  }
  let total = 0;
  for (let index = Math.min(from, to); index < Math.max(from, to); index++) {
    total += itemSize(geometry, index);
  }
  return to < from ? -total : total;
}

/**
 * The position one item forwards or backwards: the next or previous item at
 * the same offset, or 1 px before that item's end (its start when the item is
 * under 1 px) when the offset does not fit, clamped to the axis ends.
 */
export function stepPosition(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  direction: 1 | -1,
): ScrollPosition {
  if (!geometry.itemSizes) {
    return movePosition(geometry, position, direction * geometry.itemHeight);
  }
  const index = position.index + direction;
  if (index < 0) {
    return INITIAL_POSITION;
  }
  if (index >= geometry.itemCount) {
    return endPosition(geometry);
  }
  const size = itemSize(geometry, index);
  return clampPosition(
    geometry,
    index,
    position.offset < size ? position.offset : Math.max(0, size - 1),
  );
}

// Two viewports of minimum-size items. A longer walk estimates whole typical
// items, then walks the rest of one typical item.
function walkLimit({itemHeight, viewportHeight, itemSizes}: ScrollGeometry) {
  return 2 * Math.ceil(viewportHeight / (itemSizes?.minimum ?? itemHeight)) + 2;
}

function lastVisible(geometry: ScrollGeometry, position: ScrollPosition) {
  let index = position.index;
  let covered = itemSize(geometry, index) - position.offset;
  while (covered < geometry.viewportHeight && index < geometry.itemCount - 1) {
    index += 1;
    covered += itemSize(geometry, index);
  }
  return index;
}

function variableEndPosition(geometry: ScrollGeometry): ScrollPosition {
  let remaining = geometry.viewportHeight;
  for (let index = geometry.itemCount - 1; index >= 0; index--) {
    const size = itemSize(geometry, index);
    if (size >= remaining) {
      return {index, offset: size - remaining};
    }
    remaining -= size;
  }
  return INITIAL_POSITION;
}

function clampPosition(
  geometry: ScrollGeometry,
  startIndex: number,
  startOffset: number,
): ScrollPosition {
  const end = endPosition(geometry);
  const limit = walkLimit(geometry);
  const typical = geometry.itemHeight;
  let index = Math.max(0, startIndex);
  let offset = startOffset;
  if (index >= geometry.itemCount) {
    return end;
  }
  let walked = 0;
  while (offset < 0 && index > 0) {
    if (walked++ >= limit) {
      const skip = Math.min(index, Math.ceil(-offset / typical));
      index -= skip;
      offset += skip * typical;
      walked = 0;
      continue;
    }
    index -= 1;
    offset += itemSize(geometry, index);
  }
  if (offset < 0) {
    return INITIAL_POSITION;
  }
  walked = 0;
  while (index < end.index) {
    const size = itemSize(geometry, index);
    if (offset < size) {
      break;
    }
    if (walked++ >= limit) {
      const skip = Math.min(end.index - index, Math.floor(offset / typical));
      if (skip > 0) {
        index += skip;
        offset -= skip * typical;
        walked = 0;
        continue;
      }
    }
    offset -= size;
    index += 1;
  }
  return index > end.index || (index === end.index && offset > end.offset)
    ? end
    : {index, offset};
}

function variableScrollWindow(
  geometry: ScrollGeometry,
  position: ScrollPosition,
) {
  if (geometry.itemCount === 0) {
    return {start: 0, end: 0};
  }
  return {
    start: Math.max(0, position.index - OVERSCAN),
    end: Math.min(
      geometry.itemCount,
      lastVisible(geometry, position) + 1 + OVERSCAN,
    ),
  };
}

/** Whether `position` is the end of an axis that scrolls. */
export function isAtEnd(
  geometry: ScrollGeometry,
  position: ScrollPosition,
): boolean {
  const end = endPosition(geometry);
  return (
    (end.index > 0 || end.offset > 0) &&
    position.index === end.index &&
    position.offset === end.offset
  );
}

/**
 * The position on `geometry` after its sizes change: the same first item and
 * pixel offset, clamped to the item's new size, so items before it do not
 * move. A position that was at the end stays at the end.
 * When the axis now ends before that position, it moves to the new end.
 */
export function anchorPosition(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  wasAtEnd: boolean,
): ScrollPosition {
  if (wasAtEnd || position.index >= geometry.itemCount) {
    return endPosition(geometry);
  }
  return clampPosition(
    geometry,
    position.index,
    Math.min(position.offset, itemSize(geometry, position.index)),
  );
}

/** The position on `next` for a position on `previous`, as `anchorPosition` keeps it. */
export function resizePosition(
  previous: ScrollGeometry,
  next: ScrollGeometry,
  position: ScrollPosition,
): ScrollPosition {
  // The previous end is read only for the same count: a smaller count can
  // leave a size function without the items past it.
  return anchorPosition(
    next,
    position,
    previous.itemCount === next.itemCount && isAtEnd(previous, position),
  );
}

export interface BudgetAxis {
  count: number;
  viewport: number;
  minimum: number;
  /** Only the minimum of a size function can rise. */
  isVariable: boolean;
}

/** The most items an axis mounts: a viewport of minimum-size items plus overscan. */
export function windowSlots(count: number, viewport: number, minimum: number) {
  return Math.min(count, Math.ceil(viewport / minimum) + 2 * OVERSCAN + 1);
}

/**
 * Row and column minimums, at least the given ones, whose worst-case window
 * fits the mounted cell budget with the header row. Only a size function's
 * minimum rises, in whole pixels, on the axis with more slots first. Throws
 * when no minimum can rise far enough.
 */
export function fitMinimums(
  rows: BudgetAxis,
  columns: BudgetAxis,
  extraColumns = 0,
): [number, number] {
  if (rows.isVariable) {
    assertMinimumSize('minimumRowHeight', rows.minimum);
  }
  if (columns.isVariable) {
    assertMinimumSize('minimumColumnWidth', columns.minimum);
  }
  const raise = (minimum: number) =>
    Math.max(Math.ceil(minimum), Math.ceil(minimum * 1.25));
  let rowMinimum = rows.minimum;
  let columnMinimum = columns.minimum;
  for (;;) {
    const rowSlots = windowSlots(rows.count, rows.viewport, rowMinimum);
    const columnSlots =
      windowSlots(columns.count, columns.viewport, columnMinimum) +
      extraColumns;
    if ((rowSlots + 1) * columnSlots <= MAX_MOUNTED_CELLS) {
      return [rowMinimum, columnMinimum];
    }
    const canRaiseRows = rows.isVariable && rowMinimum < rows.viewport;
    const canRaiseColumns =
      columns.isVariable && columnMinimum < columns.viewport;
    if (!canRaiseRows && !canRaiseColumns) {
      throw new RangeError(
        'Table Infinity viewport exceeds the mounted cell budget.',
      );
    }
    if (canRaiseRows && (!canRaiseColumns || rowSlots >= columnSlots)) {
      rowMinimum = raise(rowMinimum);
    } else {
      columnMinimum = raise(columnMinimum);
    }
  }
}
