// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Pagination/internal/pages.ts
 * @input The current page, the counts core documents (totalItems, totalPages, pageSize, hasMore, step, siblingCount)
 * @output The resolved page count (or undefined in cursor mode), the stride targets and the numbered items with
 *   ellipses
 * @position Private to Pagination (B11). Pure functions, so core's documented arithmetic is tested directly.
 */
export const DEFAULT_PAGE_SIZE = 10;

/** core: "Coerced to a positive integer; non-finite values fall back to the default." */
export function coercePageSize(pageSize: number | undefined): number {
  if (pageSize === undefined || !Number.isFinite(pageSize)) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.max(1, Math.round(pageSize));
}

/** core: "Non-integer or values < 1 fall back to 1." */
export function coerceStep(step: number | undefined): number {
  return step !== undefined && Number.isInteger(step) && step >= 1 ? step : 1;
}

/** totalItems takes precedence over totalPages; neither (cursor/hasMore pagination) is an unknown count. */
export function pageCount(
  totalItems: number | undefined,
  totalPages: number | undefined,
  pageSize: number,
): number | undefined {
  if (totalItems !== undefined) {
    return Math.max(1, Math.ceil(Math.max(0, totalItems) / pageSize));
  }
  if (totalPages !== undefined) {
    return Math.max(1, Math.floor(totalPages));
  }
  return undefined;
}

export function canGoBack(page: number): boolean {
  return page > 1;
}

export function canGoForward(
  page: number,
  count: number | undefined,
  hasMore: boolean | undefined,
): boolean {
  return count !== undefined ? page < count : hasMore === true;
}

/** The previous/next targets, clamped so an overshooting stride lands on the first/last page. */
export function strideTargets(
  page: number,
  step: number,
  count: number | undefined,
): {prev: number; next: number} {
  return {
    prev: Math.max(1, page - step),
    next: count !== undefined ? Math.min(count, page + step) : page + step,
  };
}

export type PageItem = number | 'ellipsis-start' | 'ellipsis-end';

/**
 * Numbered items: the first and last page, `siblingCount` pages each side of the current one, and an ellipsis for
 * each skipped run. The list keeps one length while the current page moves (2·siblings + 5 slots).
 */
export function pageItems(
  page: number,
  count: number,
  siblingCount: number,
): PageItem[] {
  const siblings = Math.max(0, Math.floor(siblingCount));
  const slots = siblings * 2 + 5;
  if (count <= slots) {
    return Array.from({length: count}, (_, index) => index + 1);
  }
  let start = Math.max(2, page - siblings);
  let end = Math.min(count - 1, page + siblings);
  if (page - siblings <= 3) {
    start = 2;
    end = 3 + 2 * siblings;
  } else if (page + siblings >= count - 2) {
    start = count - 2 - 2 * siblings;
    end = count - 1;
  }
  const items: PageItem[] = [1];
  if (start > 2) {
    items.push('ellipsis-start');
  }
  for (let value = start; value <= end; value += 1) {
    items.push(value);
  }
  if (end < count - 1) {
    items.push('ellipsis-end');
  }
  items.push(count);
  return items;
}

/** The 1-based item range a page shows; the end is clamped to the total when it is known. */
export function itemRange(
  page: number,
  pageSize: number,
  totalItems: number | undefined,
): {start: number; end: number} {
  const start = (page - 1) * pageSize + 1;
  const end = page * pageSize;
  return {
    start:
      totalItems !== undefined
        ? Math.min(start, Math.max(totalItems, 0))
        : start,
    end: totalItems !== undefined ? Math.min(end, totalItems) : end,
  };
}
