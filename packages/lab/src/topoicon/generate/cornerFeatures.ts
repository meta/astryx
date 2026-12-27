// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cornerFeatures.ts
 * @input Outline loops and the stored data of their stroke graph
 * @output Exports `findFeatures` (the sides, corners, line ends and cut
 *   corners of each contour) and the detection parameters
 * @position Internal to Lab, build time only; read by roundness.ts
 *
 * A contour is a cycle of sides (lines and gentle curves) with bends between
 * them. A bend between two sides is a corner when one circle fits it. Line
 * ends come from the graph's degree 1 nodes. Domes, pill ends and scallops
 * are bends too, but no rule here makes them a corner, so they keep their
 * drawn curves. A corner whose arc runs under another stroke is found from
 * the part that shows and from the other edge of its stroke.
 *
 * Stored loops are rounded to 0.1 units, so a fragment shorter than that has
 * no reliable direction. Everything between two long sides is read as one
 * corner, unless it holds a real fold.
 */

import {
  endTangent,
  pointAt,
  startTangent,
  type ParamSpec,
  type Segment,
} from './modulate';
import {
  along,
  cross,
  distance,
  dot,
  lineSegment,
  sub,
  turnBetween,
  unit,
  type OutlineLoop,
  type StrokeData,
} from './strokeGraph';
import type {Point} from '../format/types';

const DEG = Math.PI / 180;

// Limits of the stored precision. They follow from the 0.1 unit grid of the
// loops, so they are not tuning parameters.
/** Directions within this angle are the same. */
const SMOOTH_TURN = 6 * DEG;
/** A fragment may turn this much against its bend. */
const FRAGMENT_NOISE = 12 * DEG;
/** The direction of a shorter piece is not reliable. */
const RELIABLE_LENGTH = 0.25;
/** A corner's tip is at least this far from its bend. */
const MIN_TIP = 0.05;
/** Lines with a larger cosine between them are parallel. */
const PARALLEL_COS = 0.97;
/** Widths of a paired corner, as multiples of the stroke width. */
const MATE_WIDTH = [0.35, 1.6] as const;

/** Every tuning number of the corner detection. Lengths are SVG units, angles are degrees. */
export const DETECT_PARAMS = {
  maxCornerRadius: {
    type: 'number',
    default: 5.3,
    min: 0,
    max: 24,
    doc: 'A bend with a larger outline radius is a curve of the drawing, not a corner.',
  },
  minCornerTurn: {
    type: 'number',
    default: 8,
    min: 0,
    max: 90,
    doc: 'A bend that turns less is not a corner.',
  },
  maxCornerTurn: {
    type: 'number',
    default: 150,
    min: 90,
    max: 179,
    doc: 'A bend that turns more is a dome or a pill end, not a corner.',
  },
  minJointTurn: {
    type: 'number',
    default: 12,
    min: 0,
    max: 90,
    doc: 'Two sides that meet at a point with a smaller turn have no corner.',
  },
  maxJointTurn: {
    type: 'number',
    default: 165,
    min: 90,
    max: 179,
    doc: 'Two sides that meet at a point with a larger turn have no corner.',
  },
  sideTurn: {
    type: 'number',
    default: 4,
    min: 0,
    max: 45,
    doc: 'A curve that turns less is a side.',
  },
  sideRadius: {
    type: 'number',
    default: 8,
    min: 1,
    max: 100,
    doc: 'A curve with a larger radius is a side.',
  },
  gentleTurn: {
    type: 'number',
    default: 40,
    min: 0,
    max: 90,
    doc: 'A curve that turns less, is longer than gentleLength and has a radius above gentleRadius is a side.',
  },
  gentleRadius: {
    type: 'number',
    default: 5,
    min: 1,
    max: 100,
    doc: 'See gentleTurn.',
  },
  gentleLength: {
    type: 'number',
    default: 1.5,
    min: 0,
    max: 24,
    doc: 'See gentleTurn.',
  },
  fragmentLength: {
    type: 'number',
    default: 0.6,
    min: 0,
    max: 4,
    doc: 'A line up to this length joins the side or the bend next to it.',
  },
  fragmentTurn: {
    type: 'number',
    default: 45,
    min: 0,
    max: 90,
    doc: 'A fragment that turns more against its neighbour does not join it.',
  },
  collinearTurn: {
    type: 'number',
    default: 14,
    min: 0,
    max: 45,
    doc: 'A fragment within this angle of a line joins that line.',
  },
  bendJoinTurn: {
    type: 'number',
    default: 18,
    min: 0,
    max: 45,
    doc: 'Two curves that follow each other in one direction are one bend up to this angle between them.',
  },
  longSide: {
    type: 'number',
    default: 1.2,
    min: 0,
    max: 24,
    doc: 'Shortest side that bounds a corner made of fragments.',
  },
  foldTurn: {
    type: 'number',
    default: 42,
    min: 0,
    max: 180,
    doc: 'A sharper angle between two pieces is a real fold. A corner never absorbs it.',
  },
  fitTolerance: {
    type: 'number',
    default: 0.32,
    min: 0,
    max: 2,
    doc: 'Largest distance from the fitted circle to the pieces of one corner. 5% of the radius adds to it.',
  },
  fitSkew: {
    type: 'number',
    default: 2.2,
    min: 1,
    max: 10,
    doc: 'Largest ratio between the distances from the tip of a corner to its two sides.',
  },
  endWidthTolerance: {
    type: 'number',
    default: 0.35,
    min: 0,
    max: 2,
    doc: 'Largest difference between the width of a line end and the stroke width.',
  },
  endTurnTolerance: {
    type: 'number',
    default: 35,
    min: 0,
    max: 90,
    doc: 'Largest difference between the turn of a line end and a half turn.',
  },
  endReach: {
    type: 'number',
    default: 1.2,
    min: 0,
    max: 6,
    doc: 'How far from its graph node, along the contour, the curves of a line end may lie.',
  },
  cutTurn: {
    type: 'number',
    default: 25,
    min: 0,
    max: 90,
    doc: 'A corner that meets a side with a sharper fold is cut by a gap in the ink.',
  },
  cutReach: {
    type: 'number',
    default: 3.4,
    min: 0,
    max: 12,
    doc: 'Widest gap across which a cut corner looks for the rest of its side.',
  },
  mateTolerance: {
    type: 'number',
    default: 0.35,
    min: 0,
    max: 2,
    doc: 'Largest difference between the stroke widths on the two sides of a corner.',
  },
  centreTolerance: {
    type: 'number',
    default: 0.3,
    min: 0,
    max: 2,
    doc: 'Corners in one direction share a centre when their arc centres are this close.',
  },
  minCounterShare: {
    type: 'number',
    default: 0.3,
    min: 0,
    max: 1,
    doc: 'A hole with a smaller share of its contour next to a stroke is a line cut out of a solid.',
  },
} as const satisfies Record<string, ParamSpec>;

export type DetectParamName = keyof typeof DETECT_PARAMS;

/** Resolved detection parameters. */
export type DetectParams = Record<DetectParamName, number>;

/** A stretch of a contour: one drawn segment, or several read as one. */
interface Piece {
  segs: Segment[];
  p0: Point;
  p1: Point;
  /** Directions of travel at the start and the end. */
  a: Point;
  b: Point;
  turn: number;
  /** Arc length at the middle, and the arc length covered. */
  middle: number;
  length: number;
  line: boolean;
  side: boolean;
  /** A short line that is part of the bend next to it. */
  fragment: boolean;
  /** One corner fitted over several pieces. */
  fitted: boolean;
  /** The width of the line end, or 0. */
  end: number;
}

/** A corner between two sides: the two sides extended meet at `tip`. */
export interface Corner {
  tip: Point;
  /** Directions of travel before and after the corner. */
  a: Point;
  b: Point;
  /** Distances from the start of the bend to the tip, and from the tip to its end. */
  before: number;
  after: number;
  /** The drawn radius; 0 for two sides that meet at a point. */
  radius: number;
  /**
   * The radius that moves with the centreline radius. It is the drawn one,
   * but a sharp inner edge has the outer radius less the stroke width, which
   * is negative: it starts to round once this passes zero.
   */
  offsetRadius: number;
  turn: number;
  /** The same stroke corner on the other side of the ink. */
  mate: Corner | null;
  /** Stroke width at the corner, when it has a mate. */
  width: number | null;
}

/** A corner that a gap in the ink cuts through, such as the envelope fold of a filled mail icon. */
export interface CutCorner {
  /** Where the two sides would meet without the gap. */
  tip: Point;
  /** Where the side that is left meets the gap. */
  cut: Point;
  /** True when the gap is at the end of the bend. */
  atEnd: boolean;
  a: Point;
  b: Point;
  radius: number;
  turn: number;
}

/**
 * The side of another stroke that covers part of a corner, such as the side
 * of a calendar over the end of its header line.
 */
export interface Cover {
  /** The point where the arc and the covering stroke meet, on that stroke's edge. */
  p: Point;
  /** True when the covered part is at the end of the bend. */
  atEnd: boolean;
}

/** One side or one bend of a contour. */
export interface Feature {
  segs: Segment[];
  p0: Point;
  p1: Point;
  a: Point;
  b: Point;
  turn: number;
  side: boolean;
  line: boolean;
  /** The width of a line end, or 0. */
  end: number;
  /** One circle fitted over fragments, so its size is an average. */
  fitted: boolean;
  /** The corner that a bend is. */
  corner: Corner | null;
  /** Set when only a part of the corner's arc is in the outline. */
  cover: Cover | null;
  /** The corner at the end of a side that meets the next side at a point. */
  joint: Corner | null;
  cut: CutCorner | null;
}

export interface LoopFeatures {
  loop: OutlineLoop;
  /** A hole that no stroke surrounds: a line cut out of a solid. */
  knockout: boolean;
  /** Null for a contour without sides or line ends: a circle or a closed curve. */
  features: Feature[] | null;
}

export interface DrawingFeatures {
  loops: LoopFeatures[];
  corners: Corner[];
  /** Every corner once: corners whose arcs share a centre are one group. */
  groups: Corner[][];
  /** Stroke width that applies where a corner has no mate. */
  strokeWidth: number;
}

function at<T>(list: readonly T[], i: number): T {
  return list[((i % list.length) + list.length) % list.length];
}

function chord(p: {p0: Point; p1: Point}): number {
  return distance(p.p0, p.p1);
}

function median(values: number[]): number | null {
  const v = [...values].sort((a, b) => a - b);
  return v.length ? v[v.length >> 1] : null;
}

/** Distances u and v so that `p + a u` and `q - b v` are the same point. */
function meet(p: Point, a: Point, q: Point, b: Point): [number, number] {
  const z = cross(a, b);
  const w = sub(q, p);
  return [cross(w, b) / z, cross(a, w) / z];
}

function piecesOf(loop: OutlineLoop, D: DetectParams): Piece[] {
  return loop.segs.map((s, i) => {
    const line = s.kind === 'L';
    const a = startTangent(s) ?? unit(sub(s.end, s.p0));
    const b = endTangent(s) ?? a;
    const turn = line ? 0 : turnBetween(a, b);
    const start = loop.starts[i];
    const length = (loop.starts[i + 1] ?? loop.length) - start;
    return {
      segs: [s],
      p0: s.p0,
      p1: s.end,
      a,
      b,
      turn,
      middle: start + length / 2,
      length,
      line,
      side:
        line ||
        Math.abs(turn) < D.sideTurn * DEG ||
        distance(s.p0, s.end) / Math.abs(turn) > D.sideRadius,
      fragment: false,
      fitted: false,
      end: 0,
    };
  });
}

/** One piece over several, with given directions. */
function merged(pieces: readonly Piece[], a: Point, b: Point): Piece {
  const first = pieces[0];
  return {
    segs: pieces.flatMap(p => p.segs),
    p0: first.p0,
    p1: pieces[pieces.length - 1].p1,
    a,
    b,
    turn: 0,
    middle: first.middle,
    length: pieces.reduce((n, p) => n + p.length, 0),
    line: false,
    side: false,
    fragment: false,
    fitted: false,
    end: 0,
  };
}

/** Replaces the curves around one graph line end with one piece. `from` and `to` bound the node on the contour. */
function mergeLineEnd(
  pieces: Piece[],
  from: number,
  to: number,
  loopLength: number,
  strokeWidth: number,
  D: DetectParams,
): Piece[] {
  const LOOKBACK = 0.6;
  const MAX_PIECES = 9;
  const wrap = (v: number): number =>
    ((v % loopLength) + loopLength) % loopLength;
  const near = (p: Piece): boolean =>
    !p.end && wrap(p.middle - from + LOOKBACK) <= wrap(to - from) + D.endReach;
  let best: {start: number; count: number; cost: number; width: number} | null =
    null;
  for (let i = 0; i < pieces.length; i++) {
    let turn = 0;
    for (let j = 0; j < Math.min(pieces.length - 1, MAX_PIECES); j++) {
      const p = at(pieces, i + j);
      if (!near(p)) {
        break;
      }
      turn += p.turn + (j ? turnBetween(at(pieces, i + j - 1).b, p.a) : 0);
      if (p.line && p.length > D.endWidthTolerance) {
        break;
      }
      if (pieces[i].line || p.line) {
        continue;
      }
      const width = distance(pieces[i].p0, p.p1);
      const dw = Math.abs(width - strokeWidth);
      const dt = Math.abs(turn / DEG - 180);
      const cost = dw * 2 + dt / 40;
      if (
        dw < D.endWidthTolerance &&
        dt < D.endTurnTolerance &&
        (!best || cost < best.cost)
      ) {
        best = {start: i, count: j + 1, cost, width};
      }
    }
  }
  if (!best) {
    return pieces;
  }
  const {start, count, width} = best;
  const rotated = pieces.map((_, i) => at(pieces, start + i));
  const curves = rotated.slice(0, count);
  const end = merged(curves, curves[0].a, curves[count - 1].b);
  end.turn = Math.PI;
  end.end = width;
  return [end, ...rotated.slice(count)];
}

/** Gives short lines to the long side or the bend that they belong to. */
function absorbFragments(pieces: Piece[], D: DetectParams): void {
  pieces.forEach(p => {
    const turn = Math.abs(p.turn);
    if (
      !p.side &&
      !p.end &&
      turn < D.gentleTurn * DEG &&
      chord(p) / turn > D.gentleRadius &&
      chord(p) > D.gentleLength
    ) {
      p.side = true;
    }
  });
  const absorbOne = (): boolean => {
    for (let i = 0; i < pieces.length; i++) {
      const x = pieces[i];
      if (!x.line || x.fragment || chord(x) > D.fragmentLength) {
        continue;
      }
      const p = at(pieces, i - 1);
      const n = at(pieces, i + 1);
      const t0 = turnBetween(p.b, x.a);
      const t1 = turnBetween(x.b, n.a);
      const straight =
        n.line && Math.abs(t1) < D.collinearTurn * DEG
          ? n
          : p.line && Math.abs(t0) < D.collinearTurn * DEG
            ? p
            : null;
      if (straight && chord(straight) >= chord(x)) {
        if (straight === n) {
          n.p0 = x.p0;
        } else {
          p.p1 = x.p1;
        }
        straight.segs = [lineSegment(straight.p0, straight.p1)];
        straight.a = straight.b = unit(sub(straight.p1, straight.p0));
        pieces.splice(i, 1);
        return true;
      }
      const limit = D.fragmentTurn * DEG;
      if (
        (p.side && n.side) ||
        Math.abs(t0) >= limit ||
        Math.abs(t1) >= limit
      ) {
        continue;
      }
      const way = Math.sign(p.side ? n.turn : p.turn);
      if (
        way * (t0 + t1) >= -SMOOTH_TURN &&
        way * t0 > -FRAGMENT_NOISE &&
        way * t1 > -FRAGMENT_NOISE
      ) {
        x.side = false;
        x.fragment = true;
        // The sign tells which way the bend turns.
        x.turn = way * 1e-6;
        return true;
      }
    }
    return false;
  };
  while (pieces.length > 3 && absorbOne()) {
    // Each pass changes the neighbours of the next one.
  }
}

/** The corner that one circle makes of the pieces between two long sides, or null. */
function fitCorner(
  p: Piece,
  between: readonly Piece[],
  n: Piece,
  D: DetectParams,
): Piece | null {
  if (
    between.some(x => x.end) ||
    (between.length === 1 &&
      !between[0].side &&
      Math.abs(turnBetween(p.b, between[0].a)) < SMOOTH_TURN &&
      Math.abs(turnBetween(between[0].b, n.a)) < SMOOTH_TURN)
  ) {
    return null;
  }
  let total = 0;
  let fold = 0;
  let heading = p.b;
  let reliable = p.b;
  [...between, n].forEach(x => {
    if (x === n || chord(x) >= RELIABLE_LENGTH) {
      fold = Math.max(fold, Math.abs(turnBetween(reliable, x.a)));
      reliable = x.b;
    }
    total += turnBetween(heading, x.a) + (x === n ? 0 : x.turn);
    heading = x.b;
  });
  const turn = Math.abs(total);
  if (
    fold > D.foldTurn * DEG ||
    turn < D.minJointTurn * DEG ||
    turn > D.maxCornerTurn * DEG
  ) {
    return null;
  }
  const p0 = between[0].p0;
  const p1 = between[between.length - 1].p1;
  const [u, v] = meet(p0, p.b, p1, n.a);
  if (
    !(u > MIN_TIP && v > MIN_TIP) ||
    Math.max(u, v) / Math.min(u, v) > D.fitSkew
  ) {
    return null;
  }
  const r = (u + v) / 2 / Math.tan(turn / 2);
  if (r > D.maxCornerRadius) {
    return null;
  }
  const centre = along(
    along(p0, p.b, u),
    unit(sub(n.a, p.b)),
    r / Math.cos(turn / 2),
  );
  const drawn = between.flatMap(x =>
    x.segs.flatMap(s => (s.kind === 'L' ? [s.end] : [pointAt(s, 0.5), s.end])),
  );
  if (
    drawn.some(
      q => Math.abs(distance(q, centre) - r) > D.fitTolerance + r * 0.05,
    )
  ) {
    return null;
  }
  const corner = merged(between, p.b, n.a);
  corner.turn = total;
  corner.fitted = true;
  return corner;
}

/** Reads everything between two long sides as one corner, where a circle fits it. */
function fitCorners(pieces: Piece[], D: DetectParams): Piece[] {
  const long = pieces.flatMap((p, i) =>
    p.side && !p.fragment && chord(p) >= D.longSide ? [i] : [],
  );
  if (long.length < 2) {
    return pieces;
  }
  return long.flatMap((i, k) => {
    const next = at(long, k + 1);
    const count = (next - i - 1 + pieces.length) % pieces.length;
    const between = Array.from({length: count}, (_, j) =>
      at(pieces, i + 1 + j),
    );
    const corner = count
      ? fitCorner(pieces[i], between, pieces[next], D)
      : null;
    return [pieces[i], ...(corner ? [corner] : between)];
  });
}

function featuresOf(
  loop: OutlineLoop,
  ends: ReadonlyArray<[number, number]>,
  strokeWidth: number,
  D: DetectParams,
): Feature[] | null {
  let pieces = piecesOf(loop, D);
  ends.forEach(([from, to]) => {
    pieces = mergeLineEnd(pieces, from, to, loop.length, strokeWidth, D);
  });
  absorbFragments(pieces, D);
  pieces = fitCorners(pieces, D);
  const first = pieces.findIndex(p => p.side || p.end);
  if (first < 0) {
    return null;
  }
  const features: Feature[] = [];
  let last: Piece | null = null;
  pieces.forEach((_, i) => {
    const p = at(pieces, first + i);
    const f = features[features.length - 1];
    const gap = last ? turnBetween(last.b, p.a) : 0;
    const limit =
      p.fragment || last?.fragment ? D.fragmentTurn : D.bendJoinTurn;
    if (
      f &&
      !p.side &&
      !p.end &&
      !f.side &&
      !f.end &&
      Math.sign(f.turn) === Math.sign(p.turn) &&
      Math.abs(gap) < limit * DEG
    ) {
      f.segs.push(...p.segs);
      f.turn += p.turn + gap;
      f.b = p.b;
      f.p1 = p.p1;
      f.fitted = false;
    } else {
      features.push({
        segs: [...p.segs],
        p0: p.p0,
        p1: p.p1,
        a: p.a,
        b: p.b,
        turn: p.turn,
        side: p.side,
        line: p.line,
        end: p.end,
        fitted: p.fitted,
        corner: null,
        cover: null,
        joint: null,
        cut: null,
      });
    }
    last = p;
  });
  return features;
}

/** True where the outline folds back at a point: a scallop or a petal ends there. */
function isConcaveFold(a: Feature, b: Feature, D: DetectParams): boolean {
  const limit = -D.minJointTurn * DEG;
  return (
    turnBetween(a.b, b.a) < limit ||
    (!a.side && a.turn < limit) ||
    (!b.side && b.turn < limit)
  );
}

/** The corner of the bend `x`, or null when it is a curve of the drawing. */
function bendCorner(
  features: readonly Feature[],
  i: number,
  strokeWidth: number,
  D: DetectParams,
): Corner | null {
  const x = features[i];
  const p = at(features, i - 1);
  const n = at(features, i + 1);
  const a = p.line ? p.b : x.a;
  const b = n.line ? n.a : x.b;
  // The bend can start or end at an angle to its side; the corner is between the sides.
  const signed = turnBetween(a, b);
  const turn = Math.abs(signed);
  if (
    Math.sign(signed) !== Math.sign(x.turn) ||
    turn < D.minCornerTurn * DEG ||
    turn > D.maxCornerTurn * DEG
  ) {
    return null;
  }
  const [before, after] = meet(x.p0, a, x.p1, b);
  if (!(before > 0 && after > 0)) {
    return null;
  }
  const radius =
    (x.fitted ? (before + after) / 2 : Math.min(before, after)) /
    Math.tan(turn / 2);
  if (radius > D.maxCornerRadius) {
    return null;
  }
  // A round lobe between two folds, such as a scallop, only has short sides.
  const short = radius * 0.6;
  if (
    x.turn > 0 &&
    radius > strokeWidth &&
    chord(p) < short &&
    chord(n) < short &&
    isConcaveFold(at(features, i - 2), p, D) &&
    isConcaveFold(n, at(features, i + 2), D)
  ) {
    return null;
  }
  return {
    tip: along(x.p0, a, before),
    a,
    b,
    before,
    after,
    radius,
    offsetRadius: radius,
    turn: signed,
    mate: null,
    width: null,
  };
}

/** Finds the rest of the side that a gap cuts off, and where the corner's tip is. */
function findCutCorner(
  x: Feature,
  p: Feature,
  n: Feature,
  lines: readonly Feature[],
  D: DetectParams,
): CutCorner | null {
  const limit = D.cutTurn * DEG;
  const atEnd = Math.abs(turnBetween(x.b, n.a)) > limit;
  if (atEnd && Math.abs(turnBetween(p.b, x.a)) > limit) {
    return null;
  }
  const side = atEnd ? p : n;
  const gapSide = atEnd ? n : p;
  if (!side.line || !gapSide.line || x.turn < 0) {
    return null;
  }
  const cutPoint = atEnd ? x.p1 : x.p0;
  const smoothPoint = atEnd ? x.p0 : x.p1;
  const r = chord(x) / 2 / Math.sin(Math.abs(x.turn) / 2);
  const centre = along(smoothPoint, [-side.a[1], side.a[0]], r);
  // The rest of the side is a line across the gap that the corner's circle touches.
  let rest: Feature | null = null;
  let nearest = D.cutReach;
  lines.forEach(y => {
    if (y === gapSide) {
      return;
    }
    const d = sub(atEnd ? y.p0 : y.p1, cutPoint);
    const ahead = dot(d, y.a) * (atEnd ? 1 : -1);
    const gap = Math.hypot(d[0], d[1]);
    if (
      ahead >= 0.2 &&
      Math.abs(cross(y.a, d)) <= D.mateTolerance &&
      Math.abs(cross(y.a, sub(centre, y.p0)) - r) <= D.mateTolerance &&
      gap < nearest
    ) {
      nearest = gap;
      rest = y;
    }
  });
  const found = rest as Feature | null;
  if (!found) {
    return null;
  }
  const a = atEnd ? side.b : found.a;
  const b = atEnd ? found.a : side.a;
  if (cross(a, b) < 0.1) {
    return null;
  }
  const turn = Math.abs(turnBetween(a, b));
  const onRest = (q: Point, dir: Point): Point =>
    along(found.p0, found.a, meet(found.p0, found.a, q, dir)[0]);
  const tip = onRest(smoothPoint, side.a);
  return {
    tip,
    cut: onRest(cutPoint, gapSide.a),
    atEnd,
    a,
    b,
    radius: distance(tip, smoothPoint) / Math.tan(turn / 2),
    turn,
  };
}

/**
 * The whole corner of a bend that ends at the side of another stroke. The
 * hidden side of the corner is the far edge of that stroke.
 */
function findCoveredCorner(
  x: Feature,
  p: Feature,
  n: Feature,
  lines: readonly Feature[],
  strokeWidth: number,
  D: DetectParams,
): {corner: Corner; cover: Cover} | null {
  const limit = D.cutTurn * DEG;
  const atEnd = Math.abs(turnBetween(x.b, n.a)) > limit;
  if (x.turn < 0 || (atEnd && Math.abs(turnBetween(p.b, x.a)) > limit)) {
    return null;
  }
  const side = atEnd ? p : n;
  const stroke = atEnd ? n : p;
  if (!side.line || !stroke.line) {
    return null;
  }
  const smooth = atEnd ? x.p0 : x.p1;
  const covered = atEnd ? x.p1 : x.p0;
  let best: Corner | null = null;
  let least = D.fitTolerance;
  lines.forEach(y => {
    const a = atEnd ? side.a : y.a;
    const b = atEnd ? y.a : side.a;
    const turn = turnBetween(a, b);
    if (
      dot(y.a, stroke.a) >= -PARALLEL_COS ||
      Math.abs(cross(y.a, sub(covered, y.p0)) - strokeWidth) >
        D.mateTolerance ||
      turn < D.minCornerTurn * DEG ||
      turn > D.maxCornerTurn * DEG
    ) {
      return;
    }
    const tip = along(y.p0, y.a, meet(y.p0, y.a, smooth, side.a)[0]);
    const reach = dot(sub(tip, smooth), side.a) * (atEnd ? 1 : -1);
    const radius = reach / Math.tan(turn / 2);
    if (reach <= 0 || radius > D.maxCornerRadius) {
      return;
    }
    const corner: Corner = {
      tip,
      a,
      b,
      before: reach,
      after: reach,
      radius,
      offsetRadius: radius,
      turn,
      mate: null,
      width: null,
    };
    // The arc touches the far edge, and the visible part of it is the bend.
    const {centre} = cornerCentre(corner, radius);
    const touch = dot(sub(centre, y.p0), y.a);
    const error = Math.abs(distance(centre, covered) - radius);
    if (
      touch > -D.mateTolerance &&
      touch < chord(y) + D.mateTolerance &&
      error < least
    ) {
      least = error;
      best = corner;
    }
  });
  return best && {corner: best, cover: {p: covered, atEnd}};
}

/** Pairs the two sides of each stroke corner: they run in opposite directions, one stroke width apart. */
function pairCorners(
  corners: readonly Corner[],
  strokeWidth: number,
  D: DetectParams,
): void {
  const [minWidth, maxWidth] = MATE_WIDTH.map(k => k * strokeWidth);
  corners.forEach(c => {
    if (c.turn <= 0) {
      return;
    }
    let width = maxWidth;
    corners.forEach(e => {
      if (
        e.turn >= 0 ||
        dot(c.a, e.b) >= -PARALLEL_COS ||
        dot(c.b, e.a) >= -PARALLEL_COS
      ) {
        return;
      }
      const d = sub(e.tip, c.tip);
      const wa = cross(c.a, d);
      const wb = cross(c.b, d);
      const mean = (wa + wb) / 2;
      if (
        wa > minWidth &&
        wb > minWidth &&
        Math.abs(wa - wb) < D.mateTolerance &&
        mean < width
      ) {
        width = mean;
        c.mate = e;
      }
    });
    if (c.mate) {
      c.width = c.mate.width = width;
      c.mate.mate = c;
      if (c.mate.radius === 0) {
        c.mate.offsetRadius = Math.min(0, c.radius - width);
      }
    }
  });
}

/** The centre of a corner's arc, and the direction from it to the tip. */
export function cornerCentre(
  c: Corner,
  radius: number,
): {centre: Point; out: Point} {
  const out = unit(sub(c.a, c.b));
  return {centre: along(c.tip, out, -radius / Math.cos(c.turn / 2)), out};
}

/** Groups the two edges of each stroke corner, and corners in one direction with the same arc centre. */
function groupCorners(corners: readonly Corner[], D: DetectParams): Corner[][] {
  const groups: Corner[][] = [];
  const isRound = (c: Corner): boolean => c.radius > 0 || c.mate !== null;
  corners.forEach(c => {
    const {centre, out} = cornerCentre(c, c.offsetRadius);
    const joins = (e: Corner): boolean => {
      if (e.mate === c) {
        return true;
      }
      const other = cornerCentre(e, e.offsetRadius);
      return (
        isRound(c) &&
        isRound(e) &&
        dot(out, other.out) > PARALLEL_COS &&
        Math.abs(Math.abs(c.turn) - Math.abs(e.turn)) < SMOOTH_TURN &&
        distance(centre, other.centre) < D.centreTolerance
      );
    };
    const own = groups.filter(g => g.some(joins));
    own.forEach(g => groups.splice(groups.indexOf(g), 1));
    groups.push([...own.flat(), c]);
  });
  return groups;
}

/** Finds the sides, corners, line ends and cut corners of a drawing. */
export function findFeatures(
  loops: readonly OutlineLoop[],
  strokes: StrokeData,
  D: DetectParams,
): DrawingFeatures {
  if (strokes.contours.length !== loops.length) {
    throw new Error(
      `stroke data has ${strokes.contours.length} contours, the drawing has ${loops.length}`,
    );
  }
  const graphWidth = strokes.width ?? 0;
  const found = loops.map((loop, i): LoopFeatures => {
    const {ends, strokeShare} = strokes.contours[i];
    return {
      loop,
      knockout: loop.hole && strokeShare < D.minCounterShare,
      features: featuresOf(loop, ends, graphWidth, D),
    };
  });
  const lines = found.flatMap(l => l.features?.filter(f => f.line) ?? []);
  const corners: Corner[] = [];
  found.forEach(({features}) => {
    features?.forEach((x, i) => {
      if (x.end) {
        return;
      }
      const p = at(features, i - 1);
      const n = at(features, i + 1);
      if (x.side) {
        const turn = turnBetween(x.b, n.a);
        if (
          n.side &&
          Math.abs(turn) > D.minJointTurn * DEG &&
          Math.abs(turn) < D.maxJointTurn * DEG
        ) {
          x.joint = {
            tip: x.p1,
            a: x.b,
            b: n.a,
            before: 0,
            after: 0,
            radius: 0,
            offsetRadius: 0,
            turn,
            mate: null,
            width: null,
          };
          corners.push(x.joint);
        }
        return;
      }
      const width = chord(x);
      if (
        Math.abs(x.turn - Math.PI) < D.endTurnTolerance * DEG &&
        Math.abs(width - graphWidth) < D.endWidthTolerance
      ) {
        x.end = width;
        return;
      }
      if (!p.side || !n.side) {
        return;
      }
      if (
        Math.abs(turnBetween(p.b, x.a)) > D.cutTurn * DEG ||
        Math.abs(turnBetween(x.b, n.a)) > D.cutTurn * DEG
      ) {
        x.cut = findCutCorner(x, p, n, lines, D);
        const hidden = x.cut
          ? null
          : findCoveredCorner(x, p, n, lines, graphWidth, D);
        if (hidden) {
          x.corner = hidden.corner;
          x.cover = hidden.cover;
          corners.push(hidden.corner);
        }
        return;
      }
      x.corner = bendCorner(features, i, graphWidth, D);
      if (x.corner) {
        corners.push(x.corner);
      }
    });
  });
  pairCorners(corners, graphWidth, D);
  // Only the other edge of the stroke proves that a covered corner exists.
  found.forEach(({features}) => {
    features?.forEach(x => {
      if (x.cover && x.corner && !x.corner.mate) {
        corners.splice(corners.indexOf(x.corner), 1);
        x.corner = null;
        x.cover = null;
      }
    });
  });
  const widths = [
    ...corners.flatMap(c => (c.turn > 0 && c.width ? [c.width] : [])),
    ...found.flatMap(l => l.features?.flatMap(f => f.end || []) ?? []),
  ];
  return {
    loops: found,
    corners,
    groups: groupCorners(corners, D),
    strokeWidth: median(widths) ?? graphWidth,
  };
}
