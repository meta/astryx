// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file geometry.ts
 * @input Emitted loops (from harness.loopsOfD)
 * @output Exports crossings, pairClearance and selfTouches
 * @position Internal to Lab tests; checks independent of the renderer's own guards
 *
 * Grid-indexed checks over emitted loops: segment crossings and
 * loop-to-loop clearance.
 */

import type {Loop, Point} from '../format/types';

interface IndexedSegment {
  li: number;
  k: number;
  n: number;
  a: Point;
  b: Point;
}

function segIndex(loops: Loop[], cell: number) {
  const grid = new Map<number, IndexedSegment[]>();
  const segs: IndexedSegment[] = [];
  loops.forEach((l, li) => {
    for (let k = 0; k < l.length; k++) {
      const a = l[k];
      const b = l[(k + 1) % l.length];
      const s: IndexedSegment = {li, k, n: l.length, a, b};
      segs.push(s);
      const cx0 = Math.floor(Math.min(a[0], b[0]) / cell);
      const cx1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const cy0 = Math.floor(Math.min(a[1], b[1]) / cell);
      const cy1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let x = cx0; x <= cx1; x++) {
        for (let y = cy0; y <= cy1; y++) {
          const key = x * 4096 + y;
          let list = grid.get(key);
          if (!list) {
            list = [];
            grid.set(key, list);
          }
          list.push(s);
        }
      }
    }
  });
  return {grid, segs, cell};
}

function orient(p: Point, q: Point, r: Point): number {
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
}

function properCross(s: IndexedSegment, t: IndexedSegment): boolean {
  const o1 = orient(s.a, s.b, t.a);
  const o2 = orient(s.a, s.b, t.b);
  const o3 = orient(t.a, t.b, s.a);
  const o4 = orient(t.a, t.b, s.b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** Proper crossings between non-adjacent segments, in one loop or between loops. Clean geometry has 0. */
export function crossings(loops: Loop[]): number {
  const {grid} = segIndex(loops, 1);
  const seen = new Set<string>();
  let count = 0;
  for (const list of grid.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const s = list[i];
        const t = list[j];
        if (s.li === t.li) {
          const d = Math.abs(s.k - t.k);
          if (d <= 1 || d === s.n - 1) {
            continue;
          }
        }
        const key =
          s.li < t.li || (s.li === t.li && s.k < t.k)
            ? `${s.li}:${s.k}|${t.li}:${t.k}`
            : `${t.li}:${t.k}|${s.li}:${s.k}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        if (properCross(s, t)) {
          count++;
        }
      }
    }
  }
  return count;
}

function pointSeg(p: Point, s: IndexedSegment): number {
  const dx = s.b[0] - s.a[0];
  const dy = s.b[1] - s.a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - s.a[0] - t * dx, p[1] - s.a[1] - t * dy);
}

/** The smallest distance between each pair of loops closer than cap, keyed `"i|j"` with i < j. */
export function pairClearance(loops: Loop[], cap: number): Map<string, number> {
  const {grid, cell} = segIndex(loops, 1);
  const r = Math.ceil(cap / cell);
  const out = new Map<string, number>();
  loops.forEach((l, li) => {
    for (const p of l) {
      const cx = Math.floor(p[0] / cell);
      const cy = Math.floor(p[1] / cell);
      for (let x = cx - r; x <= cx + r; x++) {
        for (let y = cy - r; y <= cy + r; y++) {
          const list = grid.get(x * 4096 + y);
          if (!list) {
            continue;
          }
          for (const s of list) {
            if (s.li === li) {
              continue;
            }
            const d = pointSeg(p, s);
            if (d >= cap) {
              continue;
            }
            const key = li < s.li ? `${li}|${s.li}` : `${s.li}|${li}`;
            const prev = out.get(key);
            if (prev === undefined || d < prev) {
              out.set(key, d);
            }
          }
        }
      }
    }
  });
  return out;
}

/**
 * True when a loop already touches itself: two points at least 4 steps apart
 * along the loop are within tol. Path data rounds to 0.01u, so a touch can
 * round into a crossing.
 */
export function selfTouches(loops: Loop[], tol: number): boolean {
  for (const l of loops) {
    const n = l.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 4; j < n; j++) {
        if (i + n - j < 4) {
          continue;
        }
        if (
          Math.abs(l[i][0] - l[j][0]) < tol &&
          Math.abs(l[i][1] - l[j][1]) < tol
        ) {
          return true;
        }
      }
    }
  }
  return false;
}
