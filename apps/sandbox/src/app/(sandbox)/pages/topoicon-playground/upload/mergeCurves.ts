// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file mergeCurves.ts
 * @input Closed contours of lines and curves, in frame units
 * @output Exports `mergeCurves`: the same contours with far fewer pieces
 * @position TopoIcon playground upload; tidies what Skia returns
 *
 * Skia draws one arc as many short curves. The time of the stroke graph
 * grows with the square of the number of pieces, and a corner is easier to
 * find when it is one curve. A run of smooth curves becomes one cubic curve
 * where that stays within `TOLERANCE`.
 */

import {
  endTangent,
  pointAt,
  startTangent,
  type Segment,
} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {
  along,
  distance,
  dot,
  lineSegment,
  sub,
  turnBetween,
} from '../../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import type {Point} from '../../../../../../../../packages/lab/src/topoicon/format/types';

/** The largest distance between a curve and the pieces it replaces. */
const TOLERANCE = 0.006;
/** A shorter piece is a leftover of joining shapes. */
const LEAST_LENGTH = 0.01;
/** A larger turn between two pieces is a corner. */
const SMOOTH = (4 * Math.PI) / 180;
/** One cubic curve draws a quarter circle well, but not more. */
const MOST_TURN = (91 * Math.PI) / 180;
const SAMPLES = 4;

const isCurve = (s: Segment): boolean => s.kind === 'Q' || s.kind === 'C';

function meetSmoothly(a: Segment, b: Segment): boolean {
  const [from, to] = [endTangent(a), startTangent(b)];
  return !!from && !!to && Math.abs(turnBetween(from, to)) < SMOOTH;
}

/** Drops leftovers: the next piece starts where the last kept piece ends. */
function withoutLeftovers(segments: readonly Segment[]): Segment[] {
  const kept = segments.filter(
    s =>
      distance(s.p0, s.end) >= LEAST_LENGTH ||
      (isCurve(s) && distance(s.p0, pointAt(s, 0.5)) >= LEAST_LENGTH),
  );
  return kept.map((s, i) => ({
    ...s,
    p0: kept[(i || kept.length) - 1].end,
  }));
}

/** The cubic curve that fits a smooth run best, or null when none is near. */
function fit(run: readonly Segment[]): Segment | null {
  const first = run[0];
  const last = run[run.length - 1];
  const [t0, out] = [startTangent(first), endTangent(last)];
  if (!t0 || !out) {
    return null;
  }
  const t1: Point = [-out[0], -out[1]];
  const [p0, p3] = [first.p0, last.end];
  const points = run.flatMap(s =>
    Array.from({length: SAMPLES}, (_, i) => pointAt(s, (i + 1) / SAMPLES)),
  );
  let length = 0;
  const lengths = points.map(
    (p, i) => (length += distance(i ? points[i - 1] : p0, p)),
  );
  let at = lengths.map(v => v / length);
  // Least squares for the two handle lengths, then better parameters.
  for (let round = 0; round < 4; round++) {
    let [a, b, c, x, y] = [0, 0, 0, 0, 0];
    at.forEach((t, i) => {
      const u = 1 - t;
      const [h1, h2] = [3 * u * u * t, 3 * u * t * t];
      const base = along(
        [p0[0] * (u * u * u + h1), p0[1] * (u * u * u + h1)],
        p3,
        t * t * t + h2,
      );
      const rest = sub(points[i], base);
      a += h1 * h1;
      b += h1 * h2 * dot(t0, t1);
      c += h2 * h2;
      x += h1 * dot(t0, rest);
      y += h2 * dot(t1, rest);
    });
    const determinant = a * c - b * b;
    const [h0, h1] = [
      (x * c - y * b) / determinant,
      (a * y - b * x) / determinant,
    ];
    if (!(h0 > 0) || !(h1 > 0) || h0 > length || h1 > length) {
      return null;
    }
    const curve: Segment = {
      letter: 'C',
      kind: 'C',
      p0,
      c1: along(p0, t0, h0),
      c2: along(p3, t1, h1),
      end: p3,
    };
    const errors = at.map((t, i) => distance(pointAt(curve, t), points[i]));
    if (Math.max(...errors) <= TOLERANCE) {
      return curve;
    }
    at = at.map((t, i) => {
      const STEP = 1e-3;
      const ahead = sub(
        pointAt(curve, Math.min(1, t + STEP)),
        pointAt(curve, Math.max(0, t - STEP)),
      );
      const off = sub(points[i], pointAt(curve, t));
      const speed = dot(ahead, ahead) || 1;
      const next = t + (2 * STEP * dot(off, ahead)) / speed;
      return Math.min(1, Math.max(0, next));
    });
  }
  return null;
}

function turnOf(s: Segment): number {
  const [a, b] = [startTangent(s), endTangent(s)];
  return a && b ? Math.abs(turnBetween(a, b)) : 0;
}

/** Merges one closed contour. */
function mergeContour(closed: readonly Segment[]): Segment[] {
  const pieces = withoutLeftovers(closed);
  if (pieces.length < 2) {
    return pieces;
  }
  // Start at a corner or a line, so no curve is cut where the contour starts.
  const start = pieces.findIndex((s, i) => {
    const before = pieces[(i || pieces.length) - 1];
    return isCurve(s) && (!isCurve(before) || !meetSmoothly(before, s));
  });
  const turned = [
    ...pieces.slice(Math.max(0, start)),
    ...pieces.slice(0, Math.max(0, start)),
  ];
  const out: Segment[] = [];
  let i = 0;
  while (i < turned.length) {
    let end = i + 1;
    let turn = turnOf(turned[i]);
    while (
      end < turned.length &&
      isCurve(turned[end - 1]) &&
      isCurve(turned[end]) &&
      meetSmoothly(turned[end - 1], turned[end]) &&
      (turn += turnOf(turned[end])) <= MOST_TURN
    ) {
      end++;
    }
    let merged: Segment | null = null;
    for (; end > i + 1 && !merged; end--) {
      merged = fit(turned.slice(i, end));
      if (merged) {
        break;
      }
    }
    out.push(merged ?? turned[i]);
    i = end;
  }
  return out;
}

/** Closes and merges each contour of absolute path segments. */
export function mergeCurves(segments: readonly Segment[]): Segment[][] {
  const contours: Segment[][] = [];
  for (const s of segments) {
    if (s.kind === 'M') {
      contours.push([]);
    } else if (s.kind === 'Z') {
      if (distance(s.p0, s.end) > 0) {
        contours[contours.length - 1]?.push(lineSegment(s.p0, s.end));
      }
    } else {
      contours[contours.length - 1]?.push(s);
    }
  }
  return contours.map(mergeContour).filter(contour => contour.length > 1);
}
