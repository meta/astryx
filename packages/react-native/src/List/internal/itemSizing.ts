// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/itemSizing.ts
 * @input None (type definitions)
 * @output The types of List's `itemHeight` and `itemType` as its contract records them (an item of unknown type)
 * @position Imported by the generated List.contract.ts (typeImports); List.tsx types both props per item instead
 *   (ListDataProps<T>), so app code keeps its item type.
 */

/** One exact height for every row, or each item's row height (pt/dp). */
export type ListItemHeight<T = unknown> =
  number | ((item: T, index: number) => number);

/** The kind of row an item draws: rows reuse views only within one kind. */
export type ListItemType<T = unknown> = (item: T, index: number) => string;
