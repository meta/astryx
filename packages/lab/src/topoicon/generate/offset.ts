// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file offset.ts
 * @input Loops and masters in grid units, and a weight delta in units
 * @output Exports offsetLoop, offsetMaster, isDot, holeRole and FILLED_RULE
 * @position Internal to Lab; the weight stage of renderer.ts
 *
 * A miter-join polygon offsetter with spur cleanup. It is not a boolean
 * engine: topology changes under offset (a hole that dies, two surfaces that
 * merge) are kept out by the critical caps, and the renderer backs the delta
 * off when an offset fails.
 */

import {
  type RenderMaster,
  cleanLoop,
  copyPaint,
  firstCrossing,
  loopArea,
  loopSelfIntersects,
  perimeter,
  pointInLoop,
  segIntersection,
  signedArea,
} from './geometry';
import type {Loop, Point, Surface} from '../format/types';

/** Maximum miter length, in units of `|delta|`. */
const MITER_LIMIT = 4;
/**
 * Largest single offset step. One big miter offset folds badly at concave
 * features and converges poorly near collapse. Small steps erode the way a
 * level set does, and the cleanup trims each step correctly. Convex corners
 * and smooth curves get the same result as one step.
 */
const OFFSET_STEP = 0.25;

/**
 * Offsets a closed loop by `delta` along its outward normal. The winding
 * gives the outward side, so callers pass `+delta` for outer loops and
 * `-delta` for holes (a hole then shrinks as the weight grows).
 * @returns the offset loop, or null when it collapses
 */
export function offsetLoop(loop: Loop, delta: number): Loop | null {
  if (delta === 0) {
    return cleanLoop(loop);
  }
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / OFFSET_STEP));
  const step = delta / steps;
  let cur: Loop | null = loop;
  for (let i = 0; i < steps; i++) {
    cur = offsetLoopSingle(cur, step);
    if (!cur) {
      return null;
    }
  }
  return cur;
}

function offsetLoopSingle(loop: Loop, delta: number): Loop | null {
  const pts = cleanLoop(loop);
  if (pts.length < 3) {
    return null;
  }
  if (delta === 0) {
    return pts;
  }
  const n = pts.length;
  const area = signedArea(pts);
  if (Math.abs(area) < 1e-12) {
    return null;
  }
  // A clockwise loop (area < 0) has its interior on the right of each edge,
  // so the outward normal is the left normal (dy, -dx) in y-down space.
  const sgn = area < 0 ? 1 : -1;
  const normals: Array<Point | null> = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-12) {
      normals.push(null);
      continue;
    }
    normals.push([(sgn * dy) / len, (-sgn * dx) / len]);
  }
  let out: Loop = [];
  const maxMiter = MITER_LIMIT * Math.abs(delta);
  for (let j = 0; j < n; j++) {
    const p = pts[j];
    const nPrev = normals[(j - 1 + n) % n];
    const nNext = normals[j];
    if (!nPrev || !nNext) {
      out.push([p[0], p[1]]);
      continue;
    }
    // Intersect the two offset edge lines that meet at p.
    const pPrev = pts[(j - 1 + n) % n];
    const e1x = p[0] - pPrev[0];
    const e1y = p[1] - pPrev[1];
    const e2x = pts[(j + 1) % n][0] - p[0];
    const e2y = pts[(j + 1) % n][1] - p[1];
    const q1x = pPrev[0] + delta * nPrev[0];
    const q1y = pPrev[1] + delta * nPrev[1];
    const q2x = p[0] + delta * nNext[0];
    const q2y = p[1] + delta * nNext[1];
    const det = e1x * e2y - e1y * e2x;
    let ix: number;
    let iy: number;
    if (Math.abs(det) < 1e-12) {
      // Near-parallel edges: a bevel at the mean of the two offset points.
      ix = (q1x + e1x + q2x) / 2;
      iy = (q1y + e1y + q2y) / 2;
    } else {
      const rx = q2x - q1x;
      const ry = q2y - q1y;
      const t = (rx * e2y - ry * e2x) / det;
      ix = q1x + t * e1x;
      iy = q1y + t * e1y;
    }
    if (!isFinite(ix) || !isFinite(iy)) {
      return null;
    }
    const mx = ix - p[0];
    const my = iy - p[1];
    const mLen = Math.hypot(mx, my);
    if (mLen > maxMiter && mLen > 0) {
      ix = p[0] + (mx / mLen) * maxMiter;
      iy = p[1] + (my / mLen) * maxMiter;
    }
    out.push([ix, iy]);
  }
  out = cleanLoop(out);
  if (out.length < 3) {
    return null;
  }
  if (loopArea(out) < 1e-9) {
    return null;
  }
  // A raw miter offset folds at concave notches narrower than 2 * delta.
  const cleaned = cleanupOffsetLoop(out);
  if (!cleaned || cleaned.length < 3) {
    return null;
  }
  if (loopArea(cleaned) < 1e-9) {
    return null;
  }
  return cleaned;
}

/** |Signed area| of the chain pts[from..to], closed through x. */
function chainArea(pts: Loop, from: number, to: number, x: Point): number {
  const chain: Loop = [x];
  for (let i = from; i <= to; i++) {
    chain.push(pts[i]);
  }
  return Math.abs(signedArea(chain));
}

/**
 * Removes folded spurs from a raw miter offset. At each crossing it drops
 * the smaller chain between the crossing segments and inserts the crossing
 * point, so the boundary cuts across the notch mouth as a true offset does.
 * @returns the cleaned loop, or null when it degenerates or does not converge
 */
function cleanupOffsetLoop(loop: Loop): Loop | null {
  let pts = loop.slice();
  for (let iter = 0; iter < 200; iter++) {
    const n = pts.length;
    if (n < 3) {
      return null;
    }
    const found = firstCrossing(pts);
    if (!found) {
      return pts;
    }
    const a = found.i;
    const b = found.j;
    const x = segIntersection(
      pts[a],
      pts[(a + 1) % n],
      pts[b],
      pts[(b + 1) % n],
    );
    if (!x || !isFinite(x[0]) || !isFinite(x[1])) {
      return null;
    }
    const areaFwd = chainArea(pts, a + 1, b, x);
    const wrapPts: Loop = [];
    for (let w = b + 1; w < n; w++) {
      wrapPts.push(pts[w]);
    }
    for (let w = 0; w <= a; w++) {
      wrapPts.push(pts[w]);
    }
    const areaWrap = Math.abs(signedArea([x, ...wrapPts]));
    const next: Loop = [];
    if (areaFwd <= areaWrap) {
      for (let k = 0; k <= a; k++) {
        next.push(pts[k]);
      }
      next.push(x);
      for (let l = b + 1; l < n; l++) {
        next.push(pts[l]);
      }
    } else {
      next.push(x);
      for (let m = a + 1; m <= b; m++) {
        next.push(pts[m]);
      }
    }
    pts = cleanLoop(next);
  }
  return null;
}

// A dot is a small, compact, hole-free surface: a period, a status dot, a
// calendar day. Designers keep detail dots the same size at every weight.
// In an icon made only of dots (an ellipsis, a grip) the dots are the body,
// so they offset.
const DOT_MAX_U = 3.2;
/** Ink area as a share of the inscribed-ellipse area. */
const DOT_MIN_FILL = 0.6;

/** True for a small, compact surface with no holes. */
export function isDot(surface: Pick<Surface, 'outer' | 'holes'>): boolean {
  if (surface.holes.length) {
    return false;
  }
  const pts = surface.outer;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (p[0] < x0) {
      x0 = p[0];
    }
    if (p[0] > x1) {
      x1 = p[0];
    }
    if (p[1] < y0) {
      y0 = p[1];
    }
    if (p[1] > y1) {
      y1 = p[1];
    }
  }
  const w = x1 - x0;
  const h = y1 - y0;
  if (Math.max(w, h) > DOT_MAX_U) {
    return false;
  }
  return loopArea(pts) >= DOT_MIN_FILL * (Math.PI / 4) * w * h;
}

/**
 * How a filled glyph changes weight. Knockouts (thin holes such as a
 * calendar grid or a check cut into a disc) are its strokes: they widen by
 * `knockout` x delta per side. The silhouette moves by `silhouette` x delta.
 * Dot knockouts keep their size and counters follow the silhouette. The
 * values match drawn filled masters at weights 300 to 700.
 */
export interface FilledRule {
  silhouette: number;
  knockout: number;
  knockoutMaxWidth: number;
}

export const FILLED_RULE: Readonly<FilledRule> = {
  silhouette: 1,
  knockout: 1,
  knockoutMaxWidth: 3.2,
};

export type HoleRole = 'knockout' | 'dot' | 'counter';

/** The role of one hole of a filled glyph. A hole with another part inside it is a knockout ring. */
export function holeRole(
  hole: Loop,
  rule: Readonly<FilledRule>,
  innerPoints?: Point[] | null,
): HoleRole {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of hole) {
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
  const ext = Math.max(b[2] - b[0], b[3] - b[1]);
  const wid = Math.min(b[2] - b[0], b[3] - b[1]);
  if (ext <= 4.4 && wid >= 0.7 * ext) {
    return 'dot';
  }
  const width =
    (2 * Math.abs(signedArea(hole))) / Math.max(perimeter(hole), 1e-9);
  if (width <= rule.knockoutMaxWidth) {
    return 'knockout';
  }
  for (const p of innerPoints || []) {
    if (pointInLoop(p, hole)) {
      return 'knockout';
    }
  }
  return 'counter';
}

export type OffsetResult =
  {master: RenderMaster; reason?: undefined} | {master: null; reason: string};

/**
 * Offsets every loop: outer loops by `+delta`, holes by `-delta`. Dots keep
 * their size unless `protectDots` is false. With a filled rule, holes move
 * by their role.
 */
export function offsetMaster(
  master: RenderMaster,
  delta: number,
  protectDots?: boolean,
  filledRule?: Readonly<FilledRule> | null,
): OffsetResult {
  const out: RenderMaster = {surfaces: [], critical: master.critical || null};
  const dots = master.surfaces.map(isDot);
  const innerPoints = filledRule ? master.surfaces.map(s => s.outer[0]) : null;
  const hasBody = dots.indexOf(false) >= 0;
  for (let si = 0; si < master.surfaces.length; si++) {
    const s = master.surfaces[si];
    if (protectDots !== false && hasBody && dots[si]) {
      const kept: Surface = {outer: s.outer.slice(), holes: []};
      copyPaint(s, kept);
      out.surfaces.push(kept);
      continue;
    }
    const outerDelta = filledRule ? delta * filledRule.silhouette : delta;
    const outer =
      Math.abs(outerDelta) < 1e-9
        ? s.outer.slice()
        : offsetLoop(s.outer, outerDelta);
    if (!outer) {
      return {
        master: null,
        reason: 'surface ' + si + ' collapsed at delta ' + delta,
      };
    }
    if (loopSelfIntersects(outer)) {
      return {
        master: null,
        reason:
          'surface ' + si + ' outer loop self-intersects at delta ' + delta,
      };
    }
    const holes: Loop[] = [];
    for (let hi = 0; hi < s.holes.length; hi++) {
      let holeDelta = -delta;
      if (filledRule) {
        const role = holeRole(s.holes[hi], filledRule, innerPoints);
        holeDelta =
          role === 'knockout'
            ? delta * filledRule.knockout
            : role === 'dot'
              ? 0
              : -delta * filledRule.silhouette;
      }
      const hole =
        Math.abs(holeDelta) < 1e-9
          ? s.holes[hi].slice()
          : offsetLoop(s.holes[hi], holeDelta);
      // Inside the topology cap a hole cannot collapse, so a collapse is a
      // failure and the caller backs the delta off. Real hole deaths belong
      // to the size stage.
      if (!hole) {
        return {
          master: null,
          reason:
            'surface ' + si + ' hole ' + hi + ' collapsed at delta ' + delta,
        };
      }
      if (loopSelfIntersects(hole)) {
        return {
          master: null,
          reason:
            'surface ' +
            si +
            ' hole ' +
            hi +
            ' self-intersects at delta ' +
            delta,
        };
      }
      holes.push(hole);
    }
    const c: Surface = {outer, holes};
    copyPaint(s, c);
    out.surfaces.push(c);
  }
  return {master: out};
}
