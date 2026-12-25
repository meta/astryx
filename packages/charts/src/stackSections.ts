// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file stackSections.ts
 * @input The series a tooltip shows
 * @output The stack name of each bar series in a grouped stack
 * @position Package-internal; ChartTooltip calls it once per series change
 */

import type {SeriesDef} from './types';

/**
 * The stack name of each shown bar series in a grouped stack: a bar group
 * whose shown bar series use two or more stack names. Undefined when the
 * shown series hold no grouped stack. Empty names do not stack, so they count
 * as no stack.
 */
export function groupedStacks(
  series: readonly SeriesDef[],
): Map<SeriesDef, string> | undefined {
  const names = new Map<unknown, Set<unknown>>();
  for (const {type, layout} of series) {
    if (type === 'bar' && layout.group && layout.stack) {
      names.set(
        layout.group,
        (names.get(layout.group) ?? new Set()).add(layout.stack),
      );
    }
  }
  let stacks: Map<SeriesDef, string> | undefined;
  for (const s of series) {
    const {group, stack} = s.layout;
    if (s.type === 'bar' && stack && (names.get(group)?.size ?? 0) > 1) {
      (stacks ??= new Map()).set(s, stack);
    }
  }
  return stacks;
}
