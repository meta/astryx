// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modulate.ts
 * @input Exact SVG paths of an anchor master (`ExactPath[]`, paint order)
 * @output Exports the weight modulation (`weight`, `prepare`, `apply`), its
 *   parameter table and helpers, and the path parser the other morphs use
 * @position Internal to Lab; the base of the variant build, fill morph,
 *   point deltas and master lint
 *
 * A heavier or lighter weight moves every boundary point along its normal,
 * away from the ink, by delta x factor. The output keeps the anchor's
 * commands, letters and point count, so a drawn master stores as a delta.
 */

import type {ExactPath, Point} from '../format/types';

/** One declared tuning number of a transform. */
export interface ParamSpec {
  readonly type: 'number';
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly doc: string;
}

/** Every tuning number of the weight modulation. Sets, glyphs and themes override them. */
export const PARAMS = {
  strokePer100: {
    type: 'number',
    default: 0.25,
    min: 0,
    max: 2,
    doc: 'Stroke change in SVG units per 100 weight units; delta per side is half of it.',
  },
  anchorWeight: {
    type: 'number',
    default: 500,
    min: 100,
    max: 900,
    doc: 'Weight of the anchor master that the modulation starts from.',
  },
  miterCap: {
    type: 'number',
    default: 2,
    min: 1,
    max: 16,
    doc: 'Longest corner displacement, as a multiple of the per-side delta.',
  },
  outerFactor: {
    type: 'number',
    default: 1,
    min: -2,
    max: 2,
    doc: 'Factor for outer contours (silhouettes). With holeFactor it says where a closed stroke grows: 1 and 1 = centred; 0 and 2 = inward only (the silhouette stays); 2 and 0 = outward only.',
  },
  holeFactor: {
    type: 'number',
    default: 1,
    min: -2,
    max: 2,
    doc: 'Factor for hole contours (counters, knockouts). 1 = a hole shrinks as much as an outer edge grows; below 1 keeps counters more open; negative widens the hole like a stroke.',
  },
  weightScale: {
    type: 'number',
    default: 1,
    min: 0,
    max: 4,
    doc: 'Per-glyph or per-variant multiplier on the per-side delta (a fitted override).',
  },
  frameLock: {
    type: 'number',
    default: 1,
    min: 0,
    max: 1,
    doc: '1 = the ink never crosses the frame. For a heavier weight a point on the frame does not move outward (lighter weights move it inward, as the drawings do), every moved point (control points too) stays inside the frame less frameInset, and an arc that would bulge out keeps a smaller radius. 0 = off.',
  },
  roundTolerance: {
    type: 'number',
    default: 0.02,
    min: 0,
    max: 0.2,
    doc: 'A contour is a round part when its radius varies by at most this share (a disc, a ring, a badge). A round part that would cross the frame moves inward as a whole, with the parts inside it, instead of being flattened at the frame.',
  },
  frameInset: {
    type: 'number',
    default: 0,
    min: 0,
    max: 4,
    doc: 'Margin inside the frame that moved points may not cross, SVG units (the live area edge).',
  },
  frameMin: {
    type: 'number',
    default: 0,
    min: -24,
    max: 24,
    doc: 'Frame edge (left and top), SVG units.',
  },
  frameMax: {
    type: 'number',
    default: 24,
    min: 0,
    max: 48,
    doc: 'Frame edge (right and bottom), SVG units.',
  },
  sliverMaxArea: {
    type: 'number',
    default: 0.1,
    min: 0,
    max: 2,
    doc: 'A loop that returns to its start point (a run of segments inside a contour, or a whole contour) and encloses at most this much area, in square SVG units, is a sliver: a drawing artefact, not a feature. It moves rigidly with the point it hangs on, so a weight change cannot open it into a spike.',
  },
  sliverMaxExtent: {
    type: 'number',
    default: 1.5,
    min: 0,
    max: 6,
    doc: 'Largest width or height of a sliver, SVG units.',
  },
  sizeBoostPer8px: {
    type: 'number',
    default: 0.25,
    min: -2,
    max: 2,
    doc: 'Extra weight per side, in px at the target size, for each 8px below 24 (small icons are drawn heavier). Fitted on drawn 20px and 16px masters: median +0.15px at 20, +0.25px at 16.',
  },
  precision: {
    type: 'number',
    default: 3,
    min: 0,
    max: 6,
    doc: 'Decimals in the output path data.',
  },
} as const satisfies Record<string, ParamSpec>;

export type ModulateParamName = keyof typeof PARAMS;

/** Resolved weight-modulation parameters. */
export type ModulateParams = Record<ModulateParamName, number>;

/** One override level: parameter names to values. Unknown names throw. */
export type ParamLevel = Readonly<Record<string, unknown>>;

/**
 * Merges parameter levels over the defaults of one parameter table. Later
 * levels win (set, then glyph, then theme). Values are clamped to the
 * declared range. `what` names the transform in the error for an unknown name.
 */
export function resolveTable<K extends string>(
  table: Readonly<Record<K, ParamSpec>>,
  what: string,
  levels: ReadonlyArray<ParamLevel | null | undefined>,
): Record<K, number> {
  const isName = (k: string): k is K =>
    Object.prototype.hasOwnProperty.call(table, k);
  const out = Object.fromEntries(
    (Object.keys(table) as K[]).map(k => [k, table[k].default]),
  ) as Record<K, number>;
  for (const level of levels) {
    if (!level) {
      continue;
    }
    Object.keys(level).forEach(k => {
      if (!isName(k)) {
        throw new Error('unknown ' + what + ' parameter: ' + k);
      }
      const spec = table[k];
      const v = level[k];
      if (typeof v !== 'number' || !isFinite(v)) {
        throw new TypeError(k + ' must be a finite number');
      }
      out[k] = Math.min(spec.max, Math.max(spec.min, v));
    });
  }
  return out;
}

/** Merges weight-modulation parameter levels over the declared defaults. */
export function resolveParams(
  ...levels: Array<ParamLevel | null | undefined>
): ModulateParams {
  return resolveTable(PARAMS, 'weight-modulation', levels);
}

/** Delta per side for a weight, from the declared stroke rate. */
export function deltaForWeight(
  weight: number,
  params?: ModulateParams,
): number {
  const p = params ?? resolveParams();
  return (
    ((((weight - p.anchorWeight) / 100) * p.strokePer100) / 2) * p.weightScale
  );
}

// ---------------------------------------------------------------- parse

/** Move coefficients of one segment: each moved number is base + delta x coefficient. */
export interface SegmentMove {
  end: Point;
  c1?: Point;
  c2?: Point;
  r?: number;
}

export interface ArcParams {
  rx: number;
  ry: number;
  rot: number;
  large: 0 | 1;
  sweep: 0 | 1;
}

interface SegmentCommon {
  /** The letter as drawn (an implicit line after a move gets `L` or `l`). */
  letter: string;
  p0: Point;
  end: Point;
  mv?: SegmentMove;
  /** The move before the frame lock, for round parts and lighter weights. */
  mvFree?: SegmentMove;
  sliver?: boolean;
  /** The start move a sliver rewrite reads; set only during that rewrite. */
  m0?: Point;
}

export interface LineSegment extends SegmentCommon {
  kind: 'M' | 'L' | 'Z';
  c1?: undefined;
  c2?: undefined;
  arc?: undefined;
}

export interface CubicSegment extends SegmentCommon {
  kind: 'C';
  c1: Point;
  c2: Point;
  arc?: undefined;
}

export interface QuadSegment extends SegmentCommon {
  kind: 'Q';
  c1: Point;
  c2?: undefined;
  arc?: undefined;
}

export interface ArcSegment extends SegmentCommon {
  kind: 'A';
  arc: ArcParams;
  c1?: undefined;
  c2?: undefined;
}

/** One segment in absolute coordinates with full control points. */
export type Segment = LineSegment | CubicSegment | QuadSegment | ArcSegment;

/** A path command and its numbers. */
export type PathToken = [string, number[]];

const CMD = /[MmLlHhVvCcSsQqTtAaZz]/;
const ARITY: Readonly<Record<string, number>> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

function tokenize(d: string): PathToken[] {
  const out: PathToken[] = [];
  const n = d.length;
  const num = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
  let i = 0;
  let cmd: string | null = null;
  while (i < n) {
    const ch = d[i];
    if (ch === ' ' || ch === ',' || ch === '\n' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }
    if (CMD.test(ch)) {
      cmd = ch;
      out.push([ch, []]);
      i++;
      continue;
    }
    if (cmd === null) {
      throw new Error('number before the first command');
    }
    const nums = out[out.length - 1][1];
    // Arc flags may be written without separators ("a1 1 0 011 1").
    if (
      (cmd === 'A' || cmd === 'a') &&
      (nums.length % 7 === 3 || nums.length % 7 === 4) &&
      (ch === '0' || ch === '1')
    ) {
      nums.push(+ch);
      i++;
      continue;
    }
    const m = num.exec(d.slice(i));
    if (!m) {
      throw new Error('unexpected character ' + ch + ' at ' + i);
    }
    nums.push(parseFloat(m[0]));
    i += m[0].length;
  }
  return out;
}

/** Parses path data into absolute segments. */
export function parse(d: string): Segment[] {
  const segs: Segment[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let prev: Segment | null = null;
  tokenize(d).forEach(([cmd, nums]) => {
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    if (up === 'Z') {
      segs.push({letter: cmd, kind: 'Z', p0: [cx, cy], end: [sx, sy]});
      cx = sx;
      cy = sy;
      prev = null;
      return;
    }
    const a = ARITY[up];
    for (let j = 0; j < nums.length; j += a) {
      const v = nums.slice(j, j + a);
      let letter = cmd;
      if (up === 'M' && j > 0) {
        letter = rel ? 'l' : 'L';
      }
      const U = letter.toUpperCase();
      const ox = rel ? cx : 0;
      const oy = rel ? cy : 0;
      const p0: Point = [cx, cy];
      const last: Segment | null = prev;
      let s: Segment;
      if (U === 'M') {
        s = {letter, kind: 'M', p0, end: [v[0] + ox, v[1] + oy]};
        sx = s.end[0];
        sy = s.end[1];
      } else if (U === 'L') {
        s = {letter, kind: 'L', p0, end: [v[0] + ox, v[1] + oy]};
      } else if (U === 'H') {
        s = {letter, kind: 'L', p0, end: [v[0] + ox, cy]};
      } else if (U === 'V') {
        s = {letter, kind: 'L', p0, end: [cx, v[0] + oy]};
      } else if (U === 'C') {
        s = {
          letter,
          kind: 'C',
          p0,
          c1: [v[0] + ox, v[1] + oy],
          c2: [v[2] + ox, v[3] + oy],
          end: [v[4] + ox, v[5] + oy],
        };
      } else if (U === 'S') {
        const c1: Point =
          last && last.kind === 'C'
            ? [2 * cx - last.c2[0], 2 * cy - last.c2[1]]
            : [cx, cy];
        s = {
          letter,
          kind: 'C',
          p0,
          c1,
          c2: [v[0] + ox, v[1] + oy],
          end: [v[2] + ox, v[3] + oy],
        };
      } else if (U === 'Q') {
        s = {
          letter,
          kind: 'Q',
          p0,
          c1: [v[0] + ox, v[1] + oy],
          end: [v[2] + ox, v[3] + oy],
        };
      } else if (U === 'T') {
        const c1: Point =
          last && last.kind === 'Q'
            ? [2 * cx - last.c1[0], 2 * cy - last.c1[1]]
            : [cx, cy];
        s = {letter, kind: 'Q', p0, c1, end: [v[0] + ox, v[1] + oy]};
      } else {
        s = {
          letter,
          kind: 'A',
          p0,
          arc: {
            rx: Math.abs(v[0]),
            ry: Math.abs(v[1]),
            rot: v[2],
            large: v[3] ? 1 : 0,
            sweep: v[4] ? 1 : 0,
          },
          end: [v[5] + ox, v[6] + oy],
        };
      }
      segs.push(s);
      cx = s.end[0];
      cy = s.end[1];
      prev = s;
    }
  });
  return segs;
}

// ------------------------------------------------------------ geometry
function sub(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1]];
}
function len(v: Point): number {
  return Math.hypot(v[0], v[1]);
}
function unit(v: Point): Point | null {
  const l = len(v);
  return l > 1e-9 ? [v[0] / l, v[1] / l] : null;
}
function same(a: Point, b: Point): boolean {
  return Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
}

/** SVG arc endpoint to centre parameterisation (SVG 1.1 F.6.5). */
export function arcCenter(p0: Point, s: ArcSegment): Point | null {
  const a = s.arc;
  const phi = (a.rot * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (p0[0] - s.end[0]) / 2;
  const dy = (p0[1] - s.end[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  let rx = a.rx;
  let ry = a.ry;
  if (rx < 1e-9 || ry < 1e-9 || (!x1 && !y1)) {
    return null;
  }
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) {
    const k = Math.sqrt(lam);
    rx *= k;
    ry *= k;
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = Math.sqrt(Math.max(0, num / den)) * (a.large === a.sweep ? -1 : 1);
  const cxp = (co * rx * y1) / ry;
  const cyp = (-co * ry * x1) / rx;
  return [
    cos * cxp - sin * cyp + (p0[0] + s.end[0]) / 2,
    sin * cxp + cos * cyp + (p0[1] + s.end[1]) / 2,
  ];
}

/** Unit tangent at the start of a segment, or null for a degenerate one. */
export function startTangent(s: Segment): Point | null {
  if (s.kind === 'L' || s.kind === 'Z') {
    return unit(sub(s.end, s.p0));
  }
  if (s.kind === 'C') {
    return (
      unit(sub(s.c1, s.p0)) ?? unit(sub(s.c2, s.p0)) ?? unit(sub(s.end, s.p0))
    );
  }
  if (s.kind === 'Q') {
    return unit(sub(s.c1, s.p0)) ?? unit(sub(s.end, s.p0));
  }
  if (s.kind === 'A') {
    const c = arcCenter(s.p0, s);
    if (!c) {
      return unit(sub(s.end, s.p0));
    }
    // The tangent is the radius turned in the sweep direction.
    const r = sub(s.p0, c);
    return unit(s.arc.sweep ? [-r[1], r[0]] : [r[1], -r[0]]);
  }
  return null;
}

/** Unit tangent at the end of a segment, or null for a degenerate one. */
export function endTangent(s: Segment): Point | null {
  if (s.kind === 'L' || s.kind === 'Z') {
    return unit(sub(s.end, s.p0));
  }
  if (s.kind === 'C') {
    return (
      unit(sub(s.end, s.c2)) ?? unit(sub(s.end, s.c1)) ?? unit(sub(s.end, s.p0))
    );
  }
  if (s.kind === 'Q') {
    return unit(sub(s.end, s.c1)) ?? unit(sub(s.end, s.p0));
  }
  if (s.kind === 'A') {
    const c = arcCenter(s.p0, s);
    if (!c) {
      return unit(sub(s.end, s.p0));
    }
    const r = sub(s.end, c);
    return unit(s.arc.sweep ? [-r[1], r[0]] : [r[1], -r[0]]);
  }
  return null;
}

/** The flattened polygon of a contour, for the ink-side test. */
function flattenContour(segs: Segment[]): Point[] {
  const pts: Point[] = [];
  segs.forEach(s => {
    if (s.kind === 'M') {
      pts.push(s.end);
      return;
    }
    const n = s.kind === 'L' || s.kind === 'Z' ? 1 : 12;
    for (let i = 1; i <= n; i++) {
      pts.push(pointAt(s, i / n));
    }
  });
  return pts;
}

/** The point at parameter t of a segment. */
export function pointAt(s: Segment, t: number): Point {
  const u = 1 - t;
  if (s.kind === 'C') {
    return [
      u * u * u * s.p0[0] +
        3 * u * u * t * s.c1[0] +
        3 * u * t * t * s.c2[0] +
        t * t * t * s.end[0],
      u * u * u * s.p0[1] +
        3 * u * u * t * s.c1[1] +
        3 * u * t * t * s.c2[1] +
        t * t * t * s.end[1],
    ];
  }
  if (s.kind === 'Q') {
    return [
      u * u * s.p0[0] + 2 * u * t * s.c1[0] + t * t * s.end[0],
      u * u * s.p0[1] + 2 * u * t * s.c1[1] + t * t * s.end[1],
    ];
  }
  if (s.kind === 'A') {
    const c = arcCenter(s.p0, s);
    if (c) {
      const a0 = Math.atan2(s.p0[1] - c[1], s.p0[0] - c[0]);
      const a1 = Math.atan2(s.end[1] - c[1], s.end[0] - c[0]);
      let da = a1 - a0;
      if (s.arc.sweep && da < 0) {
        da += 2 * Math.PI;
      }
      if (!s.arc.sweep && da > 0) {
        da -= 2 * Math.PI;
      }
      const r0 = len(sub(s.p0, c));
      const r1 = len(sub(s.end, c));
      const r = r0 + (r1 - r0) * t;
      const a = a0 + da * t;
      return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
    }
  }
  return [
    s.p0[0] + (s.end[0] - s.p0[0]) * t,
    s.p0[1] + (s.end[1] - s.p0[1]) * t,
  ];
}

function winding(pt: Point, poly: Point[]): number {
  let w = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    if (a[1] <= pt[1]) {
      if (
        b[1] > pt[1] &&
        (b[0] - a[0]) * (pt[1] - a[1]) - (pt[0] - a[0]) * (b[1] - a[1]) > 0
      ) {
        w++;
      }
    } else if (
      b[1] <= pt[1] &&
      (b[0] - a[0]) * (pt[1] - a[1]) - (pt[0] - a[0]) * (b[1] - a[1]) < 0
    ) {
      w--;
    }
  }
  return w;
}

function polyArea(poly: Point[]): number {
  let a = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function polyPerimeter(poly: Point[]): number {
  let l = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    l += len(sub(poly[(i + 1) % n], poly[i]));
  }
  return l;
}

// ---------------------------------------------------------------- prepare

/** A round part (disc, ring, badge) and the contours that move with it. */
export interface RoundPart {
  cx: number;
  cy: number;
  r: number;
  /** Radius change per unit delta. */
  rate: number;
  members: Contour[];
  leader?: boolean;
}

/** One contour of a prepared path. */
export interface Contour {
  segs: Segment[];
  /** -1 or 1: the side of the tangent that points away from the ink. */
  sgn: number;
  hole: boolean;
  avgWidth: number;
  factor: number;
  smallestArc: number;
  startMove?: Point;
  round?: RoundPart;
  /** The round part this contour moves with. */
  follows?: Contour;
}

export interface PreparedPath {
  rule: ExactPath['rule'];
  role?: ExactPath['role'];
  segs: Segment[];
  contours: Contour[];
}

/** The per-vertex work of a modulation, done once per glyph. */
export interface Prepared {
  params: ModulateParams;
  paths: PreparedPath[];
}

function splitContours(segs: Segment[]): Segment[][] {
  const out: Segment[][] = [];
  let cur: Segment[] | null = null;
  segs.forEach(s => {
    if (s.kind === 'M') {
      cur = [s];
      out.push(cur);
      return;
    }
    if (!cur) {
      cur = [{letter: 'M', kind: 'M', p0: [0, 0], end: s.p0}];
      out.push(cur);
    }
    cur.push(s);
  });
  return out;
}

/**
 * Does the per-vertex work once: unit normals, capped miter factors and
 * handle-length rates. Cache the result per glyph and call `apply`.
 */
export function prepare(
  paths: readonly ExactPath[],
  params?: ModulateParams,
): Prepared {
  const P = params ?? resolveParams();
  const parsed = paths.map(p => ({
    rule: p.rule,
    role: p.role,
    segs: parse(p.d),
  }));
  // The ink test covers every path (the paint-order union), each with its own rule.
  const shapes = parsed.map(p => ({
    rule: p.rule,
    polys: splitContours(p.segs).map(flattenContour),
  }));
  const inked = (pt: Point): boolean =>
    shapes.some(sh => {
      let w = 0;
      sh.polys.forEach(poly => {
        w += winding(pt, poly);
      });
      return sh.rule === 'evenodd' ? w % 2 !== 0 : w !== 0;
    });
  const prepared: Prepared = {
    params: P,
    paths: parsed.map(p => {
      const contours = splitContours(p.segs).map((segs): Contour => {
        const poly = flattenContour(segs);
        const area = polyArea(poly);
        const perim = polyPerimeter(poly);
        // The ink side: probe both sides of the first segments until three votes agree.
        let votes = 0;
        for (let i = 0; i < segs.length && Math.abs(votes) < 3; i++) {
          const s = segs[i];
          if (s.kind === 'M') {
            continue;
          }
          const m = pointAt(s, 0.5);
          const t = unit(sub(pointAt(s, 0.55), pointAt(s, 0.45)));
          if (!t) {
            continue;
          }
          const nl: Point = [-t[1], t[0]];
          const e = 0.02;
          const left = inked([m[0] + nl[0] * e, m[1] + nl[1] * e]);
          const right = inked([m[0] - nl[0] * e, m[1] - nl[1] * e]);
          if (left && !right) {
            votes++;
          } else if (right && !left) {
            votes--;
          }
        }
        const sgn = votes > 0 ? -1 : votes < 0 ? 1 : area > 0 ? -1 : 1;
        // A hole is a contour whose outside is ink.
        const hole = sgn < 0 === area < 0;
        const avgWidth = perim > 0 ? (2 * Math.abs(area)) / perim : 0;
        const factor = hole ? P.holeFactor : P.outerFactor;
        const smallestArc = Math.min(
          ...segs.map(s =>
            s.kind === 'A' ? Math.min(s.arc.rx, s.arc.ry) : Infinity,
          ),
        );
        return {segs, sgn, hole, avgWidth, factor, smallestArc};
      });
      const out: PreparedPath = {rule: p.rule, segs: p.segs, contours};
      if (p.role !== undefined) {
        out.role = p.role;
      }
      return out;
    }),
  };
  plan(prepared);
  markSlivers(prepared);
  findRoundParts(prepared);
  return prepared;
}

function normal(t: Point, sgn: number): Point {
  return [-t[1] * sgn, t[0] * sgn];
}

function scale(v: Point, k: number): Point {
  return [v[0] * k, v[1] * k];
}

/** The miter move of a vertex between normals na and nb, capped at miterCap. */
function miterMove(
  na: Point | null,
  nb: Point | null,
  miterCap: number,
): Point {
  if (!na && !nb) {
    return [0, 0];
  }
  if (!na) {
    return nb ?? [0, 0];
  }
  if (!nb) {
    return na;
  }
  const dot = na[0] * nb[0] + na[1] * nb[1];
  if (dot < -0.999) {
    return nb;
  }
  let v: Point = [(na[0] + nb[0]) / (1 + dot), (na[1] + nb[1]) / (1 + dot)];
  const l = len(v);
  if (l > miterCap) {
    v = [(v[0] / l) * miterCap, (v[1] / l) * miterCap];
  }
  return v;
}

const LOCKED_KEYS = ['end', 'c1', 'c2'] as const;

// Per-vertex and per-handle coefficients. Every moved number is
// base + delta x coefficient, so apply() is one multiply-add each.
function plan(prepared: Prepared): void {
  const P = prepared.params;
  prepared.paths.forEach(p => {
    p.contours.forEach(c => {
      const segs = c.segs;
      const n = segs.length;
      // Drawable segments. The move carries the start point.
      const draw: number[] = [];
      for (let i = 1; i < n; i++) {
        if (segs[i].kind !== 'Z' || !same(segs[i].p0, segs[i].end)) {
          draw.push(i);
        }
      }
      const closed =
        segs[n - 1].kind === 'Z' || same(segs[n - 1].end, segs[0].end);
      const tin = (k: number): Point | null => {
        let j = k - 1;
        if (j < 0) {
          if (!closed || !draw.length) {
            return null;
          }
          j = draw.length - 1;
        }
        return endTangent(segs[draw[j]]);
      };
      const tout = (k: number): Point | null =>
        k < draw.length ? startTangent(segs[draw[k]]) : null;
      const vertexMove = (a: Point | null, b: Point | null): Point =>
        miterMove(
          a ? normal(a, c.sgn) : null,
          b ? normal(b, c.sgn) : null,
          P.miterCap,
        );
      // Vertex k is the start of drawable k; vertex draw.length is the end of the last.
      const moves: Point[] = [];
      for (let k = 0; k <= draw.length; k++) {
        if (k === draw.length) {
          moves.push(
            closed && moves.length ? moves[0] : vertexMove(tin(k), null),
          );
        } else {
          moves.push(vertexMove(tin(k), tout(k)));
        }
      }
      c.startMove = moves[0];
      segs[0].mv = {end: scale(moves[0], c.factor)};
      draw.forEach((si, k) => {
        const s = segs[si];
        const m0 = scale(moves[k], c.factor);
        const m1 = scale(moves[k + 1], c.factor);
        const mv: SegmentMove = {end: m1};
        s.mv = mv;
        if (s.kind === 'C') {
          const t0 = startTangent(s);
          const t3 = endTangent(s);
          const turn =
            t0 && t3
              ? Math.atan2(
                  t0[0] * t3[1] - t0[1] * t3[0],
                  t0[0] * t3[0] + t0[1] * t3[1],
                )
              : 0;
          const rate = (4 / 3) * Math.tan(Math.abs(turn) / 4);
          // The curve's centre is on the turning side: a move toward it shrinks the radius.
          const dr = -c.factor * (turn === 0 ? 0 : (turn > 0 ? 1 : -1) * c.sgn);
          const u1 = unit(sub(s.c1, s.p0));
          const u2 = unit(sub(s.c2, s.end));
          mv.c1 = u1
            ? [m0[0] + u1[0] * dr * rate, m0[1] + u1[1] * dr * rate]
            : m0;
          mv.c2 = u2
            ? [m1[0] + u2[0] * dr * rate, m1[1] + u2[1] * dr * rate]
            : m1;
        } else if (s.kind === 'Q') {
          mv.c1 = scale(vertexMove(startTangent(s), endTangent(s)), c.factor);
        } else if (s.kind === 'A') {
          const ctr = arcCenter(s.p0, s);
          const t = startTangent(s);
          let out = 0;
          if (ctr && t) {
            const nrm = normal(t, c.sgn);
            const r = sub(s.p0, ctr);
            out = nrm[0] * r[0] + nrm[1] * r[1] > 0 ? 1 : -1;
          }
          mv.r = out * c.factor;
        }
      });
      segs.forEach(s => {
        if (s.kind === 'Z') {
          s.mv = {end: c.startMove ? scale(c.startMove, c.factor) : [0, 0]};
        }
      });
      if (P.frameLock) {
        segs.forEach(s => {
          const mv = s.mv;
          if (!mv) {
            return;
          }
          s.mvFree = {end: mv.end, c1: mv.c1, c2: mv.c2, r: mv.r};
          LOCKED_KEYS.forEach(k => {
            const pt = s[k];
            const m = mv[k];
            if (m && pt) {
              mv[k] = lockToFrame(pt, m, P);
            }
          });
        });
      }
    });
  });
}

// Slivers: tiny loops that return to their start point. A move along their
// own normals opens them into spikes. A sliver moves rigidly with the point
// it hangs on; the neighbouring segments move as if the sliver were absent.
const SLIVER_EPS = 0.01;

function runPoints(segs: Segment[]): Point[] {
  const pts: Point[] = [segs[0].p0];
  segs.forEach(s => {
    const n = s.kind === 'L' || s.kind === 'Z' ? 1 : 12;
    for (let i = 1; i <= n; i++) {
      pts.push(pointAt(s, i / n));
    }
  });
  return pts;
}

function extentOf(pts: Point[]): number {
  const xs = pts.map(q => q[0]);
  const ys = pts.map(q => q[1]);
  return Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
}

function near(a: Point, b: Point): boolean {
  return (
    Math.abs(a[0] - b[0]) <= SLIVER_EPS && Math.abs(a[1] - b[1]) <= SLIVER_EPS
  );
}

function lockIf(P: ModulateParams, pt: Point | undefined, v: Point): Point {
  return P.frameLock && pt ? lockToFrame(pt, v, P) : v;
}

function rigidMove(s: Segment, m: Point, P: ModulateParams): void {
  const mv: SegmentMove = {end: lockIf(P, s.end, m), r: 0};
  if (s.c1) {
    mv.c1 = lockIf(P, s.c1, m);
  }
  if (s.c2) {
    mv.c2 = lockIf(P, s.c2, m);
  }
  s.mv = mv;
  s.mvFree = {end: m, c1: s.c1 ? m : undefined, c2: s.c2 ? m : undefined, r: 0};
  s.sliver = true;
}

/**
 * Moves the vertex between sPrev (its end) and sNext (its start) by m.
 * The handles next to the vertex keep their own offset.
 */
function moveVertex(
  sPrev: Segment | undefined | null,
  sNext: Segment | undefined | null,
  m: Point,
  P: ModulateParams,
): void {
  (
    [
      ['mv', true],
      ['mvFree', false],
    ] as const
  ).forEach(([k, locked]) => {
    const prevMove = sPrev ? sPrev[k] : undefined;
    if (sPrev && prevMove) {
      const old = prevMove.end;
      if (prevMove.c2 && old) {
        prevMove.c2 = [
          prevMove.c2[0] - old[0] + m[0],
          prevMove.c2[1] - old[1] + m[1],
        ];
      }
      prevMove.end = locked ? lockIf(P, sPrev.end, m) : m;
    }
    const nextMove = sNext ? sNext[k] : undefined;
    if (sNext && nextMove && nextMove.c1 && prevMove) {
      const o = sNext.m0 ?? m;
      nextMove.c1 = [
        nextMove.c1[0] - o[0] + m[0],
        nextMove.c1[1] - o[1] + m[1],
      ];
    }
  });
}

function markSlivers(prepared: Prepared): void {
  const P = prepared.params;
  const contours: Contour[] = [];
  prepared.paths.forEach(p => {
    p.contours.forEach(c => {
      contours.push(c);
    });
  });
  const tiny = (segs: Segment[]): boolean => {
    const pts = runPoints(segs);
    return (
      extentOf(pts) <= P.sliverMaxExtent &&
      Math.abs(polyArea(pts)) <= P.sliverMaxArea
    );
  };
  contours.forEach(c => {
    const segs = c.segs;
    const n = segs.length;
    const drawn = segs.filter(
      s => s.kind !== 'M' && !(s.kind === 'Z' && same(s.p0, s.end)),
    ).length;
    for (let i = 1; i < n; i++) {
      for (let j = i; j < n && j < i + 6; j++) {
        if (segs[j].kind === 'Z' || segs[j].kind === 'M') {
          break;
        }
        const run = segs.slice(i, j + 1);
        if (extentOf(runPoints(run)) > P.sliverMaxExtent) {
          break;
        }
        if (
          run.length >= drawn - 1 ||
          !near(segs[j].end, segs[i].p0) ||
          !tiny(run)
        ) {
          continue;
        }
        // The vertex as if the run were absent: the incoming tangent of the
        // segment before and the outgoing tangent of the segment after.
        const before: Segment | undefined = segs[i - 1];
        const after: Segment | undefined = segs[j + 1];
        const a = before && before.kind !== 'M' ? endTangent(before) : null;
        const b = after && after.kind !== 'Z' ? startTangent(after) : null;
        const m = scale(
          miterMove(
            a ? normal(a, c.sgn) : null,
            b ? normal(b, c.sgn) : null,
            P.miterCap,
          ),
          c.factor,
        );
        if (after) {
          after.m0 = (segs[j].mvFree ?? segs[j].mv)?.end;
        }
        moveVertex(before, after, m, P);
        if (after) {
          delete after.m0;
        }
        if (i === 1) {
          // The run starts the contour: the closing segment ends on the same vertex.
          c.startMove = m;
          let last: Segment | null = null;
          for (let q = n - 1; q > j; q--) {
            if (segs[q].kind !== 'Z') {
              last = segs[q];
              break;
            }
          }
          if (last && near(last.end, segs[i].p0)) {
            moveVertex(last, null, m, P);
          }
          segs.forEach(z => {
            if (z.kind === 'Z') {
              z.mv = {end: m};
              z.mvFree = {end: m};
            }
          });
        }
        run.forEach(s => {
          rigidMove(s, m, P);
        });
        i = j;
        break;
      }
    }
  });
  // A whole contour that is a sliver hangs on the nearest vertex of another contour, or stays.
  contours.forEach(c => {
    if (c.segs.length < 2 || !tiny(c.segs.slice(1))) {
      return;
    }
    const at = c.segs[0].end;
    let m: Point = [0, 0];
    contours.forEach(o => {
      if (o === c) {
        return;
      }
      o.segs.forEach(s => {
        const mv = s.mvFree ?? s.mv;
        if (!s.sliver && s.mv && mv && near(s.end, at)) {
          m = mv.end;
        }
      });
    });
    c.segs.forEach(s => {
      rigidMove(s, m, P);
    });
    c.startMove = m;
  });
}

// A point on the frame keeps its outward coordinate for a heavier weight.
// The move vector is per unit delta, so the outward component is dropped
// only on the side that grows out.
const FRAME_EPS = 1e-3;

function lockToFrame(pt: Point, mv: Point, P: ModulateParams): Point {
  const out: Point = [mv[0], mv[1]];
  for (let a = 0; a < 2; a++) {
    if (Math.abs(pt[a] - P.frameMin) < FRAME_EPS && out[a] < 0) {
      out[a] = 0;
    }
    if (Math.abs(pt[a] - P.frameMax) < FRAME_EPS && out[a] > 0) {
      out[a] = 0;
    }
  }
  return out;
}

/**
 * Whether a straight side cuts so far inside the circle through its ends that
 * the contour is not round. The ends alone do not show it: the corners of a
 * rectangle are all equally far from its centre.
 */
function hasFlatSide(
  segs: Segment[],
  radiusAt: (pt: Point) => number,
  maxDip: number,
): boolean {
  const isFlat = (a: Point, b: Point): boolean => {
    const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return (radiusAt(a) + radiusAt(b)) / 2 - radiusAt(middle) > maxDip;
  };
  return (
    isFlat(segs[segs.length - 1].end, segs[0].end) ||
    segs.some(s => (s.kind === 'L' || s.kind === 'Z') && isFlat(s.p0, s.end))
  );
}

// Round parts: centre and radius of each round contour, and the contours
// inside it, which move with it.
function findRoundParts(prepared: Prepared): void {
  const tol = prepared.params.roundTolerance;
  const all: Contour[] = [];
  prepared.paths.forEach(p => {
    p.contours.forEach(c => {
      all.push(c);
    });
  });
  all.forEach(c => {
    const pts = flattenContour(c.segs);
    if (pts.length < 8) {
      return;
    }
    const xs = pts.map(q => q[0]);
    const ys = pts.map(q => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const radiusAt = (q: Point): number => Math.hypot(q[0] - cx, q[1] - cy);
    const r = pts.reduce((sum, q) => sum + radiusAt(q), 0) / pts.length;
    if (
      r < 0.5 ||
      pts.some(q => Math.abs(radiusAt(q) - r) > tol * r) ||
      hasFlatSide(c.segs, radiusAt, tol * r)
    ) {
      return;
    }
    // Does it grow (its points move away from the centre) for a heavier weight?
    const s0 = c.segs[0];
    const m0 = s0.mv?.end;
    const grow = m0
      ? (s0.end[0] - cx) * m0[0] + (s0.end[1] - cy) * m0[1] > 0
        ? 1
        : -1
      : 0;
    c.round = {
      cx,
      cy,
      r,
      rate: grow * Math.hypot(m0 ? m0[0] : 0, m0 ? m0[1] : 0),
      members: [],
    };
  });
  all.forEach(c => {
    const round = c.round;
    if (!round) {
      return;
    }
    round.members = all.filter(o => {
      if (o === c || (o.round && o.round.r >= round.r)) {
        return false;
      }
      return flattenContour(o.segs).every(
        q => Math.hypot(q[0] - round.cx, q[1] - round.cy) < round.r,
      );
    });
  });
  // A contour inside several round parts follows the largest one.
  all.forEach(c => {
    if (
      c.round &&
      !all.some(o => o !== c && o.round && o.round.members.indexOf(c) >= 0)
    ) {
      c.round.leader = true;
      c.round.members.forEach(o => {
        o.follows = c;
      });
    }
  });
}

/** The shift that keeps a round part (radius r + rate x delta) inside the frame. */
function roundShift(
  R: RoundPart,
  delta: number,
  lo: number,
  hi: number,
): Point {
  const r = R.r + R.rate * delta;
  const out: Point = [0, 0];
  [R.cx, R.cy].forEach((ctr, a) => {
    const over = Math.max(0, ctr + r - hi);
    const under = Math.max(0, lo - (ctr - r));
    if (over && !under) {
      out[a] = -over;
    } else if (under && !over) {
      out[a] = under;
    }
  });
  return out;
}

/** How far two lengths of a small arc may differ for a corner between tangent sides, SVG units. */
const TANGENT_EPS = 0.02;
/** The widest turn of a small arc, in radians. A wider one is a line end. */
const MAX_CORNER_TURN = (170 * Math.PI) / 180;

/** An arc with this radius is a straight line at icon size. */
const STRAIGHT_RADIUS = 1000;

/** The indices of the segments that draw something. */
function drawnIndices(segs: Segment[]): number[] {
  return segs.flatMap((s, i) =>
    i === 0 || (s.kind === 'Z' && same(s.p0, s.end)) ? [] : [i],
  );
}

/** The moves, per unit delta, of a corner whose arc is smaller than the offset. */
function smallCornerMoves(
  before: Segment,
  arc: ArcSegment,
  after: Segment,
  c: Contour,
  delta: number,
  miterCap: number,
): {start: Point; end: Point; r: number} | null {
  const offset = Math.abs(c.factor * delta);
  const r = arc.arc.rx;
  const isSmall = (s: Segment): boolean =>
    s.kind === 'A' && Math.min(s.arc.rx, s.arc.ry) < offset;
  const a = endTangent(before);
  const b = startTangent(after);
  if (
    r !== arc.arc.ry ||
    !isSmall(arc) ||
    isSmall(before) ||
    isSmall(after) ||
    before.sliver ||
    after.sliver ||
    !a ||
    !b
  ) {
    return null;
  }
  const sin = a[0] * b[1] - a[1] * b[0];
  const turn = Math.atan2(sin, a[0] * b[0] + a[1] * b[1]);
  if (
    Math.abs(sin) < 1e-3 ||
    Math.abs(turn) > MAX_CORNER_TURN ||
    turn > 0 !== arc.arc.sweep > 0
  ) {
    return null;
  }
  // The sides, extended, meet `toTip` past the start of the arc.
  const chord = sub(arc.end, arc.p0);
  const toTip = (chord[0] * b[1] - chord[1] * b[0]) / sin;
  const fromTip = (a[0] * chord[1] - a[1] * chord[0]) / sin;
  const tan = Math.tan(Math.abs(turn) / 2);
  if (
    Math.abs(toTip - r * tan) > TANGENT_EPS ||
    Math.abs(fromTip - r * tan) > TANGENT_EPS
  ) {
    return null;
  }
  // The new radius and the miter cap reach the plain offset where the radius
  // equals it, so a corner that gets sharp does not jump there.
  const share = r / offset;
  const grows = (arc.mv?.r ?? 0) * delta > 0;
  const radius = grows ? 2 * r : 0;
  const na = normal(a, c.sgn);
  const nb = normal(b, c.sgn);
  const full = miterMove(na, nb, Infinity);
  const capped = miterMove(na, nb, miterCap);
  const tip = ([0, 1] as const).map(
    i => (capped[i] + (full[i] - capped[i]) * share) * c.factor,
  );
  const along = (d: Point, k: number): Point => [
    tip[0] + (d[0] * k) / delta,
    tip[1] + (d[1] * k) / delta,
  ];
  return {
    start: along(a, toTip - radius * tan),
    end: along(b, radius * tan - fromTip),
    r: (radius - r) / delta,
  };
}

/**
 * The segments of a contour with the moves for one delta. The offset of an arc
 * is an arc only while its radius is larger than the offset. A smaller one
 * would fold over, so it becomes the sharp corner of its two sides.
 */
function segmentsFor(c: Contour, delta: number, P: ModulateParams): Segment[] {
  if (!delta || c.smallestArc >= Math.abs(c.factor * delta)) {
    return c.segs;
  }
  const draw = drawnIndices(c.segs);
  const n = draw.length;
  const last = c.segs[draw[n - 1]];
  if (n < 3 || !same(last.end, c.segs[0].end)) {
    return c.segs;
  }
  const segs = c.segs.map((s): Segment => ({
    ...s,
    mv: s.mv && {...s.mv},
    mvFree: s.mvFree && {...s.mvFree},
  }));
  const moveStart = (k: number, m: Point): void => {
    const before = segs[draw[(k + n - 1) % n]];
    const after = segs[draw[k % n]];
    (['mv', 'mvFree'] as const).forEach(key => {
      const from = before[key];
      const to = after[key];
      if (!from || !to) {
        return;
      }
      const old = (before.mvFree ?? from).end;
      const shift = (h: Point): Point => [
        h[0] - old[0] + m[0],
        h[1] - old[1] + m[1],
      ];
      if (before.kind === 'C' && from.c2) {
        from.c2 = shift(from.c2);
      }
      if (after.kind === 'C' && to.c1) {
        to.c1 = shift(to.c1);
      }
      from.end = key === 'mv' ? lockIf(P, before.end, m) : m;
      const first = segs[0][key];
      if (k % n === 0 && first) {
        first.end = from.end;
      }
    });
  };
  draw.forEach((index, k) => {
    const s = c.segs[index];
    if (s.kind !== 'A') {
      return;
    }
    const moves = smallCornerMoves(
      c.segs[draw[(k + n - 1) % n]],
      s,
      c.segs[draw[(k + 1) % n]],
      c,
      delta,
      P.miterCap,
    );
    if (moves) {
      moveStart(k, moves.start);
      moveStart(k + 1, moves.end);
      [segs[index].mv, segs[index].mvFree].forEach(mv => {
        if (mv) {
          mv.r = moves.r;
        }
      });
    }
  });
  return segs;
}

// ------------------------------------------------------------------ apply
function fmt(x: number, dec: number): string {
  let s = x.toFixed(dec);
  if (s.indexOf('.') >= 0) {
    s = s.replace(/0+$/, '').replace(/\.$/, '');
  }
  if (s === '-0') {
    s = '0';
  }
  return s;
}

type MoveFn = (pt: Point, m: Point | undefined, strict?: boolean) => Point;

/** Applies a prepared modulation at a delta per side (SVG units; + heavier). */
export function apply(prepared: Prepared, delta: number): ExactPath[] {
  const P = prepared.params;
  const dec = P.precision;
  const lo = P.frameMin + P.frameInset;
  const hi = P.frameMax - P.frameInset;
  // A moved point stays inside [lo, hi], or where it was if the drawing is
  // outside. Lines and Bezier curves lie inside the hull of their points, so
  // the ink stays inside the frame. A control point of a segment whose ends
  // are inside is held inside strictly: a drawn control point may sit just
  // outside while its curve stays inside, and a move of the ends would push
  // that curve out.
  const inside = (q: Point): boolean =>
    q[0] >= lo && q[0] <= hi && q[1] >= lo && q[1] <= hi;
  const mvFramed: MoveFn = (pt, m, strict) => {
    if (!m) {
      return pt;
    }
    let x = pt[0] + m[0] * delta;
    let y = pt[1] + m[1] * delta;
    if (P.frameLock) {
      const a = strict ? lo : Math.min(pt[0], lo);
      const b = strict ? hi : Math.max(pt[0], hi);
      const c = strict ? lo : Math.min(pt[1], lo);
      const d = strict ? hi : Math.max(pt[1], hi);
      x = Math.min(Math.max(x, a), b);
      y = Math.min(Math.max(y, c), d);
    }
    return [x, y];
  };
  return prepared.paths.map(p => {
    const out: string[] = [];
    let cx = 0;
    let cy = 0;
    let sx = 0;
    let sy = 0;
    const put = (letter: string, nums: number[]): void => {
      out.push(letter + nums.map(v => fmt(v, dec)).join(' '));
    };
    // The next segment's implied control point is the reflection of this
    // one's last control point about the shared end: keep it inside too.
    const reflectInside = (
      c2: Point,
      e: Point,
      next: Segment | null | undefined,
    ): Point => {
      if (
        !P.frameLock ||
        !next ||
        (next.letter.toUpperCase() !== 'S' &&
          next.letter.toUpperCase() !== 'T') ||
        !inside(e)
      ) {
        return c2;
      }
      return [
        Math.min(Math.max(c2[0], 2 * e[0] - hi), 2 * e[0] - lo),
        Math.min(Math.max(c2[1], 2 * e[1] - hi), 2 * e[1] - lo),
      ];
    };
    p.contours.forEach(c => {
      // A round part, and what sits inside it, moves inward as a whole.
      const lead = c.round && c.round.leader ? c : c.follows;
      let shift =
        P.frameLock && lead && lead.round && delta > 0
          ? roundShift(lead.round, delta, lo, hi)
          : null;
      if (shift && !shift[0] && !shift[1]) {
        shift = null;
      }
      const sh = shift;
      const mv: MoveFn = sh
        ? (pt, m) =>
            m
              ? [pt[0] + m[0] * delta + sh[0], pt[1] + m[1] * delta + sh[1]]
              : [pt[0] + sh[0], pt[1] + sh[1]]
        : mvFramed;
      const segs = segmentsFor(c, delta, P);
      segs.forEach((s0, si) => {
        // The frame lock holds frame points for heavier weights only: lighter drawings pull away from the frame.
        const s: Segment =
          (sh || delta < 0) && s0.mvFree ? {...s0, mv: s0.mvFree} : s0;
        const next = sh ? null : segs[si + 1];
        const frameLockHere = P.frameLock && !sh;
        const U = s.letter.toUpperCase();
        const rel = s.letter !== U;
        const ox = rel ? cx : 0;
        const oy = rel ? cy : 0;
        let e = mv(s.end, s.mv?.end);
        if (U === 'Z') {
          out.push(s.letter);
          cx = sx;
          cy = sy;
          return;
        }
        if (U === 'M') {
          put(s.letter, [e[0] - ox, e[1] - oy]);
          sx = e[0];
          sy = e[1];
        } else if (U === 'L') {
          put(s.letter, [e[0] - ox, e[1] - oy]);
        } else if (U === 'H') {
          put(s.letter, [e[0] - ox]);
          e = [e[0], cy];
        } else if (U === 'V') {
          put(s.letter, [e[1] - oy]);
          e = [cx, e[1]];
        } else if (U === 'C' && s.kind === 'C') {
          const ends = inside(s.p0) && inside(s.end);
          const c1 = mv(s.c1, s.mv?.c1, ends);
          const c2 = reflectInside(mv(s.c2, s.mv?.c2, ends), e, next);
          put(s.letter, [
            c1[0] - ox,
            c1[1] - oy,
            c2[0] - ox,
            c2[1] - oy,
            e[0] - ox,
            e[1] - oy,
          ]);
        } else if (U === 'S' && s.kind === 'C') {
          const d2 = reflectInside(
            mv(s.c2, s.mv?.c2, inside(s.p0) && inside(s.end)),
            e,
            next,
          );
          put(s.letter, [d2[0] - ox, d2[1] - oy, e[0] - ox, e[1] - oy]);
        } else if (U === 'Q' && s.kind === 'Q') {
          const q = reflectInside(
            mv(s.c1, s.mv?.c1, inside(s.p0) && inside(s.end)),
            e,
            next,
          );
          put(s.letter, [q[0] - ox, q[1] - oy, e[0] - ox, e[1] - oy]);
        } else if (U === 'T') {
          put(s.letter, [e[0] - ox, e[1] - oy]);
        } else if (U === 'A' && s.kind === 'A') {
          let dr = (s.mv?.r ?? 0) * delta;
          const start: Point = [cx, cy];
          // An arc can bulge past its endpoints: halve the radius change until it stays inside.
          for (
            let k = 0;
            frameLockHere &&
            dr > 0 &&
            k < 8 &&
            !arcInside(start, s.arc, dr, e, lo, hi);
            k++
          ) {
            dr /= 2;
          }
          if (frameLockHere && !arcInside(start, s.arc, dr, e, lo, hi)) {
            // Still out with the drawn radius: flatten the arc (a larger radius bulges less).
            dr = 0;
            for (
              let j = 1;
              !s.arc.large && j <= 6 && !arcInside(start, s.arc, dr, e, lo, hi);
              j++
            ) {
              dr = Math.max(s.arc.rx, s.arc.ry) * (Math.pow(2, j) - 1);
            }
            // A large arc whose ends moved apart grows with its chord: move its end back toward the drawing.
            const e0 = e;
            for (
              let t = 0.5;
              !arcInside(start, s.arc, dr, e, lo, hi) && t >= 0;
              t -= 0.125
            ) {
              dr = 0;
              e = [
                s.end[0] + (e0[0] - s.end[0]) * t,
                s.end[1] + (e0[1] - s.end[1]) * t,
              ];
            }
            // With both ends on one frame edge, only a straight line stays inside.
            if (!s.arc.large && !arcInside(start, s.arc, dr, e, lo, hi)) {
              dr = STRAIGHT_RADIUS;
              e = e0;
            }
          }
          put(s.letter, [
            Math.max(0.01, s.arc.rx + dr),
            Math.max(0.01, s.arc.ry + dr),
            s.arc.rot,
            s.arc.large,
            s.arc.sweep,
            e[0] - ox,
            e[1] - oy,
          ]);
        }
        cx = e[0];
        cy = e[1];
      });
    });
    const r: ExactPath = {rule: p.rule, d: out.join('')};
    if (p.role) {
      r.role = p.role;
    }
    return r;
  });
}

function arcInside(
  p0: Point,
  arc: ArcParams,
  dr: number,
  end: Point,
  lo: number,
  hi: number,
): boolean {
  const seg: ArcSegment = {
    letter: 'A',
    kind: 'A',
    p0,
    end,
    arc: {
      rx: Math.max(0.01, arc.rx + dr),
      ry: Math.max(0.01, arc.ry + dr),
      rot: arc.rot,
      large: arc.large,
      sweep: arc.sweep,
    },
  };
  for (let i = 0; i <= 16; i++) {
    const q = pointAt(seg, i / 16);
    if (
      (q[0] < lo && q[0] < Math.min(p0[0], end[0])) ||
      (q[0] > hi && q[0] > Math.max(p0[0], end[0])) ||
      (q[1] < lo && q[1] < Math.min(p0[1], end[1])) ||
      (q[1] > hi && q[1] > Math.max(p0[1], end[1]))
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Moves every boundary point of the anchor paths by `delta` per side
 * (SVG units; + heavier, - lighter). Same as `apply(prepare(paths, params), delta)`.
 */
export function weight(
  paths: readonly ExactPath[],
  delta: number,
  params?: ModulateParams,
): ExactPath[] {
  return apply(prepare(paths, params), delta);
}

/**
 * Scales path data by k and keeps every command letter and number in place.
 * Arc rotation and flags do not scale.
 */
export function scalePaths(
  paths: readonly ExactPath[],
  k: number,
  dec?: number,
): ExactPath[] {
  const digits = dec === undefined ? 3 : dec;
  return paths.map(p => {
    let out = '';
    tokenize(p.d).forEach(([cmd, nums]) => {
      out +=
        cmd +
        nums
          .map((v, j) => {
            const arc =
              (cmd === 'A' || cmd === 'a') &&
              (j % 7 === 2 || j % 7 === 3 || j % 7 === 4);
            return arc ? String(v) : fmt(v * k, digits);
          })
          .join(' ');
    });
    const r: ExactPath = {rule: p.rule, d: out};
    if (p.role) {
      r.role = p.role;
    }
    return r;
  });
}

/** The small-size boost: extra weight per side, in px at the target size. */
export function sizeBoost(px: number, params?: ModulateParams): number {
  const p = params ?? resolveParams();
  return ((24 - px) / 8) * p.sizeBoostPer8px;
}
