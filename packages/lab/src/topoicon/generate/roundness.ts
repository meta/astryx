// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundness.ts
 * @input A drawing's exact paths and the roundness parameters
 * @output Exports `roundness`, `prepareRoundness`, `applyRoundness` and the
 *   parameter table
 * @position Internal to Lab, build time only; the `roundness` morph of the
 *   variant build
 *
 * Restyles the corners and line ends of a stroke drawing stored as outlines.
 * One centreline radius r per stroke corner gives both edges: the outer edge
 * gets r plus half the stroke, the inner edge r minus half the stroke.
 * Circles, domes, pill ends and scallops keep their curves.
 */

import {
  DETECT_PARAMS,
  findFeatures,
  type Corner,
  type CutCorner,
  type DrawingFeatures,
  type Feature,
} from './cornerFeatures';
import {
  parse,
  resolveParams,
  resolveTable,
  weight,
  type ParamLevel,
  type ParamSpec,
  type Segment,
} from './modulate';
import {
  GRAPH_PARAMS,
  along,
  distance,
  flattenSegment,
  outlineLoops,
  strokeGraph,
  sub,
  unit,
  type OutlineLoop,
} from './strokeGraph';
import type {Bounds} from './geometry';
import type {ExactPath, Point} from '../format/types';

const DEG = Math.PI / 180;
/** Stored loops are rounded to 0.1 units; positions this close are the same. */
const SAME_PLACE = 0.2;

/** Every tuning number of the roundness morph. */
export const PARAMS = {
  ...GRAPH_PARAMS,
  ...DETECT_PARAMS,
  solidStrokeWidth: {...GRAPH_PARAMS.solidStrokeWidth, default: 2},
  cornerScale: {
    type: 'number',
    default: 1,
    min: 0,
    max: 3,
    doc: 'Multiplier on the centreline radius of every stroke corner. 0 = no radius.',
  },
  joinRound: {
    type: 'number',
    default: 1,
    min: 0,
    max: 1,
    doc: 'Share of half the stroke width that the outer edge of a corner adds to the centreline radius. 1 = a round join; 0 = a mitered join.',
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

/** The analysis of a drawing. Cache it to build several levels. */
export interface PreparedRoundness {
  paths: readonly ExactPath[];
  drawing: DrawingFeatures;
}

/** Finds the corners and line ends once. Only the detection parameters matter here. */
export function prepareRoundness(
  paths: readonly ExactPath[],
  params?: RoundnessParams,
): PreparedRoundness {
  const P = params ?? resolveRoundnessParams();
  const loops = outlineLoops(paths);
  return {paths, drawing: findFeatures(loops, strokeGraph(loops, P), P)};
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

/** The new outline radius of a corner, before the room on its sides is known. */
function targetRadius(
  c: Corner,
  strokeWidth: number,
  P: RoundnessParams,
): number {
  if (P.cornerScale === 1 && P.joinRound === 1) {
    return c.radius;
  }
  const half = (c.width ?? strokeWidth) / 2;
  const outer = c.turn > 0 ? c : c.mate;
  const drawn =
    outer && outer.radius > 0
      ? Math.max(0, outer.radius - half)
      : c.turn < 0 && c.radius > 0
        ? c.radius + half
        : 0;
  const centreline = drawn * P.cornerScale;
  if (c.turn < 0) {
    return Math.max(0, centreline - half);
  }
  return tipRadius(c, centreline + Math.min(half, c.radius) * P.joinRound, P);
}

/**
 * Limits the radii so that two corners on one straight side do not overlap.
 * Each corner may use half of the side, and what the other one leaves free.
 */
function limitToSides(
  features: readonly Feature[],
  radii: Map<Corner, number>,
): void {
  const room = new Map<Corner, number>();
  const n = features.length;
  features.forEach((x, i) => {
    if (!x.side) {
      return;
    }
    const p = features[(i - 1 + n) % n];
    const next = features[(i + 1) % n];
    const first = p.side ? p.joint : p.corner;
    const second = x.joint ?? (next.side ? null : next.corner);
    const free = distance(first?.tip ?? x.p0, second?.tip ?? x.p1);
    const limit = (c: Corner | null, other: Corner | null, drawn: number) => {
      if (!c) {
        return;
      }
      // A curved side keeps what the drawing uses; it cannot be cut shorter.
      const taken = other ? tangentLength(other, radii.get(other) ?? 0) : 0;
      const share = x.line
        ? Math.max(other ? free / 2 : free, free - taken, drawn)
        : drawn;
      room.set(c, Math.min(room.get(c) ?? Infinity, share));
    };
    limit(first, second, first?.after ?? 0);
    limit(second, first, second?.before ?? 0);
  });
  room.forEach((max, c) => {
    const r = radii.get(c) ?? 0;
    if (tangentLength(c, r) > max + 1e-6) {
      // The drawn radius fits, also where the fitted tip says that it does not.
      const fit = max / Math.tan(Math.abs(c.turn) / 2);
      radii.set(c, Math.max(fit, Math.min(r, c.radius)));
    }
  });
}

/**
 * Gives both edges of a stroke corner the smaller of their centreline radii
 * when one of them has no room to grow, so the stroke keeps its width.
 */
function matchEdges(
  corners: readonly Corner[],
  radii: Map<Corner, number>,
  targets: ReadonlyMap<Corner, number>,
  P: RoundnessParams,
): void {
  corners.forEach(outer => {
    const inner = outer.mate;
    if (outer.turn <= 0 || !inner || outer.width === null) {
      return;
    }
    const half = outer.width / 2;
    const join = half * P.joinRound;
    const ro = radii.get(outer) ?? 0;
    const ri = radii.get(inner) ?? 0;
    const innerIsLimited = ri < (targets.get(inner) ?? 0) - 1e-6;
    const centreline = Math.min(ro - join, innerIsLimited ? ri + half : ro);
    if (ro > outer.radius) {
      radii.set(outer, Math.max(outer.radius, centreline + join));
    }
    if (ri > inner.radius) {
      // The inner edge grows no more than the centreline does.
      const growth = centreline - Math.max(0, outer.radius - half);
      radii.set(
        inner,
        Math.max(
          inner.radius,
          Math.min(ri, centreline - half, inner.radius + growth),
        ),
      );
    }
  });
}

// -------------------------------------------------------------- contours

/** Collects the segments of one contour. A gap between two of them becomes a line. */
class ContourWriter {
  readonly segs: Segment[] = [];
  private start: Point | null = null;
  private current: Point | null = null;

  get empty(): boolean {
    return !this.start;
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
    this.segs.push(...segs);
    this.current = segs[segs.length - 1].end;
  }
}

function drawCorner(out: ContourWriter, c: Corner, radius: number): void {
  const t = tangentLength(c, radius);
  out.lineTo(along(c.tip, c.a, -t));
  out.arcTo(radius, c.turn > 0 ? 1 : 0, along(c.tip, c.b, t));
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
  const last = features[features.length - 1];
  const closesWithCorner = !!last.corner || !!last.joint || isCut(last);
  features.forEach(f => {
    if (f.side) {
      if (!f.line) {
        out.draw(f.segs);
      } else if (out.empty && !f.joint && !closesWithCorner) {
        out.lineTo(f.p0);
      }
      if (f.joint) {
        drawCorner(out, f.joint, radii.get(f.joint) ?? 0);
      }
    } else if (f.corner && changes(f.corner)) {
      drawCorner(out, f.corner, radii.get(f.corner) ?? 0);
    } else if (f.cut && isCut(f)) {
      drawCutCorner(out, f.cut, P.cornerScale);
    } else if (isEnd(f)) {
      drawLineEnd(out, f, P.endRound);
    } else {
      out.draw(f.segs);
    }
  });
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
        } else if (s.kind !== 'Z') {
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
  {paths, drawing}: PreparedRoundness,
  params?: RoundnessParams,
): ExactPath[] {
  const P = params ?? resolveRoundnessParams();
  if (P.cornerScale === 1 && P.joinRound === 1 && P.endRound === 1) {
    return paths.map(p => ({...p}));
  }
  const {loops, corners, strokeWidth} = drawing;
  const targets = new Map(
    corners.map(c => [c, targetRadius(c, strokeWidth, P)]),
  );
  const radii = new Map(targets);
  loops.forEach(({loop, knockout, features}) => {
    if (!features) {
      return;
    }
    if (loop.hole && !knockout) {
      // The outer edge of this stroke is a dome, so the inner edge does not grow alone.
      features.forEach(({corner}) => {
        if (corner && !corner.mate) {
          const r = radii.get(corner) ?? 0;
          radii.set(corner, Math.min(r, corner.radius));
        }
      });
    }
    limitToSides(features, radii);
  });
  matchEdges(corners, radii, targets, P);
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

/** The roundness morph: `applyRoundness(prepareRoundness(paths, params), params)`. */
export function roundness(
  paths: readonly ExactPath[],
  params?: RoundnessParams,
): ExactPath[] {
  const P = params ?? resolveRoundnessParams();
  return applyRoundness(prepareRoundness(paths, P), P);
}
