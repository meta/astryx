// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundness.ts
 * @input A decoded master, a roundness value in [0, 1] and the weight delta
 * @output Exports roundMaster, roundKeepFlags, sharpAnchorFor, sharpFeatures,
 *   cornerCurve, authoredRoundness and roundnessFromCSS
 * @position Internal to Lab; the roundness stage of renderer.ts
 *
 * Roundness is a theme axis from sharp (0) to round (1). The sharp side uses
 * authored anchor masters only. The round side fillets hard corners, and a
 * guard keeps each fillet inside the frame and clear of other loops.
 */

import {morphFrame, sameSignature} from './animator';
import {type RenderMaster, GRID, cleanLoop} from './geometry';
import {isDot} from './offset';
import type {Critical, Loop, Point, Surface} from './types';

const DEG = Math.PI / 180;
/** The roundness of a master with no `axes.roundness`: "as drawn". */
const DEFAULT_AUTHORED_ROUNDNESS = 0.5;
/** Fillet radius at full rounding. */
const ROUND_MAX_U = 1.6;
/** A vertex that turns more than this is a corner... */
const CORNER_MIN_TURN = 25 * DEG;
/** ...unless a near neighbour also turns more than this. */
const CORNER_NEIGHBOR_TURN = 8 * DEG;
/** Arc samples are closer than this. */
const ARC_MAX_STEP_U = 1;
/** Smaller turns are straight. */
const ARC_MIN_TURN = 1.5 * DEG;
/** Smaller total turns are not arcs. */
const ARC_MIN_TOTAL = 15 * DEG;
/** A straight run ends after this much turn. */
const RUN_MAX_TURN = 10 * DEG;
/** Sharper turns are needles, left by a miter offset. They have no corner to round. */
const NEEDLE_TURN = 170 * DEG;
/** The fillet cut-back is at most this share of the shorter straight run. */
const EDGE_SHARE = 0.45;
/** New points closer than this fold when path data rounds them to 0.01u. */
const MIN_STEP_U = 0.03;
/** Stroke of the 24u grid at weight 0. */
const BASE_STROKE_U = 2;

type VertexKind = 'corner' | 'arc' | null;

/** A segment as `[ax, ay, bx, by, minX, minY, maxX, maxY]`, or `[ax, ay, bx, by]`. */
type Segment = number[];

interface LoopSegments {
  /** Every loop as it entered the stage. */
  before: Segment[][];
  /** Every loop with the changes so far, so that two changes cannot add up. */
  now: Segment[][];
}

function vertexTurns(pts: Loop): number[] {
  const n = pts.length;
  const turns = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const p = pts[i];
    const b = pts[(i + 1) % n];
    const e1x = p[0] - a[0];
    const e1y = p[1] - a[1];
    const e2x = b[0] - p[0];
    const e2y = b[1] - p[1];
    turns[i] = Math.atan2(e1x * e2y - e1y * e2x, e1x * e2x + e1y * e2y);
  }
  return turns;
}

/** A sharp turn next to a same-direction turn less than ARC_MAX_STEP_U away is part of a tight arc. */
function classifyVertices(pts: Loop, turns: number[]): VertexKind[] {
  const n = turns.length;
  const near = (a: number, b: number) =>
    Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) < ARC_MAX_STEP_U;
  const kind = new Array<VertexKind>(n);
  for (let i = 0; i < n; i++) {
    const t = turns[i];
    const at = Math.abs(t);
    kind[i] = null;
    if (at < ARC_MIN_TURN) {
      continue;
    }
    if (at >= CORNER_MIN_TURN) {
      const tp = turns[(i - 1 + n) % n];
      const tn = turns[(i + 1) % n];
      const paired =
        (tp * t > 0 &&
          Math.abs(tp) >= CORNER_NEIGHBOR_TURN &&
          near(i, (i - 1 + n) % n)) ||
        (tn * t > 0 &&
          Math.abs(tn) >= CORNER_NEIGHBOR_TURN &&
          near(i, (i + 1) % n));
      if (!paired) {
        kind[i] = 'corner';
        continue;
      }
    }
    kind[i] = 'arc';
  }
  return kind;
}

interface ArcRun {
  start: number;
  count: number;
  total: number;
  closed: boolean;
}

/** Maximal cyclic runs of same-direction arc vertices. A loop that is all arc is one closed run. */
function arcRuns(turns: number[], kind: VertexKind[]): ArcRun[] {
  const n = turns.length;
  const runs: ArcRun[] = [];
  let begin = -1;
  for (let i = 0; i < n; i++) {
    if (kind[i] !== 'arc') {
      begin = i;
      break;
    }
  }
  if (begin < 0) {
    let sum = 0;
    let sameSign = true;
    for (let c = 0; c < n; c++) {
      sum += turns[c];
      if (turns[c] * turns[0] <= 0) {
        sameSign = false;
      }
    }
    if (sameSign) {
      runs.push({start: 0, count: n, total: sum, closed: true});
    }
    return runs;
  }
  let cur: ArcRun | null = null;
  for (let k = 1; k <= n; k++) {
    const v = (begin + k) % n;
    const isArc = kind[v] === 'arc' && k < n;
    if (isArc && cur && turns[v] * cur.total > 0) {
      cur.count++;
      cur.total += turns[v];
      continue;
    }
    if (cur && Math.abs(cur.total) >= ARC_MIN_TOTAL) {
      runs.push(cur);
    }
    cur = isArc ? {start: v, count: 1, total: turns[v], closed: false} : null;
  }
  return runs;
}

interface Run {
  len: number;
  count: number;
  end: number;
}

/** Walks a straight run from vertex i. It stops at the next feature or after RUN_MAX_TURN of turn. */
function walkRun(
  pts: Loop,
  turns: number[],
  kind: VertexKind[],
  i: number,
  dir: 1 | -1,
): Run {
  const n = pts.length;
  let len = 0;
  let acc = 0;
  let prev = i;
  for (let step = 1; step < n; step++) {
    const j = (((i + dir * step) % n) + n) % n;
    len += Math.hypot(pts[j][0] - pts[prev][0], pts[j][1] - pts[prev][1]);
    if (kind[j] !== null) {
      return {len, count: step, end: j};
    }
    acc += turns[j];
    if (Math.abs(acc) > RUN_MAX_TURN) {
      return {len, count: step, end: j};
    }
    prev = j;
  }
  return {len, count: n - 1, end: i};
}

/** The point at path distance d from vertex i, and the vertices closer than d (they are replaced). */
function pointAlong(
  pts: Loop,
  i: number,
  dir: 1 | -1,
  d: number,
): {pt: Point; passed: number[]} | null {
  const n = pts.length;
  const passed: number[] = [];
  let prev = pts[i];
  let left = d;
  for (let step = 1; step < n; step++) {
    const j = (((i + dir * step) % n) + n) % n;
    const q = pts[j];
    const len = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    if (len >= left) {
      const f = len > 0 ? left / len : 0;
      return {
        pt: [prev[0] + (q[0] - prev[0]) * f, prev[1] + (q[1] - prev[1]) * f],
        passed,
      };
    }
    left -= len;
    passed.push(j);
    prev = q;
  }
  return null;
}

/**
 * A superellipse quadrant from t0 to t1 inside the corner c, in the affine
 * frame of the corner's legs. Exponent 2 is an ellipse (a circle for a right
 * corner with equal legs). A larger exponent moves the curve toward the corner.
 */
export function cornerCurve(
  t0: Point,
  c: Point,
  t1: Point,
  exponent: number,
  steps: number,
): Loop {
  const out: Loop = [];
  const u0 = t0[0] - c[0];
  const u1 = t0[1] - c[1];
  const v0 = t1[0] - c[0];
  const v1 = t1[1] - c[1];
  for (let k = 0; k <= steps; k++) {
    const phi = ((k / steps) * Math.PI) / 2;
    const x = Math.pow(Math.max(0, Math.cos(phi)), 2 / exponent);
    const y = Math.pow(Math.max(0, Math.sin(phi)), 2 / exponent);
    out.push([
      c[0] + (1 - y) * u0 + (1 - x) * v0,
      c[1] + (1 - y) * u1 + (1 - x) * v1,
    ]);
  }
  return out;
}

function loopSegments(pts: Loop): Segment[] {
  const segs: Segment[] = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k];
    const b = pts[(k + 1) % pts.length];
    segs.push([
      a[0],
      a[1],
      b[0],
      b[1],
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
    ]);
  }
  return segs;
}

function pointSegDist(px: number, py: number, s: Segment): number {
  const dx = s[2] - s[0];
  const dy = s[3] - s[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - s[0]) * dx + (py - s[1]) * dy) / l2 : 0;
  if (t < 0) {
    t = 0;
  } else if (t > 1) {
    t = 1;
  }
  return Math.hypot(px - s[0] - t * dx, py - s[1] - t * dy);
}

/**
 * The smallest distance from an open polyline to each loop, capped at cap.
 * Same-loop segments in the cyclic window [skipFrom, skipFrom + skipCount)
 * are the feature's own neighbourhood and do not count.
 */
function clearance(
  points: Loop,
  segsByLoop: Segment[][],
  li: number,
  skipFrom: number,
  skipCount: number,
  cap: number,
): number[] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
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
  x0 -= cap;
  y0 -= cap;
  x1 += cap;
  y1 += cap;
  const own = loopSegments(points);
  own.pop();
  const result: number[] = [];
  for (let L = 0; L < segsByLoop.length; L++) {
    let best = cap;
    const segs = segsByLoop[L];
    const n = segs.length;
    for (let k = 0; k < n; k++) {
      const s = segs[k];
      if (s[6] < x0 || s[4] > x1 || s[7] < y0 || s[5] > y1) {
        continue;
      }
      if (L === li && (((k - skipFrom) % n) + n) % n < skipCount) {
        continue;
      }
      for (const q of points) {
        const d = pointSegDist(q[0], q[1], s);
        if (d < best) {
          best = d;
        }
      }
      // Both directions: a sharp vertex of the other loop can come close to
      // a new segment between two new points.
      for (const o of own) {
        const e = pointSegDist(s[0], s[1], o);
        if (e < best) {
          best = e;
        }
      }
    }
    result.push(best);
  }
  return result;
}

function insideFrame(points: Loop): boolean {
  for (const p of points) {
    if (p[0] < 0 || p[1] < 0 || p[0] > GRID || p[1] > GRID) {
      return false;
    }
  }
  return true;
}

function guardOk(
  oldPts: Loop,
  newPts: Loop,
  segs: LoopSegments,
  li: number,
  skipFrom: number,
  skipCount: number,
  stroke: number,
): boolean {
  if (!insideFrame(newPts) && insideFrame(oldPts)) {
    return false;
  }
  // Per loop, so a wide gap on one side cannot hide a narrowed gap on the other.
  const before = clearance(
    oldPts,
    segs.before,
    li,
    skipFrom,
    skipCount,
    stroke,
  );
  const after = clearance(newPts, segs.now, li, skipFrom, skipCount, stroke);
  for (let L = 0; L < after.length; L++) {
    if (after[L] < Math.min(before[L], stroke) - 1e-6) {
      return false;
    }
  }
  return true;
}

function orient6(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** Proper crossing only: a touch at an end point does not count. */
function strictCross(p: Point, q: Point, s: Segment): boolean {
  const o1 = orient6(p[0], p[1], q[0], q[1], s[0], s[1]);
  const o2 = orient6(p[0], p[1], q[0], q[1], s[2], s[3]);
  const o3 = orient6(s[0], s[1], s[2], s[3], p[0], p[1]);
  const o4 = orient6(s[0], s[1], s[2], s[3], q[0], q[1]);
  return o1 * o2 < -1e-12 && o3 * o4 < -1e-12;
}

function sharesVertex(s: Segment, p: Point, q: Point): boolean {
  return (
    (s[0] === p[0] && s[1] === p[1]) ||
    (s[2] === p[0] && s[3] === p[1]) ||
    (s[0] === q[0] && s[1] === q[1]) ||
    (s[2] === q[0] && s[3] === q[1])
  );
}

/**
 * True when the polyline properly crosses a segment of any loop. Same-loop
 * segments that touch a replaced vertex do not count: the polyline replaces them.
 */
function crossesAny(
  poly: Loop,
  segs: Segment[][],
  li: number,
  pts: Loop,
  replaced: ReadonlySet<number>,
  accepted: Loop[],
): boolean {
  const n = pts.length;
  for (let a = 0; a + 1 < poly.length; a++) {
    const p = poly[a];
    const q = poly[a + 1];
    const x0 = Math.min(p[0], q[0]);
    const x1 = Math.max(p[0], q[0]);
    const y0 = Math.min(p[1], q[1]);
    const y1 = Math.max(p[1], q[1]);
    for (let L = 0; L < segs.length; L++) {
      const list = segs[L];
      for (let k = 0; k < list.length; k++) {
        const s = list[k];
        if (s[6] < x0 || s[4] > x1 || s[7] < y0 || s[5] > y1) {
          continue;
        }
        if (L === li && (replaced.has(k) || replaced.has((k + 1) % n))) {
          continue;
        }
        if (strictCross(p, q, s)) {
          return true;
        }
        // A touch rounds into a crossing at 0.01u, so it counts too. The two
        // end points on each side lie on the kept loop, so only inner points count.
        if (
          a > 1 &&
          a < poly.length - 2 &&
          pointSegDist(p[0], p[1], s) < MIN_STEP_U &&
          !(L === li && sharesVertex(s, poly[0], poly[poly.length - 1]))
        ) {
          return true;
        }
      }
    }
    // Two close corners must not fold over each other.
    for (const acc of accepted) {
      for (let t = 0; t + 1 < acc.length; t++) {
        const u = acc[t];
        const w = acc[t + 1];
        const us: Segment = [u[0], u[1], w[0], w[1]];
        if (strictCross(p, q, us)) {
          return true;
        }
        if (
          a > 1 &&
          a < poly.length - 2 &&
          pointSegDist(p[0], p[1], us) < MIN_STEP_U &&
          !sharesVertex(us, poly[0], poly[poly.length - 1])
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/** The replaced vertex set, and the curve joined to the kept vertices on both sides. */
function editPolyline(
  pts: Loop,
  verts: number[],
  curve: Loop,
): {replaced: Set<number>; poly: Loop} {
  const n = pts.length;
  const replaced = new Set(verts);
  let before = -1;
  let after = -1;
  for (const v of verts) {
    if (!replaced.has((v - 1 + n) % n)) {
      before = (v - 1 + n) % n;
    }
    if (!replaced.has((v + 1) % n)) {
      after = (v + 1) % n;
    }
  }
  const poly = curve.slice();
  if (before >= 0) {
    poly.unshift(pts[before]);
  }
  if (after >= 0) {
    poly.push(pts[after]);
  }
  return {replaced, poly};
}

interface RoundLoopResult {
  loop: Loop;
  changed: number;
  held: number;
}

/** Fillets the hard corners of one loop. */
function roundLoop(
  pts: Loop,
  li: number,
  segsByLoop: LoopSegments,
  opts: {radius: number; stroke: number},
): RoundLoopResult {
  const n = pts.length;
  const res: RoundLoopResult = {loop: pts, changed: 0, held: 0};
  if (n < 4) {
    return res;
  }
  const turns = vertexTurns(pts);
  const kind = classifyVertices(pts, turns);
  const edits: Array<{verts: number[]; points: Loop}> = [];
  const accepted: Loop[] = [];
  const cyclicWindow = (fromV: number, count: number) => ({
    from: ((fromV % n) + n) % n,
    count: Math.min(n, count),
  });

  if (opts.radius > 0) {
    for (let i = 0; i < n; i++) {
      if (kind[i] !== 'corner' || Math.abs(turns[i]) > NEEDLE_TURN) {
        continue;
      }
      const back = walkRun(pts, turns, kind, i, -1);
      const fwd = walkRun(pts, turns, kind, i, 1);
      // A needle at the end of a run lies on the same line: a fillet next to
      // it leaves a zero-width fold.
      if (
        Math.abs(turns[back.end]) > NEEDLE_TURN ||
        Math.abs(turns[fwd.end]) > NEEDLE_TURN
      ) {
        continue;
      }
      const half = (Math.PI - Math.abs(turns[i])) / 2;
      const cut = Math.min(
        opts.radius / Math.tan(half),
        EDGE_SHARE * Math.min(back.len, fwd.len),
      );
      if (!(cut > 1e-3)) {
        continue;
      }
      const a = pointAlong(pts, i, -1, cut);
      const b = pointAlong(pts, i, 1, cut);
      if (!a || !b) {
        continue;
      }
      const curve = cornerCurve(a.pt, pts[i], b.pt, 2, 4);
      const w = cyclicWindow(i - back.count, back.count + fwd.count);
      const old: Loop = [a.pt, pts[i], b.pt];
      const fverts = [...a.passed, i, ...b.passed];
      const fe = editPolyline(pts, fverts, curve);
      if (
        !guardOk(old, curve, segsByLoop, li, w.from, w.count, opts.stroke) ||
        crossesAny(fe.poly, segsByLoop.now, li, pts, fe.replaced, accepted)
      ) {
        res.held++;
        continue;
      }
      edits.push({verts: fverts, points: curve});
      accepted.push(fe.poly);
    }
  }
  if (!edits.length) {
    return res;
  }

  const owner = new Array<number | undefined>(n);
  edits.forEach((e, ei) => {
    for (const v of e.verts) {
      owner[v] = ei;
    }
  });
  let out: Loop = [];
  const emitted = new Set<number>();
  for (let o = 0; o < n; o++) {
    const ei = owner[o];
    if (ei === undefined) {
      out.push(pts[o]);
      continue;
    }
    if (emitted.has(ei)) {
      continue;
    }
    emitted.add(ei);
    for (const p of edits[ei].points) {
      const prev = out[out.length - 1];
      if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) < MIN_STEP_U) {
        continue;
      }
      out.push(p);
    }
  }
  out = cleanLoop(out);
  if (out.length < 3) {
    return res;
  }
  res.loop = out;
  res.changed = edits.length;
  return res;
}

/**
 * True for each surface whose loops must not change: protected dots (as in
 * the weight stage), parts tagged `round: false` and parts with role `protected`.
 */
export function roundKeepFlags(
  master: Pick<RenderMaster, 'surfaces'>,
  protectDots?: boolean,
): boolean[] {
  const dots = master.surfaces.map(isDot);
  const hasBody = dots.indexOf(false) >= 0;
  return master.surfaces.map(
    (s, i) =>
      s.round === false ||
      s.role === 'protected' ||
      (protectDots !== false && hasBody && dots[i]),
  );
}

export interface RoundResult {
  master: RenderMaster;
  changed: number;
  held: number;
}

/**
 * Fillets hard corners for a roundness above the authored value.
 * @param keep per-surface flags from roundKeepFlags
 */
export function roundMaster(
  master: RenderMaster,
  roundness: number,
  authored: number,
  keep: boolean[],
  delta?: number,
): RoundResult {
  const opts = {
    radius: 0,
    stroke: Math.max(0.5, BASE_STROKE_U + 2 * (delta || 0)),
  };
  if (roundness > authored) {
    opts.radius =
      (ROUND_MAX_U * (roundness - authored)) / Math.max(1e-9, 1 - authored);
  }
  const loops: Loop[] = [];
  const where: Array<[number, number]> = [];
  master.surfaces.forEach((s, si) => {
    loops.push(s.outer);
    where.push([si, -1]);
    s.holes.forEach((h, hi) => {
      loops.push(h);
      where.push([si, hi]);
    });
  });
  const segsBefore = loops.map(loopSegments);
  const segs: LoopSegments = {before: segsBefore, now: segsBefore.slice()};
  // The rounded master keeps depth and opacity only.
  const out: RenderMaster = {
    surfaces: master.surfaces.map(s => {
      const c: Surface = {outer: s.outer, holes: s.holes.slice()};
      if (s.depth !== undefined) {
        c.depth = s.depth;
      }
      if (s.opacity !== undefined) {
        c.opacity = s.opacity;
      }
      return c;
    }),
    critical: master.critical || null,
  };
  let changed = 0;
  let held = 0;
  for (let li = 0; li < loops.length; li++) {
    const [si, hi] = where[li];
    if (keep[si]) {
      continue;
    }
    const r = roundLoop(cleanLoop(loops[li]), li, segs, opts);
    changed += r.changed;
    held += r.held;
    if (!r.changed) {
      continue;
    }
    segs.now[li] = loopSegments(r.loop);
    if (hi < 0) {
      out.surfaces[si].outer = r.loop;
    } else {
      out.surfaces[si].holes[hi] = r.loop;
    }
  }
  return {master: out, changed, held};
}

/** The roundness a master was drawn at. */
export function authoredRoundness(master: Pick<RenderMaster, 'axes'>): number {
  return master.axes && typeof master.axes.roundness === 'number'
    ? master.axes.roundness
    : DEFAULT_AUTHORED_ROUNDNESS;
}

/**
 * Same surfaces, holes and point counts, loop for loop: the masters were
 * drawn as a compatible pair (as font masters are), so points blend index
 * to index with no alignment search.
 */
function pointCompatible(a: RenderMaster, b: RenderMaster): boolean {
  if (a.surfaces.length !== b.surfaces.length) {
    return false;
  }
  for (let i = 0; i < a.surfaces.length; i++) {
    const sa = a.surfaces[i];
    const sb = b.surfaces[i];
    if (
      sa.outer.length !== sb.outer.length ||
      sa.holes.length !== sb.holes.length
    ) {
      return false;
    }
    for (let h = 0; h < sa.holes.length; h++) {
      if (sa.holes[h].length !== sb.holes[h].length) {
        return false;
      }
    }
  }
  return true;
}

function lerpMaster(
  a: RenderMaster,
  b: RenderMaster,
  t: number,
): {surfaces: Surface[]} {
  const lerp = (la: Loop, lb: Loop): Loop =>
    la.map((p, k): Point => [
      p[0] + (lb[k][0] - p[0]) * t,
      p[1] + (lb[k][1] - p[1]) * t,
    ]);
  return {
    surfaces: a.surfaces.map((sa, i) => {
      const sb = b.surfaces[i];
      return {
        outer: lerp(sa.outer, sb.outer),
        holes: sa.holes.map((h, k) => lerp(h, sb.holes[k])),
      };
    }),
  };
}

export type SharpMode = 'anchor' | 'blend' | 'snap' | 'none';

export interface SharpPick {
  master: RenderMaster;
  mode: SharpMode;
  flag?: string;
}

/**
 * The master for a request below the authored roundness: an exact anchor,
 * a blend of two anchors, a snap to the nearer anchor, or the as-drawn
 * master (mode `none`) when no sharp anchor exists.
 */
export function sharpAnchorFor(
  master: RenderMaster,
  roundness: number,
): SharpPick {
  const drawn = authoredRoundness(master);
  const below = (master.anchors || [])
    .filter(a => authoredRoundness(a) < drawn)
    .sort((a, b) => authoredRoundness(a) - authoredRoundness(b));
  if (!below.length) {
    return {master, mode: 'none', flag: 'needs an authored sharp master'};
  }
  let lo: RenderMaster | null = null;
  let hi = master;
  for (const anchor of below) {
    const r = authoredRoundness(anchor);
    if (r === roundness) {
      return {master: anchor, mode: 'anchor'};
    }
    if (r < roundness) {
      lo = anchor;
    } else {
      hi = anchor;
      break;
    }
  }
  if (!lo) {
    return {master: below[0], mode: 'snap', flag: 'below the lowest anchor'};
  }
  const rLo = authoredRoundness(lo);
  const rHi = authoredRoundness(hi);
  const t = (roundness - rLo) / (rHi - rLo);
  const frame = pointCompatible(lo, hi)
    ? lerpMaster(lo, hi, t)
    : sameSignature(lo, hi)
      ? morphFrame(lo, hi, t)
      : null;
  if (frame) {
    // A blend frame keeps the caps of the nearer anchor. Its death schedule
    // indexes that anchor's own loops, so it is left out.
    const near = t < 0.5 ? lo : hi;
    const crit: Critical | null = near.critical || master.critical || null;
    return {
      master: {
        surfaces: frame.surfaces,
        critical: crit ? {...crit, deaths: []} : null,
      },
      mode: 'blend',
    };
  }
  return {
    master: t < 0.5 ? lo : hi,
    mode: 'snap',
    flag: 'anchors differ in structure; snapped to the nearer anchor',
  };
}

/**
 * Counts the arcs and rounded corners on the parts that a sharp theme would
 * change. A glyph with any of them needs an authored sharp master.
 */
export function sharpFeatures(
  master: Pick<RenderMaster, 'surfaces'>,
  protectDots?: boolean,
): number {
  const keep = roundKeepFlags(master, protectDots);
  let count = 0;
  master.surfaces.forEach((s, si) => {
    if (keep[si]) {
      return;
    }
    for (const loop of [s.outer, ...s.holes]) {
      const pts = cleanLoop(loop);
      if (pts.length < 4) {
        continue;
      }
      const turns = vertexTurns(pts);
      count += arcRuns(turns, classifyVertices(pts, turns)).length;
    }
  });
  return count;
}

/** Parses a `--icon-roundness` value to [0, 1], or undefined when it is empty or not a number. */
export function roundnessFromCSS(
  value: string | number | null | undefined,
): number | undefined {
  const v =
    typeof value === 'number' ? value : parseFloat(String(value || '').trim());
  if (!isFinite(v)) {
    return undefined;
  }
  return Math.min(1, Math.max(0, v));
}
