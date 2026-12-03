// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/infinityKey.stylex.ts
 * @input The key Table Infinity stores a body row's measured height under
 * @output infinityKeyProps, which mark a body row with that key, and
 *   readInfinityKey, which reads it back from the row
 * @position Owner module of the private Infinity row-key attribute: the only
 *   file that writes its name. useTableInfinityVirtualization spreads the
 *   props on measured rows. No package entry exports it.
 */

/** Spread on a measured body row. */
export function infinityKeyProps(key: string) {
  return {'data-astryx-infinity-key': key} as const;
}

/** The key a measured body row carries, or null. */
export function readInfinityKey(row: Element): string | null {
  return row.getAttribute('data-astryx-infinity-key');
}
