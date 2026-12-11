// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file masterLint.ts
 * @input The paths of a filled master, or the centrelines of a stroked one
 * @output Exports `lintFilled`, `lintStroked`, `detectGrid`, `offGrid`,
 *   `onCurvePoints`, `elementsOf`, the lint parameters and clean-up notes
 * @position Internal to Lab; a build-time report on source masters
 *
 * Finds drawing defects in source masters. The lint only reports: it
 * changes no master, and a person decides the clean-up. Each finding has
 * a size (how big the defect is) and an impact (how much it can show).
 */

import {
  endTangent,
  parse,
  pointAt,
  startTangent,
  type ParamSpec,
  type Segment,
} from './modulate';
import type {ExactPath, Point} from '../format/types';

export const PARAMS = {
  coincidentEps: {
    type: 'number',
    default: 0.01,
    min: 0,
    max: 0.2,
    doc: 'Two points closer than this (SVG units) are the same point.',
  },
  minSegmentLength: {
    type: 'number',
    default: 0.01,
    min: 0,
    max: 0.5,
    doc: 'A drawn segment shorter than this (chord and handles) is a near-zero-length segment.',
  },
  sliverMaxArea: {
    type: 'number',
    default: 0.1,
    min: 0,
    max: 2,
    doc: 'A loop back to its start point enclosing at most this area (square units) is a sliver.',
  },
  sliverMaxExtent: {
    type: 'number',
    default: 1.5,
    min: 0,
    max: 6,
    doc: 'Largest width or height of a sliver, SVG units.',
  },
  spikeTurnDeg: {
    type: 'number',
    default: 170,
    min: 90,
    max: 180,
    doc: 'A corner that turns back by more than this many degrees is an out-and-back spike...',
  },
  spikeMaxLength: {
    type: 'number',
    default: 1,
    min: 0,
    max: 6,
    doc: '...when the shorter of its two segments is at most this long (SVG units).',
  },
  minContourArea: {
    type: 'number',
    default: 0.25,
    min: 0,
    max: 4,
    doc: 'A hole or island (whole contour) smaller than this area (square units) is too small to see at 24 px.',
  },
  minGap: {
    type: 'number',
    default: 0.1,
    min: 0,
    max: 2,
    doc: 'Filled masters: two separate contours closer than this (SVG units) nearly touch.',
  },
  minStrokeGap: {
    type: 'number',
    default: 0.5,
    min: 0,
    max: 4,
    doc: 'Stroked masters: white space narrower than this (SVG units) between two separate strokes.',
  },
  arcRadiusSlack: {
    type: 'number',
    default: 0.01,
    min: 0,
    max: 0.5,
    doc: 'An arc whose radius is below half its chord by more than this share relies on the renderer scaling it up.',
  },
  gridShare: {
    type: 'number',
    default: 0.8,
    min: 0.5,
    max: 1,
    doc: 'A set uses a grid step when at least this share of its on-curve coordinates sit on it.',
  },
  gridEps: {
    type: 'number',
    default: 0.005,
    min: 0,
    max: 0.1,
    doc: 'A coordinate within this distance of the grid is on it.',
  },
  dotMaxExtent: {
    type: 'number',
    default: 0.1,
    min: 0,
    max: 1,
    doc: 'Stroked masters: a stroke shorter than this is a dot drawn by its round cap, not a zero-length defect.',
  },
  flattenSteps: {
    type: 'number',
    default: 16,
    min: 4,
    max: 64,
    doc: 'Points per curve when testing intersections and gaps.',
  },
} as const satisfies Record<string, ParamSpec>;

export type LintParamName = keyof typeof PARAMS;
export type LintParams = Record<LintParamName, number>;

const GRID_STEPS = [1, 0.5, 0.25];

/** Visual weight per rule: how much the defect can show at 24 px. Impact = weight x size. */
const WEIGHT = {
  selfIntersection: 4,
  wrongWinding: 4,
  spike: 3,
  sliver: 3,
  nearTouch: 2,
  strokeGap: 2,
  tinyContour: 2,
  openPath: 1.5,
  arcRadius: 1,
  coincident: 1,
  zeroLength: 0.5,
  offGrid: 0.5,
  duplicate: 1,
} as const;

export type LintRule = keyof typeof WEIGHT;

export const CLEANUP: Readonly<Record<LintRule, string>> = {
  sliver:
    'Delete the loop: join the segment before it straight to the segment after it.',
  spike:
    'Remove the out-and-back point (or merge the two segments) so the edge does not double back.',
  zeroLength: 'Delete the zero-length segment (or merge its two end points).',
  coincident:
    'The outline passes through the same point twice: split the contour there or move one point apart.',
  selfIntersection:
    'The contour crosses itself: redraw the crossing so the outline does not cross.',
  tinyContour:
    'Remove the tiny hole or island, or enlarge it to a visible size.',
  nearTouch:
    'Open the gap to at least the minimum, or join the two parts on purpose.',
  openPath:
    'Close the contour with Z (fills close it implicitly, strokes do not).',
  wrongWinding:
    "Reverse the hole's direction: with the nonzero rule a hole wound like its outer edge is filled in.",
  arcRadius:
    'Set the arc radius to at least half its chord (renderers scale it up silently).',
  offGrid: "Snap the point to the set's grid.",
  strokeGap:
    'Widen the white space between the two strokes, or let them meet on purpose.',
  duplicate: 'Delete the duplicated element.',
};

/** One drawing defect. */
export interface Finding {
  rule: LintRule;
  at: Point;
  /** How big the defect is, in SVG units. */
  size: number;
  impact: number;
  note: string;
  cleanup: string;
}

/** A stroked master's centreline. */
export interface StrokeElement {
  d: string;
  closed?: boolean;
}

const PARAM_NAMES = Object.keys(PARAMS) as LintParamName[];

function isParamName(k: string): k is LintParamName {
  return Object.prototype.hasOwnProperty.call(PARAMS, k);
}

/** Merges overrides over the declared defaults. Unknown names throw; values are clamped. */
export function resolveParams(
  over?: Readonly<Record<string, unknown>> | null,
): LintParams {
  const out = Object.fromEntries(
    PARAM_NAMES.map(k => [k, PARAMS[k].default]),
  ) as LintParams;
  Object.keys(over ?? {}).forEach(k => {
    if (!isParamName(k)) {
      throw new Error('unknown lint parameter: ' + k);
    }
    const v = over ? over[k] : undefined;
    if (typeof v !== 'number' || !isFinite(v)) {
      throw new TypeError(k + ' must be a finite number');
    }
    out[k] = Math.min(PARAMS[k].max, Math.max(PARAMS[k].min, v));
  });
  return out;
}

// ------------------------------------------------------------ geometry

interface LintContour {
  segs: Segment[];
}

function sub(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1]];
}
function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function contours(d: string): LintContour[] {
  const out: LintContour[] = [];
  let cur: LintContour | null = null;
  parse(d).forEach(s => {
    if (s.kind === 'M') {
      cur = {segs: [s]};
      out.push(cur);
      return;
    }
    if (!cur) {
      cur = {segs: [{letter: 'M', kind: 'M', p0: [0, 0], end: s.p0}]};
      out.push(cur);
    }
    cur.segs.push(s);
  });
  return out;
}

function drawn(c: LintContour): Segment[] {
  return c.segs.filter(s => s.kind !== 'M');
}

function flatten(segs: Segment[], n: number): {pts: Point[]; owner: number[]} {
  const pts: Point[] = [];
  const owner: number[] = [];
  segs.forEach((s, i) => {
    if (s.kind === 'M') {
      pts.push(s.end);
      owner.push(i);
      return;
    }
    const k = s.kind === 'L' || s.kind === 'Z' ? 1 : n;
    for (let j = 1; j <= k; j++) {
      pts.push(pointAt(s, j / k));
      owner.push(i);
    }
  });
  return {pts, owner};
}

function area(pts: Point[]): number {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function extent(pts: Point[]): number {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  pts.forEach(p => {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  });
  return Math.max(x1 - x0, y1 - y0);
}

function segLength(s: Segment): number {
  let l = dist(s.p0, s.end);
  if (s.c1) {
    l = Math.max(l, dist(s.p0, s.c1));
  }
  if (s.c2) {
    l = Math.max(l, dist(s.c2, s.end));
  }
  return l;
}

function inside(pt: Point, poly: Point[]): boolean {
  let w = false;
  for (let i = 0, n = poly.length, j = n - 1; i < n; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      w = !w;
    }
  }
  return w;
}

function cross(o: Point, a: Point, b: Point): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function properCross(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  const e = 1e-9;
  if (
    ((d1 > e && d2 < -e) || (d1 < -e && d2 > e)) &&
    ((d3 > e && d4 < -e) || (d3 < -e && d4 > e))
  ) {
    const t = d1 / (d1 - d2);
    return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  }
  return null;
}

function pointSegDist(p: Point, a: Point, b: Point): number {
  const ab = sub(b, a);
  const l2 = ab[0] * ab[0] + ab[1] * ab[1];
  const t = l2
    ? Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2),
      )
    : 0;
  return dist(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]);
}

/** The smallest distance between two polylines, and where. A crossing is distance 0. */
function polyGap(
  A: Point[],
  B: Point[],
  closedA: boolean,
  closedB: boolean,
): {d: number; at: Point | null} {
  let best: {d: number; at: Point | null} = {d: Infinity, at: null};
  const edges = (P: Point[], closed: boolean): Array<[Point, Point]> => {
    const e: Array<[Point, Point]> = [];
    for (let i = 0; i + 1 < P.length; i++) {
      e.push([P[i], P[i + 1]]);
    }
    if (closed && P.length > 2) {
      e.push([P[P.length - 1], P[0]]);
    }
    return e;
  };
  const eA = edges(A, closedA);
  const eB = edges(B, closedB);
  for (const ea of eA) {
    for (const eb of eB) {
      if (properCross(ea[0], ea[1], eb[0], eb[1])) {
        return {d: 0, at: ea[0]};
      }
    }
  }
  A.forEach(p => {
    eB.forEach(e => {
      const d = pointSegDist(p, e[0], e[1]);
      if (d < best.d) {
        best = {d, at: p};
      }
    });
  });
  B.forEach(p => {
    eA.forEach(e => {
      const d = pointSegDist(p, e[0], e[1]);
      if (d < best.d) {
        best = {d, at: p};
      }
    });
  });
  return best;
}

function finding(
  rule: LintRule,
  at: Point,
  size: number,
  note: string,
): Finding {
  return {
    rule,
    at: [Math.round(at[0] * 1000) / 1000, Math.round(at[1] * 1000) / 1000],
    size: Math.round(size * 1000) / 1000,
    impact: Math.round(WEIGHT[rule] * Math.max(size, 0.01) * 1000) / 1000,
    note,
    cleanup: CLEANUP[rule],
  };
}

function turnDeg(a: Segment, b: Segment): number {
  const ta = endTangent(a);
  const tb = startTangent(b);
  if (!ta || !tb) {
    return 0;
  }
  return (
    (Math.abs(
      Math.atan2(ta[0] * tb[1] - ta[1] * tb[0], ta[0] * tb[0] + ta[1] * tb[1]),
    ) *
      180) /
    Math.PI
  );
}

/** Rules shared by filled contours and stroke centrelines. */
function lintRun(
  c: LintContour,
  P: LintParams,
  closed: boolean,
  out: Finding[],
): void {
  const segs = c.segs;
  const D = drawn(c);
  const n = segs.length;
  // Near-zero-length segments. A closing Z on its start point is not one.
  D.forEach(s => {
    if (s.kind === 'Z') {
      return;
    }
    const l = segLength(s);
    if (l < P.minSegmentLength) {
      out.push(
        finding(
          'zeroLength',
          s.p0,
          P.minSegmentLength - l,
          'segment ' + l.toFixed(4) + 'u long',
        ),
      );
    }
  });
  // Out-and-back spikes.
  for (let i = 1; i < n; i++) {
    const a = segs[i];
    let b: Segment | undefined = segs[i + 1];
    if (!b && closed) {
      b = segs[1];
    }
    if (!b || a.kind === 'M' || b.kind === 'M') {
      continue;
    }
    if (
      segLength(a) < P.minSegmentLength ||
      segLength(b) < P.minSegmentLength
    ) {
      continue;
    }
    const t = turnDeg(a, b);
    const short = Math.min(dist(a.p0, a.end), dist(b.p0, b.end));
    if (t > P.spikeTurnDeg && short <= P.spikeMaxLength) {
      out.push(
        finding(
          'spike',
          a.end,
          short,
          'turns back ' + t.toFixed(0) + '° over ' + short.toFixed(2) + 'u',
        ),
      );
    }
  }
  // The same point twice (not neighbours, not the closing point).
  const V = D.filter(s => s.kind !== 'Z').map(s => s.end);
  V.unshift(segs[0].end);
  for (let p = 0; p < V.length; p++) {
    for (let q = p + 2; q < V.length; q++) {
      if (p === 0 && q === V.length - 1) {
        continue;
      }
      if (dist(V[p], V[q]) < P.coincidentEps) {
        out.push(
          finding(
            'coincident',
            V[p],
            P.coincidentEps,
            'points ' + p + ' and ' + q + ' coincide',
          ),
        );
      }
    }
  }
}

function slivers(c: LintContour, P: LintParams, out: Finding[]): void {
  const segs = c.segs;
  const n = segs.length;
  const D = drawn(c);
  for (let i = 1; i < n; i++) {
    for (let j = i; j < n && j < i + 6; j++) {
      if (segs[j].kind === 'Z') {
        break;
      }
      const run = segs.slice(i, j + 1);
      const f = flatten(run, P.flattenSteps);
      const pts = [run[0].p0].concat(f.pts);
      if (extent(pts) > P.sliverMaxExtent) {
        break;
      }
      if (
        run.length >= D.length - 1 ||
        dist(segs[j].end, segs[i].p0) > P.coincidentEps
      ) {
        continue;
      }
      if (Math.abs(area(pts)) > P.sliverMaxArea) {
        continue;
      }
      if (segLength(run[0]) < P.minSegmentLength && run.length === 1) {
        // A zero-length segment: reported as such.
        continue;
      }
      out.push(
        finding(
          'sliver',
          segs[i].p0,
          extent(pts),
          'loop of ' +
            run.length +
            ' segment(s), ' +
            extent(pts).toFixed(2) +
            'u, area ' +
            Math.abs(area(pts)).toFixed(3),
        ),
      );
      i = j;
      break;
    }
  }
}

/** Lints a filled master (paths in paint order). */
export function lintFilled(
  paths: readonly ExactPath[],
  params?: Readonly<Record<string, unknown>> | null,
): Finding[] {
  const P = resolveParams(params);
  const out: Finding[] = [];
  const all: Array<{
    path: number;
    rule: ExactPath['rule'];
    pts: Point[];
    area: number;
    c: LintContour;
  }> = [];
  paths.forEach((path, pi) => {
    contours(path.d).forEach(c => {
      const segs = c.segs;
      const last = segs[segs.length - 1];
      const closed =
        last.kind === 'Z' || dist(last.end, segs[0].end) < P.coincidentEps;
      const f = flatten(segs, P.flattenSteps);
      const a = area(f.pts);
      const ex = extent(f.pts);
      all.push({path: pi, rule: path.rule, pts: f.pts, area: a, c});
      if (!closed && drawn(c).length) {
        out.push(
          finding(
            'openPath',
            last.end,
            dist(last.end, segs[0].end),
            'contour ends ' +
              dist(last.end, segs[0].end).toFixed(2) +
              'u from its start',
          ),
        );
      }
      if (
        drawn(c).length &&
        Math.abs(a) <= P.sliverMaxArea &&
        ex <= P.sliverMaxExtent
      ) {
        out.push(
          finding(
            'sliver',
            segs[0].end,
            ex,
            'whole contour: ' +
              ex.toFixed(2) +
              'u, area ' +
              Math.abs(a).toFixed(3),
          ),
        );
      } else if (drawn(c).length && Math.abs(a) < P.minContourArea) {
        out.push(
          finding(
            'tinyContour',
            segs[0].end,
            P.minContourArea - Math.abs(a),
            'area ' + Math.abs(a).toFixed(3) + ' square units',
          ),
        );
      }
      lintRun(c, P, closed, out);
      slivers(c, P, out);
      // Self-intersection of the flattened contour (non-adjacent edges). The
      // size is the extent of the smaller loop the crossing cuts off.
      const E = f.pts;
      const m = E.length;
      let hit: Point | null = null;
      let loop = 0;
      for (let i = 0; i < m && !hit; i++) {
        for (let j = i + 2; j < m && !hit; j++) {
          if (i === 0 && j === m - 1) {
            continue;
          }
          const x = properCross(E[i], E[(i + 1) % m], E[j], E[(j + 1) % m]);
          if (x) {
            hit = x;
            const inner = [x].concat(E.slice(i + 1, j + 1));
            const outer = [x].concat(E.slice(j + 1), E.slice(0, i + 1));
            loop = Math.min(extent(inner), extent(outer));
          }
        }
      }
      if (hit) {
        const fi = finding(
          'selfIntersection',
          hit,
          loop,
          'the outline crosses itself; the twisted loop is ' +
            loop.toFixed(3) +
            'u',
        );
        // Under nonzero a crossing fills the same either way, so it shows less (it still trips path tools).
        if (path.rule !== 'evenodd') {
          fi.impact = Math.round((fi.impact / 4) * 1000) / 1000;
          fi.note += ' (nonzero: renders filled, so it shows little)';
        }
        out.push(fi);
      }
      segs.forEach(s => {
        if (s.kind !== 'A') {
          return;
        }
        const half = dist(s.p0, s.end) / 2;
        const r = Math.max(s.arc.rx, s.arc.ry);
        if (r > 0 && r < half * (1 - P.arcRadiusSlack)) {
          out.push(
            finding(
              'arcRadius',
              s.end,
              half - r,
              'radius ' + r.toFixed(3) + ' < half chord ' + half.toFixed(3),
            ),
          );
        }
      });
    });
  });
  // Nesting: wrong winding under nonzero, and gaps between separate contours.
  all.forEach((c, i) => {
    const probe = c.pts[0];
    const parents = all.filter(
      (o, j) =>
        j !== i &&
        o.path === c.path &&
        Math.abs(o.area) > Math.abs(c.area) &&
        inside(probe, o.pts),
    );
    if (c.rule !== 'evenodd' && parents.length) {
      const parent = parents.reduce((a, b) =>
        Math.abs(a.area) < Math.abs(b.area) ? a : b,
      );
      const depthParent = all.filter(
        o =>
          o !== parent &&
          o.path === c.path &&
          Math.abs(o.area) > Math.abs(parent.area) &&
          inside(parent.pts[0], o.pts),
      ).length;
      // A hole (odd depth) must wind against its parent to stay open under nonzero.
      if (
        depthParent % 2 === 0 &&
        Math.sign(c.area) === Math.sign(parent.area) &&
        Math.abs(c.area) > P.sliverMaxArea
      ) {
        out.push(
          finding(
            'wrongWinding',
            probe,
            Math.sqrt(Math.abs(c.area)),
            'hole wound like its outer edge',
          ),
        );
      }
    }
  });
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const g = polyGap(all[i].pts, all[j].pts, true, true);
      if (g.at && g.d > 0 && g.d < P.minGap) {
        out.push(
          finding(
            'nearTouch',
            g.at,
            P.minGap - g.d,
            'contours ' + g.d.toFixed(3) + 'u apart',
          ),
        );
      }
    }
  }
  return out;
}

/** Lints the centrelines of a stroked master drawn with the given stroke width (default 2). */
export function lintStroked(
  elements: readonly StrokeElement[],
  params?: Readonly<Record<string, unknown>> | null,
  strokeWidth?: number,
): Finding[] {
  const P = resolveParams(params);
  const out: Finding[] = [];
  const lines: Array<{el: StrokeElement; pts: Point[]; closed: boolean}> = [];
  const seen = new Set<string>();
  elements.forEach(el => {
    if (seen.has(el.d)) {
      out.push(
        finding(
          'duplicate',
          contours(el.d)[0].segs[0].end,
          1,
          'the same element twice',
        ),
      );
    }
    seen.add(el.d);
    contours(el.d).forEach(c => {
      const last = c.segs[c.segs.length - 1];
      const closed = last.kind === 'Z' || !!el.closed;
      const f = flatten(c.segs, P.flattenSteps);
      // A stroke this short is a dot drawn by the round cap, not a defect.
      if (extent(f.pts) < P.dotMaxExtent) {
        lines.push({el, pts: f.pts, closed});
        return;
      }
      lintRun(c, P, closed, out);
      lines.push({el, pts: f.pts, closed});
    });
  });
  // White space between separate strokes: the centreline distance less one stroke width.
  const w = strokeWidth || 2;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[i].el === lines[j].el) {
        continue;
      }
      const g = polyGap(
        lines[i].pts,
        lines[j].pts,
        lines[i].closed,
        lines[j].closed,
      );
      const gap = g.d - w;
      if (g.at && g.d > 0 && gap > 0 && gap < P.minStrokeGap) {
        out.push(
          finding(
            'strokeGap',
            g.at,
            P.minStrokeGap - gap,
            'white space ' + gap.toFixed(2) + 'u between strokes',
          ),
        );
      }
    }
  }
  return out;
}

/** The on-curve points of path data strings. */
export function onCurvePoints(ds: readonly string[]): Point[] {
  const pts: Point[] = [];
  ds.forEach(d => {
    parse(d).forEach(s => {
      if (s.kind !== 'Z') {
        pts.push(s.end);
      }
    });
  });
  return pts;
}

function onGrid(v: number, g: number, eps: number): boolean {
  const r = v / g - Math.round(v / g);
  return Math.abs(r * g) <= eps;
}

/** The grid step a set uses (1, 0.5 or 0.25), or null when no step holds enough points. */
export function detectGrid(
  points: readonly Point[],
  params?: Readonly<Record<string, unknown>> | null,
): number | null {
  const P = resolveParams(params);
  for (const g of GRID_STEPS) {
    let on = 0;
    points.forEach(p => {
      if (onGrid(p[0], g, P.gridEps) && onGrid(p[1], g, P.gridEps)) {
        on++;
      }
    });
    if (points.length && on / points.length >= P.gridShare) {
      return g;
    }
  }
  return null;
}

/** Points off the grid. Nothing when there is no grid. */
export function offGrid(
  points: readonly Point[],
  grid: number | null,
  params?: Readonly<Record<string, unknown>> | null,
): Finding[] {
  const P = resolveParams(params);
  const out: Finding[] = [];
  if (!grid) {
    return out;
  }
  points.forEach(p => {
    const dx = Math.abs(p[0] - Math.round(p[0] / grid) * grid);
    const dy = Math.abs(p[1] - Math.round(p[1] / grid) * grid);
    const d = Math.max(dx, dy);
    if (d > P.gridEps) {
      out.push(
        finding('offGrid', p, d, d.toFixed(3) + 'u off the ' + grid + 'u grid'),
      );
    }
  });
  return out;
}

// ------------------------------------------------------------ SVG input

function attr(tag: string, name: string): string | null {
  const m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag);
  return m ? m[1] : null;
}

function num(tag: string, name: string): number {
  const v = attr(tag, name);
  return v === null ? 0 : parseFloat(v);
}

export type MasterElements =
  | {kind: 'stroked'; elements: StrokeElement[]; strokeWidth: number}
  | {kind: 'filled'; paths: ExactPath[]};

/** Reads an SVG master: stroked centrelines (fill none, a stroke) or filled paths. */
export function elementsOf(svg: string): MasterElements {
  const rootMatch = /<svg\b[^>]*>/.exec(svg);
  if (!rootMatch) {
    throw new Error('no <svg> element');
  }
  const root = rootMatch[0];
  const stroked =
    /stroke="(?!none)[^"]+"/.test(root) && /fill="none"/.test(root);
  const sw = parseFloat(attr(root, 'stroke-width') || '1');
  const els: StrokeElement[] = [];
  const paths: ExactPath[] = [];
  const re = /<(path|circle|ellipse|line|polyline|polygon|rect)\b[^>]*?\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    const tag = m[0];
    const kind = m[1];
    let d: string | null = null;
    let closed = false;
    if (kind === 'path') {
      d = attr(tag, 'd');
    } else if (kind === 'circle' || kind === 'ellipse') {
      const cx = num(tag, 'cx');
      const cy = num(tag, 'cy');
      const rx = kind === 'circle' ? num(tag, 'r') : num(tag, 'rx');
      const ry = kind === 'circle' ? rx : num(tag, 'ry');
      d =
        'M' +
        (cx - rx) +
        ' ' +
        cy +
        'A' +
        rx +
        ' ' +
        ry +
        ' 0 1 0 ' +
        (cx + rx) +
        ' ' +
        cy +
        'A' +
        rx +
        ' ' +
        ry +
        ' 0 1 0 ' +
        (cx - rx) +
        ' ' +
        cy +
        'Z';
      closed = true;
    } else if (kind === 'line') {
      d =
        'M' +
        num(tag, 'x1') +
        ' ' +
        num(tag, 'y1') +
        'L' +
        num(tag, 'x2') +
        ' ' +
        num(tag, 'y2');
    } else if (kind === 'polyline' || kind === 'polygon') {
      const p = (attr(tag, 'points') || '')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      d =
        'M' +
        p[0] +
        ' ' +
        p[1] +
        p.slice(2).reduce((s, v, i) => s + (i % 2 ? ' ' : 'L') + v, '') +
        (kind === 'polygon' ? 'Z' : '');
      closed = kind === 'polygon';
    } else if (kind === 'rect') {
      const x = num(tag, 'x');
      const y = num(tag, 'y');
      const w = num(tag, 'width');
      const h = num(tag, 'height');
      const r = num(tag, 'rx') || num(tag, 'ry');
      d = r
        ? 'M' +
          (x + r) +
          ' ' +
          y +
          'H' +
          (x + w - r) +
          'A' +
          r +
          ' ' +
          r +
          ' 0 0 1 ' +
          (x + w) +
          ' ' +
          (y + r) +
          'V' +
          (y + h - r) +
          'A' +
          r +
          ' ' +
          r +
          ' 0 0 1 ' +
          (x + w - r) +
          ' ' +
          (y + h) +
          'H' +
          (x + r) +
          'A' +
          r +
          ' ' +
          r +
          ' 0 0 1 ' +
          x +
          ' ' +
          (y + h - r) +
          'V' +
          (y + r) +
          'A' +
          r +
          ' ' +
          r +
          ' 0 0 1 ' +
          (x + r) +
          ' ' +
          y +
          'Z'
        : 'M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z';
      closed = true;
    }
    if (!d) {
      continue;
    }
    if (stroked) {
      els.push({d, closed});
    } else {
      paths.push({rule: /evenodd/.test(tag) ? 'evenodd' : 'nonzero', d});
    }
  }
  return stroked
    ? {kind: 'stroked', elements: els, strokeWidth: sw}
    : {kind: 'filled', paths};
}
