// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file includeRequiredColumnKeys.ts
 * @input Controlled display order and column settings metadata
 * @output Display order including any omitted mandatory keys
 * @position Shared by the Table column settings hooks and the Lab menu
 */

import type {ColumnSettingsOption} from './useTableColumnSettings';

export function includeRequiredColumnKeys<TColumnKey extends string>(
  keys: ReadonlyArray<TColumnKey>,
  columns: ReadonlyArray<ColumnSettingsOption<TColumnKey>>,
): ReadonlyArray<TColumnKey> {
  return includeColumnKeys(
    keys,
    columns,
    column => column.isAlwaysVisible === true,
  );
}

/** Insert missing keys next to their nearest visible metadata neighbours. */
export function includeColumnKeys<K extends string>(
  keys: ReadonlyArray<K>,
  columns: ReadonlyArray<ColumnSettingsOption<K>>,
  shouldShow: (column: ColumnSettingsOption<K>) => boolean,
): ReadonlyArray<K> {
  const active = new Set(keys);
  const missing = columns.filter(
    column => shouldShow(column) && !active.has(column.key),
  );
  if (missing.length === 0) {
    return keys;
  }
  const order = new Map(columns.map((column, index) => [column.key, index]));
  const next = [...keys];
  for (const {key} of missing) {
    if (active.has(key)) {
      continue;
    }
    const target = order.get(key) ?? Infinity;
    let before = -1;
    let beforeOrder = -Infinity;
    let after = -1;
    let afterOrder = Infinity;
    next.forEach((activeKey, index) => {
      const rank = order.get(activeKey);
      if (rank == null) {
        return;
      }
      if (rank < target && rank > beforeOrder) {
        before = index;
        beforeOrder = rank;
      }
      if (rank > target && rank < afterOrder) {
        after = index;
        afterOrder = rank;
      }
    });
    const insertAt = before >= 0 ? before + 1 : after;
    next.splice(insertAt >= 0 ? insertAt : next.length, 0, key);
    active.add(key);
  }
  return next;
}
