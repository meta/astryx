// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file strokeGraph.ts
 * @input Exact SVG paths of a stroke drawing stored as outlines
 * @output Exports `outlineLoops`, `strokeGraph`, `strokeDataOf`,
 *   `eulerHolds`, the graph's parameters and the vector helpers of the
 *   roundness modules
 * @position Internal to Lab, build time only; read by cornerFeatures.ts
 *
 * An outline of a stroke drawing is a planar map. Each contour is a face.
 * Two contour runs one stroke width apart are the two sides of one edge.
 * A walk that goes along a side, then to the partner of the next side, turns
 * around one vertex. The number of sides it meets is the vertex's degree.
 */

import {
  arcCenter,
  pointAt,
  prepare,
  resolveTable,
  type ArcSegment,
  type ParamLevel,
  type ParamSpec,
  type Segment,
} from './modulate';
import type {ExactPath, Point} from '../format/types';

/** Every tuning number of the graph. Lengths are SVG units. */
export const GRAPH_PARAMS = {
  strokeWidth: {
    type: 'number',
    default: 0,
    min: 0,
    max: 12,
    doc: 'Stroke width of the drawing. 0 = measure it: the most common distance across the ink.',
  },
  maxStrokeWidth: {
    type: 'number',
    default: 2.6,
    min: 0.2,
    max: 12,
    doc: 'Widest ink that the measurement reads as a stroke. Give strokeWidth for a bolder drawing.',
  },
  solidStrokeWidth: {
    type: 'number',
    default: 0,
    min: 0,
    max: 12,
    doc: 'Stroke width to use when the measurement finds none, as in a drawing of solids. 0 = no stroke.',
  },
  minStrokeShare: {
    type: 'number',
    default: 0.12,
    min: 0,
    max: 1,
    doc: 'Smallest share of the outline that must have the measured width. Below it the drawing has no stroke.',
  },
  widthTolerance: {
    type: 'number',
    default: 0.45,
    min: 0.01,
    max: 2,
    doc: 'Largest difference between the ink width at a point and the stroke width.',
  },
  parallelCos: {
    type: 'number',
    default: 0.86,
    min: 0,
    max: 1,
    doc: 'Smallest cosine between the directions of the two sides of an edge.',
  },
  sampleStep: {
    type: 'number',
    default: 0.1,
    min: 0.02,
    max: 0.5,
    doc: 'Distance between the outline samples.',
  },
  minSide: {
    type: 'number',
    default: 0.25,
    min: 0,
    max: 2,
    doc: 'A shorter run of paired samples is not a side.',
  },
  maxSampleGap: {
    type: 'number',
    default: 0.45,
    min: 0.1,
    max: 2,
    doc: 'A longer stretch without a partner ends a side.',
  },
  maxPartnerJump: {
    type: 'number',
    default: 0.7,
    min: 0.1,
    max: 4,
    doc: 'A larger jump along the partner contour ends a side. Three times the step along this contour adds to it.',
  },
  breakMatch: {
    type: 'number',
    default: 1.6,
    min: 0.1,
    max: 4,
    doc: 'Two breaks on opposite sides of a stroke are the same break within this distance.',
  },
  joinedBreak: {
    type: 'number',
    default: 2.5,
    min: 0,
    max: 8,
    doc: 'A side whose partner jumps less than this gives its partner one break at the middle of the jump, else one at each end.',
  },
  dotSize: {
    type: 'number',
    default: 1.3,
    min: 1,
    max: 3,
    doc: 'Largest width of a dot, as a multiple of the stroke width.',
  },
} as const satisfies Record<string, ParamSpec>;

export type GraphParamName = keyof typeof GRAPH_PARAMS;

/** Resolved graph parameters. */
export type GraphParams = Record<GraphParamName, number>;

export function resolveGraphParams(
  ...levels: Array<ParamLevel | null | undefined>
): GraphParams {
  return resolveTable(GRAPH_PARAMS, 'stroke-graph', levels);
}

// --------------------------------------------------------------- vectors

export function sub(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1]];
}
/** `p` moved by `k` times `d`. */
export function along(p: Point, d: Point, k: number): Point {
  return [p[0] + d[0] * k, p[1] + d[1] * k];
}
export function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1];
}
export function cross(a: Point, b: Point): number {
  return a[0] * b[1] - a[1] * b[0];
}
export function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
/** The unit vector of `v`, or `[0, 0]`. */
export function unit(v: Point): Point {
  const l = Math.hypot(v[0], v[1]);
  return l > 1e-9 ? [v[0] / l, v[1] / l] : [0, 0];
}
/** The signed turn from direction `a` to direction `b`; positive is clockwise on screen. */
export function turnBetween(a: Point, b: Point): number {
  return Math.atan2(cross(a, b), dot(a, b));
}

// ---------------------------------------------------------- outline loops

/**
 * One closed contour in a single form: the ink is on the right of the
 * direction of travel, so a positive turn is a convex corner of the ink.
 */
export interface OutlineLoop {
  /** The index of the exact path that holds the contour. */
  path: number;
  hole: boolean;
  /** Drawn segments without moves; an arc turns at most a quarter circle. */
  segs: Segment[];
  /** Arc length at the start of each segment. */
  starts: number[];
  length: number;
}

const EPS = 1e-6;
const CURVE_STEPS = 10;

/** The points of a segment after its start. */
export function flattenSegment(s: Segment): Point[] {
  if (s.kind === 'L') {
    return [s.end];
  }
  return Array.from({length: CURVE_STEPS}, (_, i) =>
    pointAt(s, (i + 1) / CURVE_STEPS),
  );
}

export function lineSegment(p0: Point, end: Point): Segment {
  return {letter: 'L', kind: 'L', p0, end};
}

function reversed(s: Segment): Segment {
  const ends = {letter: s.kind, p0: s.end, end: s.p0};
  if (s.kind === 'C') {
    return {...ends, kind: 'C', c1: s.c2, c2: s.c1};
  }
  if (s.kind === 'Q') {
    return {...ends, kind: 'Q', c1: s.c1};
  }
  if (s.kind === 'A') {
    return {
      ...ends,
      kind: 'A',
      arc: {...s.arc, rot: s.arc.rot, sweep: s.arc.sweep ? 0 : 1},
    };
  }
  return lineSegment(s.end, s.p0);
}

/** Cuts an arc into parts of at most a quarter circle; an elliptic arc becomes cubic curves. */
function arcParts(s: ArcSegment): Segment[] {
  const {rx, ry, rot, sweep} = s.arc;
  if (rx < EPS || ry < EPS) {
    return [lineSegment(s.p0, s.end)];
  }
  // In the space where the ellipse is a unit circle, every arc is circular.
  const phi = (rot * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const toUnit = (p: Point): Point => [
    (cos * p[0] + sin * p[1]) / rx,
    (-sin * p[0] + cos * p[1]) / ry,
  ];
  const fromUnit = (p: Point): Point => [
    cos * p[0] * rx - sin * p[1] * ry,
    sin * p[0] * rx + cos * p[1] * ry,
  ];
  const u0 = toUnit(s.p0);
  const u1 = toUnit(s.end);
  const c = arcCenter(u0, {
    ...s,
    p0: u0,
    end: u1,
    arc: {...s.arc, rx: 1, ry: 1, rot: 0},
  });
  if (!c) {
    return [lineSegment(s.p0, s.end)];
  }
  const r = distance(u0, c);
  const a0 = Math.atan2(u0[1] - c[1], u0[0] - c[0]);
  let da = Math.atan2(u1[1] - c[1], u1[0] - c[0]) - a0;
  if (sweep && da < 0) {
    da += 2 * Math.PI;
  } else if (!sweep && da > 0) {
    da -= 2 * Math.PI;
  }
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - EPS));
  const onUnit = (a: number, k = 0): Point => [
    c[0] + r * (Math.cos(a) - k * Math.sin(a)),
    c[1] + r * (Math.sin(a) + k * Math.cos(a)),
  ];
  const step = da / n;
  const handle = (4 / 3) * Math.tan(step / 4);
  const out: Segment[] = [];
  let p0 = s.p0;
  for (let i = 1; i <= n; i++) {
    const from = a0 + step * (i - 1);
    const to = a0 + step * i;
    const end = i === n ? s.end : fromUnit(onUnit(to));
    out.push(
      Math.abs(rx - ry) < EPS
        ? {
            letter: 'A',
            kind: 'A',
            p0,
            end,
            arc: {rx: rx * r, ry: ry * r, rot: 0, large: 0, sweep},
          }
        : {
            letter: 'C',
            kind: 'C',
            p0,
            c1: fromUnit(onUnit(from, handle)),
            c2: fromUnit(onUnit(to, -handle)),
            end,
          },
    );
    p0 = end;
  }
  return out;
}

/** The contours of exact paths, each with its ink on the right. Contours without ink are left out. */
export function outlineLoops(paths: readonly ExactPath[]): OutlineLoop[] {
  const out: OutlineLoop[] = [];
  prepare(paths).paths.forEach((p, path) => {
    p.contours.forEach(c => {
      let segs = c.segs.flatMap((s): Segment[] =>
        s.kind === 'M' || distance(s.p0, s.end) < EPS
          ? []
          : s.kind === 'A'
            ? arcParts(s)
            : s.kind === 'Z'
              ? [lineSegment(s.p0, s.end)]
              : [s],
      );
      if (!segs.length) {
        return;
      }
      const first = segs[0].p0;
      const last = segs[segs.length - 1].end;
      if (distance(first, last) > EPS) {
        segs.push(lineSegment(last, first));
      }
      if (segs.length < 2) {
        return;
      }
      if (c.sgn > 0) {
        segs = segs.map(reversed).reverse();
      }
      let length = 0;
      const starts = segs.map(s => {
        const at = length;
        let from = s.p0;
        flattenSegment(s).forEach(q => {
          length += distance(from, q);
          from = q;
        });
        return at;
      });
      out.push({path, hole: c.hole, segs, starts, length});
    });
  });
  return out;
}

// ------------------------------------------------------------------ graph

/** The outline across the ink from a sample. */
interface Partner {
  loop: number;
  /** Arc length on the partner loop. */
  at: number;
  width: number;
}

interface Sample {
  at: number;
  partner: Partner | null;
}

type PairedSample = Sample & {partner: Partner};

/** One side of an edge: a run of a contour with a partner run across the ink. */
export interface EdgeSide {
  loop: number;
  /** Arc length where the side starts and ends. */
  from: number;
  to: number;
  /** A closed contour that is a side as a whole, such as a circle. */
  ring: boolean;
  mate: EdgeSide | null;
  /** Share of the contour's samples that the side holds. */
  share: number;
  samples: PairedSample[];
}

/** The gap in the outline between two sides that follow each other. */
export interface Sector {
  from: EdgeSide;
  to: EdgeSide;
}

/** Degree 1 is a line end, 2 a bend, 3 or more a junction. */
export interface StrokeNode {
  degree: number;
  sectors: Sector[];
}

export interface StrokeGraph {
  /** The given or measured stroke width, or null when the drawing has no stroke. */
  width: number | null;
  nodes: StrokeNode[];
  sides: EdgeSide[];
  /** Loops that are a dot or a solid without strokes. Each counts as one vertex. */
  solids: number[];
  /** Closed strokes without a vertex. */
  rings: number;
  /** Number of edges between nodes. */
  edges: number;
  /** Nodes plus solids. */
  vertices: number;
  parts: number;
  holes: number;
  /** Sides without exactly one partner. 0 means that every stroke is known. */
  unpaired: number;
}

/** What the roundness morph reads of one contour. Lengths are SVG units along it. */
export interface ContourStrokes {
  /** Where each line end starts and stops, from the start of the contour. */
  ends: Array<[number, number]>;
  /** Share of the contour that is the side of a stroke. */
  strokeShare: number;
}

/**
 * The part of the stroke graph that a morph needs, as plain JSON data. The
 * graph is slow to compute, so store this next to the drawing.
 */
export interface StrokeData {
  /** The stroke width, or null when the drawing has no stroke. */
  width: number | null;
  /** One entry per contour, in the order of the drawing's path data. */
  contours: ContourStrokes[];
}

interface Edge {
  loop: number;
  a: Point;
  dir: Point;
  length: number;
  at: number;
}

function flatEdges(loops: readonly OutlineLoop[]): Edge[] {
  const out: Edge[] = [];
  loops.forEach((l, loop) => {
    let at = 0;
    l.segs.forEach(s => {
      let a = s.p0;
      flattenSegment(s).forEach(b => {
        const length = distance(a, b);
        if (length > EPS) {
          out.push({loop, a, dir: unit(sub(b, a)), length, at});
          at += length;
        }
        a = b;
      });
    });
  });
  return out;
}

/** The first outline across the ink within `reach`, when it runs the other way. */
function partnerOf(
  p: Point,
  own: Edge,
  edges: readonly Edge[],
  reach: number,
  parallelCos: number,
): Partner | null {
  const inward: Point = [-own.dir[1], own.dir[0]];
  let best: Edge | null = null;
  let width = reach;
  let at = 0;
  for (const g of edges) {
    if (g === own) {
      continue;
    }
    const z = cross(inward, g.dir);
    if (Math.abs(z) < 1e-9) {
      continue;
    }
    const w = sub(g.a, p);
    const k = cross(w, g.dir) / z;
    if (k <= 0.05 || k >= width) {
      continue;
    }
    const u = cross(w, inward) / z;
    if (u >= -EPS && u <= g.length + EPS) {
      width = k;
      best = g;
      at = g.at + u;
    }
  }
  return best && dot(best.dir, own.dir) < -parallelCos
    ? {loop: best.loop, at, width}
    : null;
}

/** The most common ink width, or null when too little of the outline has it. */
function commonWidth(widths: readonly number[], share: number): number | null {
  const WINDOW = 0.3;
  const v = [...widths].sort((a, b) => a - b);
  let count = 0;
  let start = 0;
  for (let i = 0, j = 0; i < v.length; i++) {
    while (j < v.length && v[j] <= v[i] + WINDOW) {
      j++;
    }
    if (j - i > count) {
      count = j - i;
      start = i;
    }
  }
  return count > 0 && count >= share ? v[start + (count >> 1)] : null;
}

/** The distance between two positions on a closed contour. */
function loopDistance(a: number, b: number, length: number): number {
  const d = Math.abs(a - b) % length;
  return Math.min(d, length - d);
}

function extent(l: OutlineLoop): number {
  const pts = l.segs.flatMap(flattenSegment);
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  return Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
}

function hasPartner(s: Sample): s is PairedSample {
  return s.partner !== null;
}

/** Indices in each loop's paired samples where a new side starts. */
function findBreaks(
  paired: ReadonlyArray<PairedSample[] | null>,
  lengths: readonly number[],
  P: GraphParams,
): number[][] {
  const before = (list: PairedSample[], i: number): PairedSample =>
    list[(i - 1 + list.length) % list.length];
  const breaks = paired.map((list, l) =>
    (list ?? []).flatMap((s, i) => {
      const p = before(list ?? [], i);
      const step = loopDistance(p.at, s.at, lengths[l]);
      const broken =
        p.partner.loop !== s.partner.loop ||
        step > P.maxSampleGap ||
        loopDistance(p.partner.at, s.partner.at, lengths[s.partner.loop]) >
          step * 3 + P.maxPartnerJump;
      return broken ? [i] : [];
    }),
  );

  // Both sides of a stroke split at the same place, so a break on one side
  // that its partner does not show is copied to the partner.
  const hasBreak = (l: number, at: number): boolean => {
    const list = paired[l];
    if (!list) {
      return true;
    }
    return breaks[l].some(i => {
      const u = before(list, i).at;
      const v = list[i].at;
      const du = loopDistance(u, at, lengths[l]);
      const dv = loopDistance(v, at, lengths[l]);
      return (
        du < P.breakMatch ||
        dv < P.breakMatch ||
        du + dv < loopDistance(u, v, lengths[l]) + 0.2
      );
    });
  };
  const addBreak = (l: number, at: number): void => {
    const list = paired[l] ?? [];
    let nearest = 0;
    list.forEach((s, i) => {
      if (
        loopDistance(s.at, at, lengths[l]) <
        loopDistance(list[nearest].at, at, lengths[l])
      ) {
        nearest = i;
      }
    });
    breaks[l].push(nearest);
  };
  breaks
    .map(b => [...b])
    .forEach((own, l) => {
      const list = paired[l] ?? [];
      own.forEach(i => {
        const a = before(list, i).partner;
        const b = list[i].partner;
        if (a.loop !== b.loop) {
          [a, b].forEach(h => {
            if (!hasBreak(h.loop, h.at)) {
              addBreak(h.loop, h.at);
            }
          });
          return;
        }
        const length = lengths[a.loop];
        const middle =
          Math.abs(a.at - b.at) <= length / 2
            ? (a.at + b.at) / 2
            : ((a.at + b.at + length) / 2) % length;
        if ([a.at, b.at, middle].some(at => hasBreak(a.loop, at))) {
          return;
        }
        if (loopDistance(a.at, b.at, length) < P.joinedBreak) {
          addBreak(a.loop, middle);
        } else {
          addBreak(a.loop, a.at);
          addBreak(a.loop, b.at);
        }
      });
    });
  return breaks.map(b => [...new Set(b)].sort((x, y) => x - y));
}

/** Gives each side the side that most of its samples face. */
function pairSides(
  sides: readonly EdgeSide[],
  lengths: readonly number[],
): void {
  const facing = (h: Partner): EdgeSide | undefined =>
    sides.find(
      o =>
        o.loop === h.loop &&
        o.samples.some(x => loopDistance(x.at, h.at, lengths[h.loop]) < 0.12),
    );
  sides.forEach(side => {
    const votes = new Map<EdgeSide, number>();
    side.samples.forEach(s => {
      const o = facing(s.partner);
      if (o) {
        votes.set(o, (votes.get(o) ?? 0) + 1);
      }
    });
    side.mate = null;
    let most = 0;
    votes.forEach((n, o) => {
      if (n > most) {
        most = n;
        side.mate = o;
      }
    });
  });
}

function isUnpaired(s: EdgeSide): boolean {
  return !s.mate || s.mate === s || s.mate.mate !== s;
}

/** Builds the stroke graph of an outline. Give the loops of one drawing. */
export function strokeGraph(
  loops: readonly OutlineLoop[],
  params?: GraphParams,
): StrokeGraph {
  const P = params ?? resolveGraphParams();
  const lengths = loops.map(l => l.length);
  const edges = flatEdges(loops);
  const reach =
    P.widthTolerance +
    Math.max(P.strokeWidth, P.maxStrokeWidth, P.solidStrokeWidth);
  const samples: Sample[][] = loops.map(() => []);
  edges.forEach(e => {
    const n = Math.max(1, Math.round(e.length / P.sampleStep));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * e.length) / n;
      samples[e.loop].push({
        at: e.at + u,
        partner: partnerOf(
          along(e.a, e.dir, u),
          e,
          edges,
          reach,
          P.parallelCos,
        ),
      });
    }
  });
  const all = samples.flat();
  // A dot has the same width in every direction, so it says nothing about strokes.
  const extents = loops.map(extent);
  const width =
    P.strokeWidth ||
    commonWidth(
      samples.flatMap((list, l) =>
        list
          .filter(hasPartner)
          .filter(
            s =>
              s.partner.width <= P.maxStrokeWidth &&
              (s.partner.loop !== l || s.partner.width < extents[l] * 0.9),
          )
          .map(s => s.partner.width),
      ),
      all.length * P.minStrokeShare,
    ) ||
    P.solidStrokeWidth ||
    null;
  const parts = loops.filter(l => !l.hole).length;
  const holes = loops.length - parts;
  all.forEach(s => {
    if (
      s.partner &&
      (width === null || Math.abs(s.partner.width - width) >= P.widthTolerance)
    ) {
      s.partner = null;
    }
  });

  const solids: number[] = [];
  const paired = loops.map((l, i): PairedSample[] | null => {
    const list = samples[i].filter(hasPartner);
    const isDot = width !== null && extents[i] < width * P.dotSize;
    if (!l.hole && (isDot || !list.length)) {
      solids.push(i);
      return null;
    }
    return list;
  });

  const faces: EdgeSide[][] = loops.map(() => []);
  const breaks = findBreaks(paired, lengths, P);
  paired.forEach((list, loop) => {
    if (!list || !list.length) {
      return;
    }
    const cuts = breaks[loop];
    if (!cuts.length) {
      faces[loop].push({
        loop,
        from: list[0].at,
        to: list[list.length - 1].at,
        ring: true,
        mate: null,
        share: list.length / samples[loop].length,
        samples: list,
      });
      return;
    }
    cuts.forEach((start, i) => {
      const next = cuts[(i + 1) % cuts.length];
      const count = (next - start + list.length) % list.length || list.length;
      if (count * P.sampleStep < P.minSide) {
        return;
      }
      const run = Array.from(
        {length: count},
        (_, k) => list[(start + k) % list.length],
      );
      faces[loop].push({
        loop,
        from: run[0].at,
        to: run[count - 1].at,
        ring: false,
        mate: null,
        share: count / samples[loop].length,
        samples: run,
      });
    });
  });

  // A short side without a partner belongs to a corner, not to a stroke.
  for (;;) {
    const sides = faces.flat();
    pairSides(sides, lengths);
    const loose = sides
      .filter(
        s =>
          !s.ring &&
          isUnpaired(s) &&
          s.samples.length * P.sampleStep < (width ?? 0),
      )
      .sort((a, b) => a.samples.length - b.samples.length)[0];
    if (!loose) {
      break;
    }
    const face = faces[loose.loop];
    face.splice(face.indexOf(loose), 1);
  }

  const sides = faces.flat();
  const next = new Map<EdgeSide, EdgeSide>();
  faces.forEach(face => {
    face.forEach((s, i) => next.set(s, face[(i + 1) % face.length]));
  });
  const nodes: StrokeNode[] = [];
  const seen = new Set<EdgeSide>();
  const open = sides.filter(s => !s.ring);
  open.forEach(start => {
    const sectors: Sector[] = [];
    let side: EdgeSide | null = start;
    while (side && !seen.has(side)) {
      seen.add(side);
      const to: EdgeSide = next.get(side) ?? side;
      sectors.push({from: side, to});
      side = to.mate;
    }
    if (sectors.length) {
      nodes.push({degree: sectors.length, sectors});
    }
  });
  return {
    width,
    nodes,
    sides,
    solids,
    rings: (sides.length - open.length) / 2,
    edges: open.length / 2,
    vertices: nodes.length + solids.length,
    parts,
    holes,
    unpaired: sides.filter(isUnpaired).length,
  };
}

/** The stored form of the graph of `loops`. */
export function strokeDataOf(
  loops: readonly OutlineLoop[],
  graph: StrokeGraph,
): StrokeData {
  const contours = loops.map((_, i): ContourStrokes => ({
    ends: [],
    strokeShare: graph.sides
      .filter(s => s.loop === i)
      .reduce((n, s) => n + s.share, 0),
  }));
  if (!graph.unpaired) {
    graph.nodes.forEach(({degree, sectors: [{from, to}]}) => {
      if (degree === 1 && from.loop === to.loop) {
        contours[from.loop].ends.push([from.to, to.from]);
      }
    });
  }
  return {width: graph.width, contours};
}

/** Euler's formula for a stroke drawing: vertices minus edges is parts minus holes. */
export function eulerHolds(g: StrokeGraph): boolean {
  return g.unpaired === 0 && g.vertices - g.edges === g.parts - g.holes;
}
