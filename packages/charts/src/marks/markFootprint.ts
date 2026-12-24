// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/markFootprint.ts
 * @input A series definition and the test that says whether its drawn marks
 *   meet a box
 * @output The footprint test of bars, dots, line points and line segments,
 *   which an annotation label reads to decide whether it needs a backing
 * @position Package-internal; bar(), dot() and line() write a footprint and
 *   Chart reads it
 *
 * A footprint lives on the definition as an own enumerable property under a
 * registered key, so a separately evaluated copy of the package reads it, and
 * a shallow copy of the definition keeps it. It records the mark kind that
 * wrote it, and a definition of another type has none. A mark without a
 * footprint, such as an area, a candlestick, a heatmap or a WebGL mark, never
 * gives an annotation label a backing.
 */

import type {ResolvedPoint, SeriesDef} from '../types';
import type {LinePiece} from './linePath';

/** An axis-aligned box in plot coordinates. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Whether the marks a series draws at `points` meet `box`. */
export type FootprintTest = (
  points: readonly ResolvedPoint[],
  box: Box,
) => boolean;

// A registered key, so every copy of the package reads one footprint. It has
// the form of `chartsKey` but does not import the shared-slot module, so
// line() and bar() reach no link code.
const FOOTPRINT = /* @__PURE__ */ Symbol.for(
  '@astryxdesign/charts/mark-footprint/v1',
);

interface Stored {
  readonly kind: string;
  readonly meets: FootprintTest;
}

/** Attaches `meets` to `def` for the mark kind `def` has, and returns `def`. */
export function withFootprint<T extends SeriesDef>(
  def: T,
  meets: FootprintTest,
): T {
  (def as unknown as Record<symbol, Stored>)[FOOTPRINT] = {
    kind: def.type,
    meets,
  };
  return def;
}

/** The footprint test that `def` carries as its own property for its type. */
export function footprintOf(def: SeriesDef): FootprintTest | undefined {
  const stored = Object.hasOwn(def, FOOTPRINT)
    ? (def as unknown as Record<symbol, Stored | undefined>)[FOOTPRINT]
    : undefined;
  return stored?.kind === def.type ? stored.meets : undefined;
}

/**
 * Whether two boxes share an area. Boxes that only touch do not, and a box
 * with no width or no height has no area to share.
 */
export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.width > 0 &&
    a.height > 0 &&
    b.width > 0 &&
    b.height > 0 &&
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

/** `box` grown by `by` on every side. */
export function inflate(box: Box, by: number): Box {
  return {
    x: box.x - by,
    y: box.y - by,
    width: box.width + 2 * by,
    height: box.height + 2 * by,
  };
}

/**
 * Whether the segment from (x0, y0) to (x1, y1) meets `box`. The segment is
 * clipped against each edge pair in turn (Liang–Barsky).
 */
export function segmentMeetsBox(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  box: Box,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let lo = 0;
  let hi = 1;
  const edges: [number, number][] = [
    [-dx, x0 - box.x],
    [dx, box.x + box.width - x0],
    [-dy, y0 - box.y],
    [dy, box.y + box.height - y0],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) {
        return false;
      }
      continue;
    }
    const t = q / p;
    if (p < 0) {
      lo = Math.max(lo, t);
    } else {
      hi = Math.min(hi, t);
    }
    if (lo > hi) {
      return false;
    }
  }
  return true;
}

const finite = (p: ResolvedPoint): boolean =>
  Number.isFinite(p.px) && Number.isFinite(p.py);

/**
 * Footprint of round marks of `radius` centered on each finite point. A dot
 * with no radius draws nothing and covers nothing.
 */
export function dotFootprint(radius: number): FootprintTest {
  return (points, box) => {
    for (const p of points) {
      if (
        finite(p) &&
        boxesOverlap(
          {
            x: p.px - radius,
            y: p.py - radius,
            width: 2 * radius,
            height: 2 * radius,
          },
          box,
        )
      ) {
        return true;
      }
    }
    return false;
  };
}

/** Whether the box around these coordinate pairs meets `box`, edges included. */
function hullMeetsBox(p: readonly number[], box: Box): boolean {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    minX = Math.min(minX, p[i]);
    maxX = Math.max(maxX, p[i]);
    minY = Math.min(minY, p[i + 1]);
    maxY = Math.max(maxY, p[i + 1]);
  }
  return (
    maxX >= box.x &&
    minX <= box.x + box.width &&
    maxY >= box.y &&
    minY <= box.y + box.height
  );
}

// A cubic is tested as its chord once both control points lie within this
// many px of it, which is well inside the stroke.
const FLATNESS = 0.25;
const MAX_SPLITS = 16;
// The SVG default `stroke-miterlimit`, which the line keeps.
const MITER_LIMIT = 4;

/** Distance from a point to the finite segment from (x0, y0) to (x1, y1). */
function distanceToSegment(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0
      ? 0
      : Math.min(1, Math.max(0, ((px - x0) * dx + (py - y0) * dy) / lengthSq));
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}

/**
 * Whether a cubic Bézier meets `box`. Its control points bound it, so a curve
 * whose bound misses the box misses it; otherwise the curve is split in two
 * (de Casteljau) until both control points lie near the chord segment, then
 * tested as that segment. A control point beyond an end of the chord makes
 * the curve run back past that end, so it keeps the curve splitting.
 */
function cubicMeetsBox(p: readonly number[], box: Box, depth = 0): boolean {
  if (!hullMeetsBox(p, box)) {
    return false;
  }
  const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
  if (
    depth >= MAX_SPLITS ||
    Math.max(
      distanceToSegment(x1, y1, x0, y0, x3, y3),
      distanceToSegment(x2, y2, x0, y0, x3, y3),
    ) <= FLATNESS
  ) {
    return segmentMeetsBox(x0, y0, x3, y3, box);
  }
  const ax = (x0 + x1) / 2;
  const ay = (y0 + y1) / 2;
  const bx = (x1 + x2) / 2;
  const by = (y1 + y2) / 2;
  const cx = (x2 + x3) / 2;
  const cy = (y2 + y3) / 2;
  const abx = (ax + bx) / 2;
  const aby = (ay + by) / 2;
  const bcx = (bx + cx) / 2;
  const bcy = (by + cy) / 2;
  const mx = (abx + bcx) / 2;
  const my = (aby + bcy) / 2;
  return (
    cubicMeetsBox([x0, y0, ax, ay, abx, aby, mx, my], box, depth + 1) ||
    cubicMeetsBox([mx, my, bcx, bcy, cx, cy, x3, y3], box, depth + 1)
  );
}

type Direction = readonly [number, number];

function unit(dx: number, dy: number): Direction | undefined {
  const length = Math.hypot(dx, dy);
  return length > 0 ? [dx / length, dy / length] : undefined;
}

/** The direction a piece leaves its start in: toward its first distinct point. */
function startDirection(p: readonly number[]): Direction | undefined {
  for (let i = 2; i < p.length; i += 2) {
    const d = unit(p[i] - p[0], p[i + 1] - p[1]);
    if (d) {
      return d;
    }
  }
  return undefined;
}

/** The direction a piece reaches its end in: from its last distinct point. */
function endDirection(p: readonly number[]): Direction | undefined {
  const n = p.length;
  for (let i = n - 4; i >= 0; i -= 2) {
    const d = unit(p[n - 2] - p[i], p[n - 1] - p[i + 1]);
    if (d) {
      return d;
    }
  }
  return undefined;
}

/**
 * The miter that a join at (x, y) paints beyond both pieces' strokes, as the
 * corners of a convex quadrilateral: the join, the outer corner of each
 * stroke, and the miter's tip. A join that does not turn has none, and a join
 * sharper than the miter limit bevels, which stays inside both strokes.
 */
function miterAt(
  x: number,
  y: number,
  d1: Direction,
  d2: Direction,
  half: number,
): number[] | undefined {
  const cross = d1[0] * d2[1] - d1[1] * d2[0];
  const cosBetween = -(d1[0] * d2[0] + d1[1] * d2[1]);
  const sinHalf = Math.sqrt(Math.max(0, (1 - cosBetween) / 2));
  if (Math.abs(cross) < 1e-9 || sinHalf * MITER_LIMIT < 1) {
    return undefined;
  }
  // The outer normals point away from the side the line turns to.
  const s = cross > 0 ? 1 : -1;
  const n1x = s * d1[1];
  const n1y = -s * d1[0];
  const n2x = s * d2[1];
  const n2y = -s * d2[0];
  const m = unit(n1x + n2x, n1y + n2y);
  if (!m) {
    return undefined;
  }
  const tip = half / sinHalf;
  return [
    x,
    y,
    x + n1x * half,
    y + n1y * half,
    x + m[0] * tip,
    y + m[1] * tip,
    x + n2x * half,
    y + n2y * half,
  ];
}

/** Whether a convex polygon meets `box`, by separating axes. */
function convexMeetsBox(poly: readonly number[], box: Box): boolean {
  if (!hullMeetsBox(poly, box)) {
    return false;
  }
  const corners = [
    box.x,
    box.y,
    box.x + box.width,
    box.y,
    box.x + box.width,
    box.y + box.height,
    box.x,
    box.y + box.height,
  ];
  const n = poly.length;
  for (let i = 0; i < n; i += 2) {
    const ax = -(poly[(i + 3) % n] - poly[i + 1]);
    const ay = poly[(i + 2) % n] - poly[i];
    let polyMin = Infinity;
    let polyMax = -Infinity;
    let boxMin = Infinity;
    let boxMax = -Infinity;
    for (let k = 0; k < n; k += 2) {
      const v = poly[k] * ax + poly[k + 1] * ay;
      polyMin = Math.min(polyMin, v);
      polyMax = Math.max(polyMax, v);
    }
    for (let k = 0; k < 8; k += 2) {
      const v = corners[k] * ax + corners[k + 1] * ay;
      boxMin = Math.min(boxMin, v);
      boxMax = Math.max(boxMax, v);
    }
    if (polyMax < boxMin || boxMax < polyMin) {
      return false;
    }
  }
  return true;
}

/**
 * Footprint of a line drawn with `strokeWidth` through the pieces `pieces`
 * gives for its points: the same straight segments, steps and curves the
 * path paints, each grown by half the stroke, and the miter of each join.
 * A line with no stroke paints no line. With `dotRadius`, the line also
 * draws a dot at each finite point. The pieces of one set of points are
 * computed once and kept.
 */
export function lineFootprint(
  strokeWidth: number,
  dotRadius: number,
  pieces: (points: readonly ResolvedPoint[]) => readonly LinePiece[],
): FootprintTest {
  const dots = dotFootprint(dotRadius);
  const cache = new WeakMap<readonly ResolvedPoint[], readonly LinePiece[]>();
  return (points, box) => {
    if (strokeWidth > 0) {
      let drawn = cache.get(points);
      if (!drawn) {
        drawn = pieces(points);
        cache.set(points, drawn);
      }
      const half = strokeWidth / 2;
      const grown = inflate(box, half);
      // A miter reaches at most this far past the box a join can touch.
      const reach = inflate(box, half * MITER_LIMIT);
      for (let i = 0; i < drawn.length; i++) {
        const {kind, p, joined} = drawn[i];
        if (
          kind === 'line'
            ? hullMeetsBox(p, grown) &&
              segmentMeetsBox(p[0], p[1], p[2], p[3], grown)
            : cubicMeetsBox(p, grown)
        ) {
          return true;
        }
        if (
          joined &&
          p[0] >= reach.x &&
          p[0] <= reach.x + reach.width &&
          p[1] >= reach.y &&
          p[1] <= reach.y + reach.height
        ) {
          const d1 = endDirection(drawn[i - 1].p);
          const d2 = startDirection(p);
          const miter = d1 && d2 && miterAt(p[0], p[1], d1, d2, half);
          if (miter && convexMeetsBox(miter, box)) {
            return true;
          }
        }
      }
    }
    return dots(points, box);
  };
}

/**
 * Footprint of bars `width` wide, centered on each point's x, from the
 * point's y to its baseline. A bar with no height draws nothing.
 */
export function barFootprint(width: () => number): FootprintTest {
  return (points, box) => {
    const w = width();
    if (!(w > 0)) {
      return false;
    }
    for (const p of points) {
      if (
        Number.isFinite(p.px) &&
        Number.isFinite(p.py) &&
        Number.isFinite(p.py0) &&
        boxesOverlap(
          {
            x: p.px - w / 2,
            y: Math.min(p.py, p.py0),
            width: w,
            height: Math.abs(p.py0 - p.py),
          },
          box,
        )
      ) {
        return true;
      }
    }
    return false;
  };
}
