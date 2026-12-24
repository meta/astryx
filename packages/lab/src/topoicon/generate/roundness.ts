// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundness.ts
 * @input A drawing's exact paths, its stored stroke data and the roundness
 *   parameters
 * @output Exports `roundness`, `strokesOf`, `prepareRoundness`,
 *   `applyRoundness` and the parameter table
 * @position Internal to Lab, build time only; the `roundness` morph of the
 *   variant build
 *
 * Restyles the corners and line ends of a stroke drawing stored as outlines.
 * One centreline radius r per stroke corner gives both edges: the outer edge
 * gets r plus half the stroke, the inner edge r minus half the stroke. The
 * half stroke of the outer edge shrinks with the corner, so a corner can
 * become sharp. When corners get softer, all corners around one centre move
 * by the same amount, so their radii stay concentric.
 *
 * The stroke graph is slow. `strokesOf` computes what the morph needs of it
 * once; the morph takes that as an input.
 * Circles, domes, pill ends and scallops keep their curves.
 */

import {
  DETECT_PARAMS,
  cornerCentre,
  findFeatures,
  type Corner,
  type Cover,
  type CutCorner,
  type DrawingFeatures,
  type Feature,
} from './cornerFeatures';
import {
  endTangent,
  parse,
  resolveParams,
  resolveTable,
  startTangent,
  weight,
  type ParamLevel,
  type ParamSpec,
  type Segment,
} from './modulate';
import {
  GRAPH_PARAMS,
  along,
  cross,
  distance,
  dot,
  flattenSegment,
  lineSegment,
  outlineLoops,
  strokeDataOf,
  strokeGraph,
  sub,
  unit,
  type OutlineLoop,
  type StrokeData,
} from './strokeGraph';
import {countParts} from './topology';
import {blendPaths} from './pathBlend';
import type {Bounds} from './geometry';
import type {ExactPath, Point} from '../format/types';

const DEG = Math.PI / 180;
/** Stored loops are rounded to 0.1 units; positions this close are the same. */
const SAME_PLACE = 0.2;
/** How much thinner than the stroke the ink ahead of a corner may get. */
const WALL_TOLERANCE = 0.1;
/** A line shorter than this has no reliable direction in rounded path data. */
const SHORTEST_LINE = 0.05;
/** The farthest that the end of a drawn curve moves to meet a redrawn corner. */
const CURVE_SHIFT = 0.4;
/** Cosine of the widest angle at which a curve still runs smoothly into a side. */
const SMOOTH_JOIN = 0.8;

/** Every tuning number of the roundness morph. */
export const PARAMS = {
  ...GRAPH_PARAMS,
  ...DETECT_PARAMS,
  cornerScale: {
    type: 'number',
    default: 1,
    min: 0,
    max: 3,
    doc: 'Multiplier on the centreline radius of every stroke corner. 0 = sharp; above 1 = softer.',
  },
  endRound: {
    type: 'number',
    default: 1,
    min: 0,
    max: 1,
    doc: 'Roundness of line ends. 1 = as drawn; 0 = square, and dots become squares.',
  },
  cutCornerScale: {
    type: 'number',
    default: 0.75,
    min: 0,
    max: 1,
    doc: 'A corner that a gap cuts through is redrawn when cornerScale is below this. Above it the drawn curve stays.',
  },
  cornerBlend: {
    type: 'number',
    default: 0.1,
    min: 0,
    max: 1,
    doc: 'Change of cornerScale over which a corner goes from its drawn curve to a true arc: from 1, and from cutCornerScale for a corner that a gap cuts. 0 = at once.',
  },
  miterTurn: {
    type: 'number',
    default: 100,
    min: 0,
    max: 180,
    doc: 'A corner that turns this many degrees or less becomes fully sharp. tipLimit holds a narrower point.',
  },
  tipLimit: {
    type: 'number',
    default: 1,
    min: 0,
    max: 24,
    doc: 'How far a point narrower than miterTurn may grow past its drawn tip, SVG units.',
  },
  keepBox: {
    type: 'number',
    default: 1,
    min: 0,
    max: 1,
    doc: '1 = a drawing whose bounding box grows shrinks to its original box and keeps its stroke width. 0 = off.',
  },
  boxTolerance: {
    type: 'number',
    default: 0.02,
    min: 0,
    max: 1,
    doc: 'Growth of the bounding box that keepBox ignores, SVG units.',
  },
  boxMiterCap: {
    type: 'number',
    default: 4,
    min: 1,
    max: 16,
    doc: 'Longest corner displacement when keepBox restores the stroke width, as a multiple of the change per side.',
  },
  frameMin: {
    type: 'number',
    default: 0,
    min: -24,
    max: 24,
    doc: 'Frame edge (left and top), SVG units. No tip grows past it.',
  },
  frameMax: {
    type: 'number',
    default: 24,
    min: 0,
    max: 48,
    doc: 'Frame edge (right and bottom), SVG units. No tip grows past it.',
  },
  precision: {
    type: 'number',
    default: 3,
    min: 0,
    max: 6,
    doc: 'Decimals in the output path data.',
  },
} as const satisfies Record<string, ParamSpec>;

export type RoundnessParamName = keyof typeof PARAMS;

/** Resolved roundness parameters. */
export type RoundnessParams = Record<RoundnessParamName, number>;

export function resolveRoundnessParams(
  ...levels: Array<ParamLevel | null | undefined>
): RoundnessParams {
  return resolveTable(PARAMS, 'roundness', levels);
}

/** What the morph needs to know of a drawing, as plain JSON data. */
export interface RoundnessData extends StrokeData {
  /**
   * The sharpest setting that keeps every part and hole, from 0 (fully
   * sharp) to 1 (as drawn). cornerScale and endRound stop there.
   */
  sharpLimit: number;
}

/** The analysis of a drawing. Cache it to build several levels. */
export interface PreparedRoundness {
  paths: readonly ExactPath[];
  drawing: DrawingFeatures;
  sharpLimit: number;
}

/** Finds how sharp a drawing can become, in steps from the drawn corners. */
function findSharpLimit(
  prepared: PreparedRoundness,
  P: RoundnessParams,
): number {
  const STEPS = 10;
  const drawn = countParts(prepared.paths);
  for (let step = STEPS - 1; step >= 0; step--) {
    const level = step / STEPS;
    const {parts, holes} = countParts(
      applyRoundness(prepared, {...P, cornerScale: level, endRound: level}),
    );
    if (parts !== drawn.parts || holes !== drawn.holes) {
      return (step + 1) / STEPS;
    }
  }
  return 0;
}

/**
 * Computes the stroke data of a drawing. Slow: store the result. The style
 * parameters cornerScale and endRound do not matter here. Give
 * solidStrokeWidth, the stroke width of the icon set, for a drawing that can
 * be all solids.
 */
export function strokesOf(
  paths: readonly ExactPath[],
  params?: RoundnessParams,
): RoundnessData {
  const P = params ?? resolveRoundnessParams();
  const loops = outlineLoops(paths);
  const data = {
    ...strokeDataOf(loops, strokeGraph(loops, P)),
    sharpLimit: 0,
  };
  return {
    ...data,
    sharpLimit: findSharpLimit(prepareRoundness(paths, data, P), P),
  };
}

/** Finds the corners and line ends once. Only the detection parameters matter here. */
export function prepareRoundness(
  paths: readonly ExactPath[],
  strokes: RoundnessData,
  params?: RoundnessParams,
): PreparedRoundness {
  const P = params ?? resolveRoundnessParams();
  return {
    paths,
    drawing: findFeatures(outlineLoops(paths), strokes, P),
    sharpLimit: strokes.sharpLimit,
  };
}

// ----------------------------------------------------------------- radii

function tangentLength(c: Corner, radius: number): number {
  return radius * Math.tan(Math.abs(c.turn) / 2);
}

/** The radius that keeps a grown tip inside its limit and inside the frame. */
function tipRadius(c: Corner, radius: number, P: RoundnessParams): number {
  if (c.turn <= 0 || radius >= c.radius) {
    return radius;
  }
  // A radius r leaves the tip of the ink r * reach short of the corner's point.
  const reach = 1 / Math.cos(Math.abs(c.turn) / 2) - 1;
  const out = unit(sub(c.a, c.b));
  const drawnTip = along(c.tip, out, -c.radius * reach);
  let room = Math.abs(c.turn) <= P.miterTurn * DEG ? Infinity : P.tipLimit;
  ([0, 1] as const).forEach(i => {
    if (Math.abs(out[i]) > 1e-6) {
      const edge = out[i] > 0 ? P.frameMax : P.frameMin;
      room = Math.min(room, Math.max(0, (edge - drawnTip[i]) / out[i]));
    }
  });
  return Math.max(radius, c.radius - room / reach);
}

/** The drawn centreline radius of the stroke corner that `c` is an edge of. */
function centrelineRadius(c: Corner, strokeWidth: number): number {
  const half = (c.width ?? strokeWidth) / 2;
  const outer = c.turn > 0 ? c : c.mate;
  if (outer) {
    return Math.max(0, outer.radius - half);
  }
  return c.radius > 0 ? c.radius + half : 0;
}

function distanceToOutline(p: Point, points: readonly Point[]): number {
  return points.reduce((least, b, i) => {
    const a = points[(i || points.length) - 1];
    const ab = sub(b, a);
    const t = dot(sub(p, a), ab) / (dot(ab, ab) || 1);
    return Math.min(
      least,
      distance(p, along(a, ab, Math.max(0, Math.min(1, t)))),
    );
  }, Infinity);
}

/** The last value from `safe` towards `unsafe` that passes the test. */
function lastSafe(
  safe: number,
  unsafe: number,
  passes: (value: number) => boolean,
): number {
  const HALVINGS = 10;
  let [low, high] = [safe, unsafe];
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (passes(middle)) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

/**
 * A corner with ink ahead of its tip and no mate, such as the end of a hole
 * against a side of the drawing. It gets sharper only while the ink ahead
 * keeps the stroke width, or the drawn width where that is less.
 */
function wallRadius(
  c: Corner,
  radius: number,
  others: ReadonlyArray<readonly Point[]>,
  strokeWidth: number,
): number {
  const STEPS = 16;
  const reach = 1 / Math.cos(c.turn / 2) - 1;
  const {out} = cornerCentre(c, 0);
  const wall = (r: number): number => {
    const tip = along(c.tip, out, -r * reach);
    return Math.min(...others.map(points => distanceToOutline(tip, points)));
  };
  const least = Math.min(strokeWidth, wall(c.radius)) - WALL_TOLERANCE;
  let safe = c.radius;
  for (let i = 1; i <= STEPS; i++) {
    const r = c.radius + ((radius - c.radius) * i) / STEPS;
    if (wall(r) < least) {
      return lastSafe(safe, r, x => wall(x) >= least);
    }
    safe = r;
  }
  return safe;
}

/** The radii of sharper corners: cornerScale below 1. */
function sharperRadii(
  {loops, corners, strokeWidth}: DrawingFeatures,
  P: RoundnessParams,
): Map<Corner, number> {
  const radii = new Map(
    corners.map(c => [c, sharperRadius(c, strokeWidth, P)]),
  );
  const outlines = loops.map(l => pointsOf(l.loop.segs));
  loops.forEach(({features}, i) => {
    const others = outlines.filter((_, j) => j !== i);
    features?.forEach(({corner: c}) => {
      const radius = c ? (radii.get(c) ?? 0) : 0;
      if (c && c.turn < 0 && !c.mate && radius < c.radius && others.length) {
        radii.set(c, wallRadius(c, radius, others, strokeWidth));
      }
    });
  });
  return radii;
}

/** The radius of a corner that gets sharper, before the ink ahead of it is known. */
function sharperRadius(
  c: Corner,
  strokeWidth: number,
  P: RoundnessParams,
): number {
  const half = (c.width ?? strokeWidth) / 2;
  const centreline = centrelineRadius(c, strokeWidth) * P.cornerScale;
  return c.turn > 0
    ? tipRadius(c, centreline + Math.min(half, c.radius) * P.cornerScale, P)
    : Math.min(c.radius, Math.max(0, centreline - half));
}

/**
 * The longest tangent of each corner, so that two corners on one straight
 * side do not overlap. Each corner may use half of the side, and what the
 * other one does not want. A sharp junction wants nothing.
 */
function roomOnSides(
  features: readonly Feature[],
  wanted: ReadonlyMap<Corner, number>,
  room: Map<Corner, number>,
): void {
  const n = features.length;
  features.forEach((x, i) => {
    if (!x.side) {
      return;
    }
    const p = features[(i - 1 + n) % n];
    const next = features[(i + 1) % n];
    // A covered corner uses the side that it shows, not the one that covers it.
    const first = p.side ? p.joint : p.cover?.atEnd ? null : p.corner;
    const second =
      x.joint ??
      (next.side || next.cover?.atEnd === false ? null : next.corner);
    // Between a corner and a point, a short line keeps the direction of the side.
    const isPoint = (c: Corner | null): boolean => !c || !wanted.get(c);
    const kept =
      x.line && isPoint(first) !== isPoint(second) ? SHORTEST_LINE : 0;
    const free = distance(first?.tip ?? x.p0, second?.tip ?? x.p1) - kept;
    const limit = (c: Corner | null, other: Corner | null, drawn: number) => {
      if (!c) {
        return;
      }
      let share = drawn;
      // A curved side keeps what the drawing uses; it cannot be cut shorter.
      if (x.line) {
        const used = other ? tangentLength(other, other.radius) : 0;
        const wants = other ? tangentLength(other, wanted.get(other) ?? 0) : 0;
        share = Math.max(Math.min(free / 2, free - used), free - wants, drawn);
      }
      room.set(c, Math.min(room.get(c) ?? Infinity, share));
    };
    limit(first, second, first?.after ?? 0);
    limit(second, first, second?.before ?? 0);
  });
}

/**
 * The radii of softer corners: cornerScale above 1. Every radius in a group
 * grows together, so the arcs keep one centre. The member with the
 * least room limits that amount for the whole group.
 */
function softerRadii(
  {loops, groups, strokeWidth}: DrawingFeatures,
  P: RoundnessParams,
): Map<Corner, number> {
  // The outer edge of these strokes is a dome, so the inner edge does not grow alone.
  const alone = new Set(
    loops.flatMap(({loop, knockout, features}) =>
      loop.hole && !knockout
        ? (features?.flatMap(f =>
            f.corner && !f.corner.mate ? f.corner : [],
          ) ?? [])
        : [],
    ),
  );
  // An arc centre is radius / cos(turn / 2) from the tip. The two edges turn a
  // little differently in stored loops, so the same shift of the centre needs
  // this share of the growth.
  const leads = groups.map(group =>
    group.reduce((a, b) => (b.offsetRadius > a.offsetRadius ? b : a)),
  );
  const share = (c: Corner, i: number): number =>
    Math.cos(c.turn / 2) / Math.cos(leads[i].turn / 2);
  const radiiFor = (growth: readonly number[]): Map<Corner, number> =>
    new Map(
      groups.flatMap((group, i) =>
        group.map((c): [Corner, number] => [
          c,
          growth[i] > 0
            ? Math.max(0, c.offsetRadius + growth[i] * share(c, i))
            : c.radius,
        ]),
      ),
    );
  const wanted = groups.map((group, i) =>
    group.every(c => alone.has(c))
      ? 0
      : centrelineRadius(leads[i], strokeWidth) * (P.cornerScale - 1),
  );
  // The room of every contour comes first: a group can span several contours.
  const room = new Map<Corner, number>();
  const wantedRadii = radiiFor(wanted);
  loops.forEach(({features}) => {
    if (features) {
      roomOnSides(features, wantedRadii, room);
    }
  });
  const most = (c: Corner): number =>
    (room.get(c) ?? Infinity) / Math.tan(Math.abs(c.turn) / 2) - c.offsetRadius;
  return radiiFor(
    groups.map((group, i) =>
      Math.max(
        0,
        Math.min(wanted[i], ...group.map(c => most(c) / share(c, i))),
      ),
    ),
  );
}

/** The new outline radius of every corner. */
export function cornerRadii(
  drawing: DrawingFeatures,
  P: RoundnessParams,
): Map<Corner, number> {
  if (P.cornerScale === 1) {
    return new Map(drawing.corners.map(c => [c, c.radius]));
  }
  return P.cornerScale > 1 ? softerRadii(drawing, P) : sharperRadii(drawing, P);
}

// -------------------------------------------------------------- contours

/** Collects the segments of one contour. A gap between two of them becomes a line. */
class ContourWriter {
  readonly segs: Segment[] = [];
  private start: Point | null = null;
  private current: Point | null = null;
  private startsAlong: Point | null = null;
  private leavesAlong: Point | null = null;

  get empty(): boolean {
    return !this.start;
  }

  /** The segments, or a line without length when only one point is drawn. */
  get run(): Segment[] {
    return this.segs.length || !this.start
      ? this.segs
      : [lineSegment(this.start, this.start)];
  }

  lineTo(p: Point): void {
    if (!this.current) {
      this.start = p;
    } else if (distance(this.current, p) > 1e-3) {
      this.segs.push({letter: 'L', kind: 'L', p0: this.current, end: p});
    } else {
      return;
    }
    this.current = p;
  }

  arcTo(r: number, sweep: 0 | 1, end: Point): void {
    if (!this.current || r <= 1e-3) {
      this.lineTo(end);
      return;
    }
    this.segs.push({
      letter: 'A',
      kind: 'A',
      p0: this.current,
      end,
      arc: {rx: r, ry: r, rot: 0, large: 0, sweep},
    });
    this.current = end;
  }

  draw(segs: readonly Segment[]): void {
    this.lineTo(segs[0].p0);
    this.leavesAlong = null;
    this.segs.push(...segs.filter(s => distance(s.p0, s.end) > 0));
    this.current = segs[segs.length - 1].end;
  }

  /** Draws a corner. The drawn curves on both sides of it meet it without a small line. */
  corner({a, b}: Corner, bend: readonly Segment[]): void {
    const start = bend[0].p0;
    if (this.current) {
      this.current = this.endCurveAt(start, a);
    } else {
      this.startsAlong = a;
    }
    this.draw(bend);
    this.leavesAlong = b;
  }

  /** Draws a curved side. */
  curve(segs: readonly Segment[]): void {
    const [first, ...others] = segs;
    this.draw([
      this.current && this.leavesAlong
        ? startCurveAt(first, this.current, this.leavesAlong)
        : first,
      ...others,
    ]);
  }

  /** Joins the end of the contour to its start. */
  close(): void {
    if (!this.start || !this.current) {
      return;
    }
    if (this.startsAlong) {
      this.endCurveAt(this.start, this.startsAlong);
    } else if (this.leavesAlong) {
      this.segs[0] = startCurveAt(this.segs[0], this.current, this.leavesAlong);
    }
  }

  private endCurveAt(p: Point, direction: Point): Point | null {
    const last = this.segs[this.segs.length - 1];
    if (!last || (last.kind !== 'C' && last.kind !== 'Q')) {
      return this.current;
    }
    const v = joinShift(sub(p, last.end), direction, endTangent(last));
    const end = along(last.end, v, 1);
    this.segs[this.segs.length - 1] =
      last.kind === 'C'
        ? {...last, end, c2: along(last.c2, v, 1)}
        : {...last, end};
    return end;
  }
}

/**
 * How far a drawn curve moves so that only a line along the side is left of
 * `gap`. A curve that meets the side at an angle does not move.
 */
function joinShift(gap: Point, direction: Point, tangent: Point | null): Point {
  if (!tangent || dot(tangent, direction) < SMOOTH_JOIN) {
    return [0, 0];
  }
  const ahead = dot(gap, direction);
  const v = ahead > SHORTEST_LINE ? along(gap, direction, -ahead) : gap;
  return Math.hypot(...v) < CURVE_SHIFT ? v : [0, 0];
}

function startCurveAt(s: Segment, p: Point, direction: Point): Segment {
  if (s.kind !== 'C' && s.kind !== 'Q') {
    return s;
  }
  const back = joinShift(sub(s.p0, p), direction, startTangent(s));
  const p0 = along(s.p0, back, -1);
  return s.kind === 'C' ? {...s, p0, c1: along(s.c1, back, -1)} : {...s, p0};
}

/** The arc of a corner, or its point when the radius is 0. */
function cornerBend(c: Corner, radius: number): Segment[] {
  const t = tangentLength(c, radius);
  const p0 = along(c.tip, c.a, -t);
  const end = along(c.tip, c.b, t);
  if (radius <= 1e-3) {
    return [lineSegment(c.tip, c.tip)];
  }
  const sweep = c.turn > 0 ? 1 : 0;
  const arc = {rx: radius, ry: radius, rot: 0, large: 0, sweep} as const;
  return [{letter: 'A', kind: 'A', p0, end, arc}];
}

/** Draws the part of a corner that the other stroke leaves visible. */
function drawCoveredCorner(
  out: ContourWriter,
  c: Corner,
  {p, atEnd}: Cover,
  radius: number,
): void {
  const t = tangentLength(c, radius);
  const {centre} = cornerCentre(c, radius);
  // The visible side runs along `side` to the corner; the covering edge is
  // parallel to the hidden side and leaves the corner along `edge`.
  const side: Point = atEnd ? c.a : [-c.b[0], -c.b[1]];
  const edge: Point = atEnd ? c.b : [-c.a[0], -c.a[1]];
  const smooth = along(c.tip, side, -t);
  const meeting = along(
    c.tip,
    side,
    cross(sub(p, c.tip), edge) / cross(side, edge),
  );
  let visible = meeting;
  if (dot(sub(meeting, smooth), side) > 0) {
    const w = sub(meeting, centre);
    const b = dot(w, edge);
    const root = b * b - dot(w, w) + radius * radius;
    visible = along(meeting, edge, -b - Math.sqrt(Math.max(0, root)));
  }
  if (visible === meeting) {
    out.lineTo(meeting);
  } else if (atEnd) {
    out.lineTo(smooth);
    out.arcTo(radius, 1, visible);
  } else {
    out.lineTo(visible);
    out.arcTo(radius, 1, smooth);
  }
}

function drawCutCorner(out: ContourWriter, k: CutCorner, scale: number): void {
  // The gap may cut into the arc: the arc ends there at the latest.
  const t = Math.min(
    k.radius * scale * Math.tan(k.turn / 2),
    distance(k.tip, k.cut),
  );
  const radius = t / Math.tan(k.turn / 2);
  if (!k.atEnd) {
    out.lineTo(k.cut);
  }
  out.lineTo(along(k.tip, k.a, -t));
  out.arcTo(radius, 1, along(k.tip, k.b, t));
  if (k.atEnd) {
    out.lineTo(k.cut);
  }
}

/** A line end with the drawn reach and two corners of the given roundness. */
function drawLineEnd(out: ContourWriter, f: Feature, round: number): void {
  const half = f.end / 2;
  const r = half * round;
  const across = unit(sub(f.p1, f.p0));
  const outward: Point = [across[1], -across[0]];
  const c0 = along(f.p0, outward, half);
  const c1 = along(f.p1, outward, half);
  out.lineTo(f.p0);
  out.lineTo(along(c0, outward, -r));
  out.arcTo(r, 1, along(c0, across, r));
  out.lineTo(along(c1, across, -r));
  out.arcTo(r, 1, along(c1, outward, -r));
  out.lineTo(f.p1);
}

/** The points of a contour. Its closing line is implicit, so the start counts too. */
function pointsOf(segs: readonly Segment[]): Point[] {
  return [segs[0].p0, ...segs.flatMap(flattenSegment)];
}

function boundsOf(pts: readonly Point[]): Bounds {
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function centreOf(b: Bounds): Point {
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
}

/**
 * A dot as a square with the same box, or null when the loop is not a dot.
 * `rings` are the centres of the round holes: a dot there is the hub of a
 * disc, which is a circle.
 */
function squareDot(
  loop: OutlineLoop,
  rings: readonly Point[],
  strokeWidth: number,
  P: RoundnessParams,
): Segment[] | null {
  const box = boundsOf(pointsOf(loop.segs));
  const [x0, y0, x1, y1] = box;
  if (
    loop.hole ||
    x1 - x0 >= strokeWidth * P.dotSize ||
    Math.abs(x1 - x0 - (y1 - y0)) >= SAME_PLACE ||
    rings.some(c => distance(c, centreOf(box)) < SAME_PLACE)
  ) {
    return null;
  }
  const out = new ContourWriter();
  const corners: Point[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  corners.forEach(p => out.lineTo(p));
  return out.segs;
}

/** Redraws one contour. A contour that no parameter changes keeps its segments. */
function drawLoop(
  loop: OutlineLoop,
  features: readonly Feature[] | null,
  radii: ReadonlyMap<Corner, number>,
  rings: readonly Point[],
  strokeWidth: number,
  P: RoundnessParams,
): Segment[] {
  if (!features) {
    return (
      (P.endRound === 0 ? squareDot(loop, rings, strokeWidth, P) : null) ??
      loop.segs
    );
  }
  const changes = (c: Corner | null): c is Corner =>
    !!c && Math.abs((radii.get(c) ?? 0) - c.radius) > 1e-6;
  const isEnd = (f: Feature): boolean =>
    f.end > 0 &&
    Math.abs(f.end - strokeWidth) < P.endWidthTolerance &&
    P.endRound < 1;
  const isCut = (f: Feature): boolean =>
    !!f.cut && P.cornerScale < P.cutCornerScale;
  if (
    !features.some(
      f => changes(f.corner) || changes(f.joint) || isEnd(f) || isCut(f),
    )
  ) {
    return loop.segs;
  }
  const out = new ContourWriter();
  // The drawn curve becomes the redrawn one while cornerScale moves `change` away.
  const blended = (
    f: Feature,
    change: number,
    redrawn: readonly Segment[],
  ): readonly Segment[] =>
    change < P.cornerBlend - 1e-6
      ? blendPaths(f.segs, redrawn, change / P.cornerBlend)
      : redrawn;
  const drawnBy = (draw: (part: ContourWriter) => void): Segment[] => {
    const part = new ContourWriter();
    draw(part);
    return part.run;
  };
  const change = Math.abs(1 - P.cornerScale);
  const last = features[features.length - 1];
  const closesWithCorner = !!last.corner || !!last.joint || isCut(last);
  features.forEach(f => {
    if (f.side) {
      if (!f.line) {
        out.curve(f.segs);
      } else if (out.empty && !f.joint && !closesWithCorner) {
        out.lineTo(f.p0);
      }
      if (f.joint) {
        out.corner(f.joint, cornerBend(f.joint, radii.get(f.joint) ?? 0));
      }
    } else if (f.corner && changes(f.corner)) {
      const {corner, cover} = f;
      const radius = radii.get(corner) ?? 0;
      if (cover) {
        const visible = drawnBy(part =>
          drawCoveredCorner(part, corner, cover, radius),
        );
        out.draw(blended(f, change, visible));
      } else {
        out.corner(corner, blended(f, change, cornerBend(corner, radius)));
      }
    } else if (f.cut && isCut(f)) {
      const {cut} = f;
      const redrawn = drawnBy(part => drawCutCorner(part, cut, P.cornerScale));
      out.draw(blended(f, P.cutCornerScale - P.cornerScale, redrawn));
    } else if (isEnd(f)) {
      drawLineEnd(out, f, P.endRound);
    } else {
      out.draw(f.segs);
    }
  });
  out.close();
  return out.segs;
}

// ---------------------------------------------------------------- output

/** Path data of closed contours, in absolute commands. */
function pathData(
  contours: ReadonlyArray<readonly Segment[]>,
  precision: number,
): string {
  const num = (v: number): string => String(Number(v.toFixed(precision)) || 0);
  const pt = (p: Point): string => p.map(num).join(' ');
  return contours
    .map(
      segs =>
        'M' +
        pt(segs[0].p0) +
        segs
          .map(s => {
            switch (s.kind) {
              case 'C':
                return 'C' + [s.c1, s.c2, s.end].map(pt).join(' ');
              case 'Q':
                return 'Q' + [s.c1, s.end].map(pt).join(' ');
              case 'A': {
                const {rx, ry, rot, large, sweep} = s.arc;
                return (
                  'A' +
                  [num(rx), num(ry), rot, large, sweep].join(' ') +
                  ' ' +
                  pt(s.end)
                );
              }
              default:
                return 'L' + pt(s.end);
            }
          })
          .join('') +
        'Z',
    )
    .join('');
}

function withData(path: ExactPath, d: string): ExactPath {
  return path.role
    ? {rule: path.rule, d, role: path.role}
    : {rule: path.rule, d};
}

// ----------------------------------------------------------- bounding box

/** The contours of a drawing by path, and which of them are cut-out lines. */
interface Outline {
  path: number;
  knockout: boolean;
  segs: readonly Segment[];
}

function drawingBounds(outlines: readonly Outline[]): Bounds {
  return boundsOf(outlines.flatMap(o => pointsOf(o.segs)));
}

/** Moves every contour by `delta` per side with the weight morph. A cut-out line gets wider, as a stroke does. */
function changeWeight(
  outlines: readonly Outline[],
  delta: number,
  P: RoundnessParams,
): Outline[] {
  const paths = [...new Set(outlines.map(o => o.path))].map(path => ({
    path,
    own: outlines.filter(o => o.path === path),
  }));
  const exact = paths.map(({own}): ExactPath => ({
    rule: 'evenodd',
    d: pathData(
      own.map(o => o.segs),
      6,
    ),
  }));
  const contoursWith = (holeFactor: number): Segment[][][] =>
    weight(
      exact,
      delta,
      resolveParams({
        frameLock: 0,
        miterCap: P.boxMiterCap,
        precision: 6,
        holeFactor,
      }),
    ).map(p => {
      const contours: Segment[][] = [];
      parse(p.d).forEach(s => {
        if (s.kind === 'M') {
          contours.push([]);
        } else if (s.kind !== 'Z' && distance(s.p0, s.end) > 1e-5) {
          contours[contours.length - 1].push(s);
        }
      });
      return contours;
    });
  const counters = contoursWith(1);
  const knockouts = outlines.some(o => o.knockout)
    ? contoursWith(-1)
    : counters;
  return paths.flatMap(({own}, i) =>
    own.map((o, j) => ({
      ...o,
      segs: (o.knockout ? knockouts : counters)[i][j],
    })),
  );
}

type MapPoint = (p: Point) => Point;

function transformed(o: Outline, map: MapPoint, scale: number): Outline {
  return {
    ...o,
    segs: o.segs.map((s): Segment => {
      const ends = {...s, p0: map(s.p0), end: map(s.end)};
      switch (ends.kind) {
        case 'C':
          return {...ends, c1: map(ends.c1), c2: map(ends.c2)};
        case 'Q':
          return {...ends, c1: map(ends.c1)};
        case 'A':
          return {
            ...ends,
            arc: {
              ...ends.arc,
              rx: ends.arc.rx * scale,
              ry: ends.arc.ry * scale,
            },
          };
        default:
          return ends;
      }
    }),
  };
}

/** Shrinks a drawing that grew back into `box`, about the box's centre, at the same stroke width. */
function fitToBox(
  outlines: readonly Outline[],
  box: Bounds,
  strokeWidth: number,
  P: RoundnessParams,
): readonly Outline[] {
  const MAX_ROUNDS = 5;
  const size = (b: Bounds): Point => [b[2] - b[0], b[3] - b[1]];
  const target = size(box);
  let grown = size(drawingBounds(outlines));
  let k = 1;
  let out = outlines;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    // The stroke keeps its width, so only the box less one stroke scales.
    const ratios = ([0, 1] as const).flatMap(i =>
      grown[i] > target[i] + P.boxTolerance && target[i] > strokeWidth
        ? [(target[i] - strokeWidth) / (grown[i] - strokeWidth)]
        : [],
    );
    if (!ratios.length) {
      break;
    }
    k *= Math.min(...ratios);
    const heavier = changeWeight(outlines, (strokeWidth / 2) * (1 / k - 1), P);
    const b = drawingBounds(heavier);
    const shift = sub(centreOf(box), along([0, 0], centreOf(b), k));
    const scale = k;
    out = heavier.map(o =>
      transformed(
        o,
        p => [p[0] * scale + shift[0], p[1] * scale + shift[1]],
        scale,
      ),
    );
    grown = size(drawingBounds(out));
  }
  return out;
}

// ----------------------------------------------------------------- morph

/** Applies one roundness to a prepared drawing. */
export function applyRoundness(
  {paths, drawing, sharpLimit}: PreparedRoundness,
  params?: RoundnessParams,
): ExactPath[] {
  const asked = params ?? resolveRoundnessParams();
  const P = {
    ...asked,
    cornerScale: Math.max(asked.cornerScale, sharpLimit),
    endRound: Math.max(asked.endRound, sharpLimit),
  };
  if (P.cornerScale === 1 && P.endRound === 1) {
    return paths.map(p => ({...p}));
  }
  const {loops, strokeWidth} = drawing;
  const radii = cornerRadii(drawing, P);
  const rings = loops
    .filter(l => l.loop.hole && !l.features)
    .map(l => centreOf(boundsOf(pointsOf(l.loop.segs))));
  const outlines = loops.map(({loop, knockout, features}): Outline => ({
    path: loop.path,
    knockout,
    segs: drawLoop(loop, features, radii, rings, strokeWidth, P),
  }));
  const drawn = loops.map(({loop, knockout}): Outline => ({
    path: loop.path,
    knockout,
    segs: loop.segs,
  }));
  const fitted =
    P.keepBox && outlines.length
      ? fitToBox(outlines, drawingBounds(drawn), strokeWidth, P)
      : outlines;
  return paths.map((p, i) => {
    const own = fitted.filter(o => o.path === i);
    return own.every(o => loops.some(l => l.loop.segs === o.segs))
      ? {...p}
      : withData(
          p,
          pathData(
            own.map(o => o.segs),
            P.precision,
          ),
        );
  });
}

/** The roundness morph. `strokes` is the stored result of `strokesOf(paths)`. */
export function roundness(
  paths: readonly ExactPath[],
  strokes: RoundnessData,
  params?: RoundnessParams,
): ExactPath[] {
  const P = params ?? resolveRoundnessParams();
  return applyRoundness(prepareRoundness(paths, strokes, P), P);
}
