// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file geometry.ts
 * @input Loops and masters in grid units
 * @output Exports the render master shapes and the polygon helpers of the
 *   renderer: area, bounds, crossings, loop cleanup and affine transforms
 * @position Internal to Lab; used by renderer.ts, offset.ts and roundness.ts
 *
 * Loops are closed point lists on the 24u grid, y-down. The helpers accept
 * a duplicated closing point.
 */

import type {Critical, ExactPath, Loop, Point, Surface} from './types';

/** Size of the model grid, in units. */
export const GRID = 24;
/** A matrix with `|det|` below this value is degenerate. */
export const DET_EPS = 1e-6;

/** The coordinate of a master on the weight, size and roundness axes. */
export interface MasterAxes {
  weight?: number | null;
  size?: number | null;
  roundness?: number;
}

/** A master with decoded loops, as the render stages read it. */
export interface RenderMaster {
  surfaces: Surface[];
  critical?: Critical | null;
  exact?: ExactPath[];
  axes?: MasterAxes;
  /** Masters drawn at other roundness values. */
  anchors?: RenderMaster[];
  /** `false` keeps the whole master out of the roundness axis. */
  round?: boolean;
  role?: string;
}

/** `[x0, y0, x1, y1]`. */
export type Bounds = [number, number, number, number];

/** The paint properties that a surface copy keeps. */
type Paint = Pick<Surface, 'depth' | 'opacity' | 'role'>;

/** Copies depth, opacity and role, when they are set. */
export function copyPaint(from: Paint, to: Paint): void {
  if (from.depth !== undefined) {
    to.depth = from.depth;
  }
  if (from.opacity !== undefined) {
    to.opacity = from.opacity;
  }
  if (from.role !== undefined) {
    to.role = from.role;
  }
}

/** Surveyor area. Negative is clockwise on screen (y-down), the winding of outer loops. */
export function signedArea(poly: Loop): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += (q[0] - p[0]) * (q[1] + p[1]);
  }
  return a / 2;
}

export function loopArea(poly: Loop): number {
  return Math.abs(signedArea(poly));
}

/** Total ink area: the outer loops minus their holes. */
export function inkArea(master: {
  surfaces: Array<Pick<Surface, 'outer' | 'holes'>>;
}): number {
  let total = 0;
  for (const s of master.surfaces) {
    total += loopArea(s.outer);
    for (const h of s.holes) {
      total -= loopArea(h);
    }
  }
  return total;
}

export function centroid(poly: Loop): Point {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p[0];
    y += p[1];
  }
  return [x / poly.length, y / poly.length];
}

/** Drops consecutive duplicate points and a duplicated closing point. */
export function cleanLoop(loop: Loop): Loop {
  const out: Loop = [];
  for (const p of loop) {
    const q = out[out.length - 1];
    if (!q || Math.abs(p[0] - q[0]) > 1e-9 || Math.abs(p[1] - q[1]) > 1e-9) {
      out.push([p[0], p[1]]);
    }
  }
  if (out.length > 1) {
    const f = out[0];
    const l = out[out.length - 1];
    if (Math.abs(f[0] - l[0]) <= 1e-9 && Math.abs(f[1] - l[1]) <= 1e-9) {
      out.pop();
    }
  }
  return out;
}

export function cloneLoop(loop: Loop): Loop {
  return loop.map((p): Point => [p[0], p[1]]);
}

export function cloneMaster(master: RenderMaster): RenderMaster {
  return {
    surfaces: master.surfaces.map(s => {
      const c: Surface = {
        outer: cloneLoop(s.outer),
        holes: s.holes.map(cloneLoop),
      };
      copyPaint(s, c);
      return c;
    }),
    critical: master.critical || null,
  };
}

export function perimeter(pts: Loop): number {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    p += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return p;
}

/** Even-odd point-in-polygon test. */
export function pointInLoop(pt: Point, loop: Loop): boolean {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i];
    const b = loop[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

/** Intersection point of the lines ab and cd, or null when they are parallel. */
export function segIntersection(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): Point | null {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) {
    return null;
  }
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / denom;
  return [a[0] + t * rx, a[1] + t * ry];
}

function orient(p: Point, q: Point, r: Point): number {
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
}

/** Proper crossing of the segments ab and cd. The caller tests only non-adjacent pairs. */
export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 > 0 !== o2 > 0 && o3 > 0 !== o4 > 0;
}

interface SegmentBoxes {
  x0: Float64Array;
  x1: Float64Array;
  y0: Float64Array;
  y1: Float64Array;
  /** Segment indices sorted by `x0`. */
  order: number[];
}

function segmentBoxes(loop: Loop): SegmentBoxes {
  const n = loop.length;
  const x0 = new Float64Array(n);
  const x1 = new Float64Array(n);
  const y0 = new Float64Array(n);
  const y1 = new Float64Array(n);
  const order = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % n];
    x0[i] = a[0] < b[0] ? a[0] : b[0];
    x1[i] = a[0] < b[0] ? b[0] : a[0];
    y0[i] = a[1] < b[1] ? a[1] : b[1];
    y1[i] = a[1] < b[1] ? b[1] : a[1];
    order[i] = i;
  }
  order.sort((p, q) => x0[p] - x0[q]);
  return {x0, x1, y0, y1, order};
}

/**
 * The crossing pair of non-adjacent segments with the smallest `i`, then the
 * smallest `j` (`i < j`): the pair that a scan of every pair in order finds
 * first. A sweep over x tests only pairs whose bounding boxes overlap.
 */
export function firstCrossing(loop: Loop): {i: number; j: number} | null {
  const n = loop.length;
  if (n < 4) {
    return null;
  }
  const {x0, x1, y0, y1, order} = segmentBoxes(loop);
  let bestI = -1;
  let bestJ = -1;
  let active: number[] = [];
  for (let k = 0; k < n; k++) {
    const s = order[k];
    const keep: number[] = [];
    for (const t of active) {
      if (x1[t] < x0[s]) {
        continue;
      }
      keep.push(t);
      if (y1[t] < y0[s] || y1[s] < y0[t]) {
        continue;
      }
      const lo = s < t ? s : t;
      const hi = s < t ? t : s;
      if (hi - lo < 2 || (lo === 0 && hi === n - 1)) {
        continue;
      }
      if (bestI >= 0 && (lo > bestI || (lo === bestI && hi > bestJ))) {
        continue;
      }
      if (
        segmentsCross(
          loop[lo],
          loop[(lo + 1) % n],
          loop[hi],
          loop[(hi + 1) % n],
        )
      ) {
        bestI = lo;
        bestJ = hi;
      }
    }
    keep.push(s);
    active = keep;
  }
  return bestI < 0 ? null : {i: bestI, j: bestJ};
}

/** True when two non-adjacent segments of the loop cross. */
export function loopSelfIntersects(loop: Loop): boolean {
  return firstCrossing(loop) !== null;
}

/** Bounds of the outer loops. */
export function masterBounds(master: {
  surfaces: Array<Pick<Surface, 'outer'>>;
}): Bounds {
  const b: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of master.surfaces) {
    for (const p of s.outer) {
      if (p[0] < b[0]) {
        b[0] = p[0];
      }
      if (p[1] < b[1]) {
        b[1] = p[1];
      }
      if (p[0] > b[2]) {
        b[2] = p[0];
      }
      if (p[1] > b[3]) {
        b[3] = p[1];
      }
    }
  }
  return b;
}

/** Applies `[a, b, c, d, e, f]`: `x' = a*x + c*y + e`, `y' = b*x + d*y + f`. */
export function applyMatrixToLoop(loop: Loop, m: readonly number[]): Loop {
  return loop.map((p): Point => [
    m[0] * p[0] + m[2] * p[1] + m[4],
    m[1] * p[0] + m[3] * p[1] + m[5],
  ]);
}

export function applyMatrix(
  master: RenderMaster,
  m: readonly number[],
): RenderMaster {
  return {
    surfaces: master.surfaces.map(s => {
      const c: Surface = {
        outer: applyMatrixToLoop(s.outer, m),
        holes: s.holes.map(h => applyMatrixToLoop(h, m)),
      };
      copyPaint(s, c);
      return c;
    }),
    critical: master.critical || null,
  };
}

/**
 * Checks an affine matrix and returns its determinant.
 * @throws {TypeError} when it is not six finite numbers
 * @throws {RangeError} when it is degenerate: a zero scale collapses topology
 */
export function checkMatrix(m: unknown): number {
  if (
    !Array.isArray(m) ||
    m.length !== 6 ||
    m.some((v: unknown) => typeof v !== 'number' || !isFinite(v))
  ) {
    throw new TypeError(
      'transform must be an affine matrix [a, b, c, d, e, f] of finite numbers',
    );
  }
  const v = m as number[];
  const det = v[0] * v[3] - v[1] * v[2];
  if (Math.abs(det) < DET_EPS) {
    throw new RangeError(
      'degenerate transform matrix (|det| = ' +
        Math.abs(det) +
        ' < ' +
        DET_EPS +
        '): a zero scale collapses topology, so ' +
        'degenerate matrices are rejected, not clamped',
    );
  }
  return det;
}
