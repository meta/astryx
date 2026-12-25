// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file nearestX.ts
 * @input Resolved layout points per series
 * @output A lookup that returns the point nearest a plot x, the same point a
 *   scan of every series in order returns
 * @position Package-private. Chart keeps the index of its current layout and
 *   scans until it exists.
 */

import type {ChartPointerEvent, ResolvedPoint} from './types';

export type NearestX = (x: number) => ChartPointerEvent['nearest'];

/** The first index whose value is not below `x`. */
function lowerBound(xs: Float64Array, x: number): number {
  let lo = 0;
  let hi = xs.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (xs[mid] < x) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/** Chart's nearest-x rule: the first point in scan order at the smallest distance. */
export function scanNearestX(
  resolved: ReadonlyMap<string, readonly ResolvedPoint[]>,
  x: number,
): ChartPointerEvent['nearest'] {
  let nearest: ChartPointerEvent['nearest'] = null;
  let best = Infinity;
  for (const [seriesKey, points] of resolved) {
    for (const p of points) {
      const distance = Math.abs(p.px - x);
      if (distance < best) {
        best = distance;
        nearest = {...p, seriesKey};
      }
    }
  }
  return nearest;
}

/**
 * The point count from which a layout gets an index. Below it, a scan costs
 * about 0.15 ms per move or less with 4x CPU throttling in Chromium.
 */
export const INDEX_MIN_POINTS = 1000;

/** Whether a layout has enough points for an index. */
export function needsIndex(
  resolved: ReadonlyMap<string, readonly ResolvedPoint[]>,
): boolean {
  let count = 0;
  for (const points of resolved.values()) {
    count += points.length;
  }
  return count >= INDEX_MIN_POINTS;
}

/**
 * Sorts the distinct finite x positions once. At equal distance, the point
 * that comes first in series order, then in point order, wins. A point with
 * no finite x is never nearest.
 */
export function buildNearestX(
  resolved: ReadonlyMap<string, readonly ResolvedPoint[]>,
): NearestX {
  const found: number[] = [];
  for (const points of resolved.values()) {
    for (const p of points) {
      if (Number.isFinite(p.px)) {
        found.push(p.px);
      }
    }
  }
  const all = Float64Array.from(found).sort();
  const xs = all.filter((px, i) => i === 0 || px !== all[i - 1]);
  // The first point in scan order at each x owns it, with its scan rank.
  const owners: [rank: number, point: ResolvedPoint, seriesKey: string][] =
    new Array(xs.length);
  let rank = 0;
  for (const [seriesKey, points] of resolved) {
    let slot = 0;
    for (const p of points) {
      if (Number.isFinite(p.px)) {
        // A series in x order finds its next point at the same or the next slot.
        if (xs[slot] !== p.px) {
          slot = xs[slot + 1] === p.px ? slot + 1 : lowerBound(xs, p.px);
        }
        owners[slot] ??= [rank++, p, seriesKey];
      }
    }
  }

  return x => {
    const at = lowerBound(xs, x);
    const best = Math.min(
      Math.abs((xs[at - 1] ?? Infinity) - x),
      Math.abs((xs[at] ?? Infinity) - x),
    );
    // A scan starts from Infinity and keeps only a smaller distance, so a
    // NaN or infinite distance never picks a point.
    if (!(best < Infinity)) {
      return null;
    }
    // Rounding can give different x positions the same distance. A scan
    // counts them as a tie, so the lowest rank among them wins.
    let win = owners[Math.abs(xs[at - 1] - x) === best ? at - 1 : at];
    for (let j = at - 1; Math.abs(xs[j] - x) === best; j--) {
      if (owners[j][0] < win[0]) {
        win = owners[j];
      }
    }
    for (let j = at; Math.abs(xs[j] - x) === best; j++) {
      if (owners[j][0] < win[0]) {
        win = owners[j];
      }
    }
    return {...win[1], seriesKey: win[2]};
  };
}
