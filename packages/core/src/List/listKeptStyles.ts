// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file listKeptStyles.ts
 * @input None
 * @output `keepStyles` and `takeKeptStyles`: the record of what a leaving
 *   List row showed on screen, which ListItem writes and the row's exit reads
 * @position Internal leaf module. List/listLayoutUpdates.ts writes the record
 *   and List/listLayoutTracker.ts reads it, so the tracker imports nothing
 *   from List/listLayoutUpdates.ts, which imports it.
 */

import {sharedWeakMap} from '../utils/sharedRealm';

/**
 * The inline styles that a leaving row and its parts showed as they left,
 * such as a swipe's travel. `keepPresentation` records them, and the row's
 * exit writes them back.
 */
// Shared by every copy of Core: a ListItem keeps a leaving row's presentation,
// and its List writes it back as the row exits.
const keptStyles = sharedWeakMap<
  HTMLElement,
  ReadonlyArray<readonly [HTMLElement | SVGElement, string]>
>('list/list-layout-updates/kept-styles', 1);

/** Records the inline styles that `row` and its parts showed as it left. */
export function keepStyles(
  row: HTMLElement,
  styled: ReadonlyArray<readonly [HTMLElement | SVGElement, string]>,
): void {
  keptStyles.set(row, styled);
}

/**
 * The inline styles `keepPresentation` recorded for `row`, which its exit
 * writes back. The record is dropped as it is read.
 */
export function takeKeptStyles(
  row: HTMLElement,
): ReadonlyArray<readonly [HTMLElement | SVGElement, string]> {
  const styles = keptStyles.get(row) ?? [];
  keptStyles.delete(row);
  return styles;
}
