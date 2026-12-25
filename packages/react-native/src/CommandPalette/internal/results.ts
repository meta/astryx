// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/results.ts
 * @input A search source's items
 * @output `groupResults(items)`: the rows of the windowed results list (group headings and items) and the items in the
 *   order they are drawn (for the highlight)
 * @position CommandPalette's auto-grouping (core: "Auto-grouping by auxiliaryData.group is preserved"). Items that share
 *   a group gather under one heading; groups keep the order in which their first item arrived; ungrouped items form a
 *   run with no heading at the position of the first one. Never exported.
 */
import type {SearchableItem} from '../../internal/searchSource';

export type ResultRow =
  | {readonly kind: 'heading'; readonly key: string; readonly label: string}
  | {readonly kind: 'item'; readonly item: SearchableItem};

export function groupResults(items: ReadonlyArray<SearchableItem>): {
  rows: ResultRow[];
  ordered: SearchableItem[];
} {
  const buckets = new Map<string, SearchableItem[]>();
  const order: Array<{group: string | undefined; key: string}> = [];
  items.forEach(item => {
    const group = item.auxiliaryData?.group;
    const key = group === undefined ? '' : `g:${group}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = [];
      buckets.set(key, bucket);
      order.push({group, key});
    }
    bucket.push(item);
  });
  const rows: ResultRow[] = [];
  const ordered: SearchableItem[] = [];
  order.forEach(({group, key}) => {
    if (group !== undefined) {
      rows.push({kind: 'heading', key: `heading:${group}`, label: group});
    }
    (buckets.get(key) ?? []).forEach(item => {
      rows.push({kind: 'item', item});
      ordered.push(item);
    });
  });
  return {rows, ordered};
}
