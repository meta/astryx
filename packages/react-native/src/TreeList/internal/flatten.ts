// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TreeList/internal/flatten.ts
 * @input TreeList items and the set of expanded ids
 * @output The visible rows in reading order, each with its depth and whether it can expand
 * @position Private to TreeList (B14). Every ancestor's guide line runs through all of its descendants' rows, so a
 *   row at depth d draws d guides (levels 0 … d-1); the depth alone places them.
 */
import type {TreeListItemData} from '../TreeList.contract';

export interface TreeRow {
  readonly item: TreeListItemData;
  readonly depth: number;
  readonly isExpandable: boolean;
  readonly isExpanded: boolean;
}

export function isExpandable(item: TreeListItemData): boolean {
  return (item.children?.length ?? 0) > 0;
}

/** Ids of items whose data says `isExpanded: true` (the initial state; expansion is managed internally afterwards). */
export function initiallyExpanded(
  items: ReadonlyArray<TreeListItemData>,
  into: Set<string> = new Set(),
): Set<string> {
  for (const item of items) {
    if (item.isExpanded === true && isExpandable(item)) {
      into.add(item.id);
    }
    if (item.children) {
      initiallyExpanded(item.children, into);
    }
  }
  return into;
}

export function visibleRows(
  items: ReadonlyArray<TreeListItemData>,
  expanded: ReadonlySet<string>,
  depth = 0,
  into: TreeRow[] = [],
): TreeRow[] {
  for (const item of items) {
    const canExpand = isExpandable(item);
    const open = canExpand && expanded.has(item.id);
    into.push({item, depth, isExpandable: canExpand, isExpanded: open});
    if (open && item.children) {
      visibleRows(item.children, expanded, depth + 1, into);
    }
  }
  return into;
}

/** True when any item at any depth can expand: leaf rows then reserve the chevron column. */
export function hasAnyExpandable(
  items: ReadonlyArray<TreeListItemData>,
): boolean {
  return items.some(
    item =>
      isExpandable(item) ||
      (item.children ? hasAnyExpandable(item.children) : false),
  );
}
