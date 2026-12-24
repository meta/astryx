// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeBars.ts
 * @input Chart rows, the bar data keys, a time domain, the plot width, the
 *   other marks' overhang, and for inspection the pointer and group centers
 * @output The time-bar slot, group width and range inset; each bar's place in
 *   its group; the selected group under the pointer; and its hover tint
 * @position Package-internal; Chart's layout, the bar mark and ChartTooltip
 *   read it on a time axis
 */

import {timeInstant} from './timeScale';

/** The padding an ordinary category band takes on each side, as a share of its step. */
export const CATEGORY_PADDING = 0.2;
/** The gutter between bars of one group, as a share of the group width. */
export const GROUP_GUTTER = 0.05;
/** How far the hover tint reaches past a group on each side, in CSS pixels. */
export const TINT_PAD = 8;

/**
 * The distinct instants of the rows that take part in the bar width budget:
 * a valid x inside the inclusive domain, and an own property for at least one
 * bar data key, whatever its value. Ascending.
 */
export function barInstants(
  data: readonly Record<string, unknown>[],
  xKey: string,
  barKeys: readonly string[],
  domain: readonly [number, number],
): number[] {
  const lo = Math.min(domain[0], domain[1]);
  const hi = Math.max(domain[0], domain[1]);
  const seen = new Set<number>();
  for (const row of data) {
    if (!barKeys.some(key => Object.hasOwn(row, key))) {
      continue;
    }
    const instant = timeInstant(row[xKey]);
    if (instant >= lo && instant <= hi) {
      seen.add(instant);
    }
  }
  return [...seen].sort((a, b) => a - b);
}

/** The smallest positive difference between ascending distinct instants. */
export function smallestGap(instants: readonly number[]): number | null {
  let gap = Infinity;
  for (let i = 1; i < instants.length; i++) {
    gap = Math.min(gap, instants[i] - instants[i - 1]);
  }
  return Number.isFinite(gap) ? gap : null;
}

export interface TimeBarBudget {
  /** The inset at each physical end of the x range, in CSS pixels. */
  readonly inset: number;
  /** The width of one whole bar group, in CSS pixels; 0 draws no bars. */
  readonly groupWidth: number;
}

/**
 * The inset and group width of time bars. Two or more instants: one slot is
 * the smallest gap through the final scale; the group takes an ordinary
 * category bar's share of it, and each end reserves half a group plus the
 * category outer padding, or the other marks' overhang when that is larger,
 * at most half the plot. One instant: the group is one ordinary category's
 * width in the plot, and each end reserves half of it; a range that the
 * overhang collapses on a domain with a span draws no bars. No instant: only
 * the overhang.
 */
export function timeBarBudget({
  instants,
  domain,
  width,
  overhang,
}: {
  instants: readonly number[];
  domain: readonly [number, number];
  width: number;
  overhang: number;
}): TimeBarBudget {
  const half = width / 2;
  const other = Math.max(0, overhang);
  if (!(width > 0)) {
    return {inset: 0, groupWidth: 0};
  }
  if (instants.length === 0) {
    return {inset: Math.min(half, other), groupWidth: 0};
  }
  const fill = 1 - CATEGORY_PADDING;
  if (instants.length === 1) {
    // One category in a band of `width`: step = width / (1 + padding).
    const groupWidth = (fill * width) / (1 + CATEGORY_PADDING);
    const inset = Math.min(half, Math.max(groupWidth / 2, other));
    // A range collapsed by the overhang draws no bars when the domain has a
    // span. An equal domain maps every value to the middle, so the bar stays.
    const collapsed = !(width - 2 * inset > 0) && domain[0] !== domain[1];
    return {inset, groupWidth: collapsed ? 0 : groupWidth};
  }
  const gap = smallestGap(instants) ?? 0;
  const span = Math.abs(domain[1] - domain[0]);
  if (!(gap > 0) || !(span > 0)) {
    return {inset: Math.min(half, other), groupWidth: 0};
  }
  // Each end reserves (fill / 2 + padding) slots: the same edge a category
  // band leaves before its first bar's center.
  const reserve = fill / 2 + CATEGORY_PADDING;
  let slot = (gap * width) / (span + 2 * reserve * gap);
  let inset = reserve * slot;
  if (inset < other) {
    inset = Math.min(half, other);
    slot = (gap * (width - 2 * inset)) / span;
  }
  return {inset, groupWidth: Math.max(0, fill * slot)};
}

/**
 * The width of one bar and its center's distance from the group's center,
 * for slot `index` of `count` in a group `groupWidth` wide.
 */
export function barInGroup(
  groupWidth: number,
  index: number,
  count: number,
): {width: number; offset: number} {
  if (count <= 1) {
    return {width: groupWidth, offset: 0};
  }
  const gutter = groupWidth * GROUP_GUTTER;
  const width = Math.max(0, (groupWidth - gutter * (count - 1)) / count);
  return {
    width,
    offset: -groupWidth / 2 + index * (width + gutter) + width / 2,
  };
}

/** A group of bars at one instant, as the pointer sees it. */
export interface TimeBarGroup {
  /** The group's center in plot pixels. */
  readonly center: number;
  /** The group's instant. */
  readonly instant: number;
  /** The rows at this instant, in input order, with whether each draws a bar. */
  readonly rows: readonly {index: number; hasBar: boolean}[];
}

/**
 * The group nearest the pointer by center; between equally near groups, the
 * one whose first row comes first. Returns the row the card and the tint use:
 * the first row with a drawn bar, else the first row.
 */
export function pickTimeBarRow(
  groups: readonly TimeBarGroup[],
  pointerX: number,
): {group: TimeBarGroup; index: number} | null {
  let best: TimeBarGroup | null = null;
  let bestDistance = Infinity;
  for (const group of groups) {
    const distance = Math.abs(group.center - pointerX);
    if (
      distance < bestDistance ||
      (distance === bestDistance &&
        best != null &&
        group.rows[0].index < best.rows[0].index)
    ) {
      best = group;
      bestDistance = distance;
    }
  }
  if (!best || best.rows.length === 0) {
    return null;
  }
  const withBar = best.rows.find(row => row.hasBar);
  return {group: best, index: (withBar ?? best.rows[0]).index};
}

/**
 * The hover tint of the group at `center`: the group's width plus up to 8 px
 * each side, stopped at the plot's sides and at the midpoints to the nearest
 * other group centers on screen.
 */
export function timeBarTint(
  center: number,
  groupWidth: number,
  centers: readonly number[],
  plotWidth: number,
): {x: number; width: number} {
  let left = Math.max(0, center - groupWidth / 2 - TINT_PAD);
  let right = Math.min(plotWidth, center + groupWidth / 2 + TINT_PAD);
  for (const other of centers) {
    if (other < center) {
      left = Math.max(left, (other + center) / 2);
    } else if (other > center) {
      right = Math.min(right, (other + center) / 2);
    }
  }
  return {x: left, width: Math.max(0, right - left)};
}
