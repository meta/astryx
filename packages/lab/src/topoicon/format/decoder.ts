// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file decoder.ts
 * @input A packed model from core.ts parse(), or raw model bytes
 * @output Exports parse, decode, decodeModel, decodeIcon, isV3Bytes and the
 *   loop decode internals (flatten, corners, resample)
 * @position Internal to Lab; turns packed Bezier loops into point loops
 *
 * Each loop record is flattened to a polygon and resampled to its stored
 * node count, with corners kept as nodes. The output has the point-loop
 * shape that the renderer and the animator read.
 */

import {formatNumber, isV3Bytes, parse, VERBS} from './core';
import type {
  Coloring,
  Critical,
  Death,
  Loop,
  LoopRecord,
  LoopRef,
  Master,
  Model,
  ModelIcon,
  PackedDeath,
  PackedMaster,
  Point,
  SegmentVerb,
  Variant,
} from './types';

export {formatNumber, isV3Bytes, parse};

const VERB_LINE = VERBS.line;
const VERB_QUAD = VERBS.quad;
/** The encoder's flatten tolerance, in SVG units. */
const FLATTEN_TOL = 0.05;
/** Turn angle above which a vertex is a corner, in degrees. */
const CORNER_DEG = 30;

/** A decoded icon: point-loop variants, plus optional value axes. */
export interface DecodedIcon extends ModelIcon<Master> {
  axes?: unknown;
}

/** A whole decoded model: every loop is a point list. */
export interface DecodedModel {
  format: string;
  version: 1;
  grid: number;
  icons: Record<string, DecodedIcon>;
  sources?: Record<string, string>;
}

/** A flattened loop and the polygon index of each segment end. */
export interface FlattenedLoop {
  poly: Loop;
  ends: number[];
}

function flattenQuad(
  p0: Point,
  p1: Point,
  p2: Point,
  tol: number,
  out: Point[],
): void {
  // De Casteljau subdivision until the control point is within tol of the chord.
  const dx = p2[0] - p0[0];
  const dy = p2[1] - p0[1];
  const ln2 = dx * dx + dy * dy;
  let dist: number;
  if (ln2 === 0) {
    dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  } else {
    const t = Math.max(
      0,
      Math.min(1, ((p1[0] - p0[0]) * dx + (p1[1] - p0[1]) * dy) / ln2),
    );
    dist = Math.hypot(p1[0] - (p0[0] + t * dx), p1[1] - (p0[1] + t * dy));
  }
  if (dist <= tol) {
    out.push([p2[0], p2[1]]);
    return;
  }
  const mx01: Point = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const mx12: Point = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const mid: Point = [(mx01[0] + mx12[0]) / 2, (mx01[1] + mx12[1]) / 2];
  flattenQuad(p0, mx01, mid, tol, out);
  flattenQuad(mid, mx12, p2, tol, out);
}

function flattenCubic(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  tol: number,
  out: Point[],
): void {
  const dx = p3[0] - p0[0];
  const dy = p3[1] - p0[1];
  const ln2 = dx * dx + dy * dy;
  const dist = (px: number, py: number): number => {
    if (ln2 === 0) {
      return Math.hypot(px - p0[0], py - p0[1]);
    }
    const t = Math.max(
      0,
      Math.min(1, ((px - p0[0]) * dx + (py - p0[1]) * dy) / ln2),
    );
    return Math.hypot(px - (p0[0] + t * dx), py - (p0[1] + t * dy));
  };
  if (Math.max(dist(p1[0], p1[1]), dist(p2[0], p2[1])) <= tol) {
    out.push([p3[0], p3[1]]);
    return;
  }
  const m01: Point = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const m12: Point = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const m23: Point = [(p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2];
  const m012: Point = [(m01[0] + m12[0]) / 2, (m01[1] + m12[1]) / 2];
  const m123: Point = [(m12[0] + m23[0]) / 2, (m12[1] + m23[1]) / 2];
  const mid: Point = [(m012[0] + m123[0]) / 2, (m012[1] + m123[1]) / 2];
  flattenCubic(p0, m01, m012, mid, tol, out);
  flattenCubic(mid, m123, m23, p3, tol, out);
}

/**
 * Flattens a loop record (integer grid units) to a float polygon and
 * records the polygon index of each segment end. A duplicated closing
 * point drops; the closing join then has index 0.
 */
export function flattenLoopWithEnds(
  loop: LoopRecord,
  quant?: number,
): FlattenedLoop {
  // Divide by quant once per point, after the integer read.
  const q = quant || 10;
  const s0: Point = [loop.start[0] / q, loop.start[1] / q];
  const out: Point[] = [[s0[0], s0[1]]];
  const ends: number[] = [];
  let cur: Point = [s0[0], s0[1]];
  for (const [verb, rawPts] of loop.segments) {
    const pts = rawPts.map((p): Point => [p[0] / q, p[1] / q]);
    if (verb === VERB_LINE) {
      out.push([pts[0][0], pts[0][1]]);
      cur = pts[0];
    } else if (verb === VERB_QUAD) {
      flattenQuad(cur, pts[0], pts[1], FLATTEN_TOL, out);
      cur = pts[1];
    } else {
      flattenCubic(cur, pts[0], pts[1], pts[2], FLATTEN_TOL, out);
      cur = pts[2];
    }
    ends.push(out.length - 1);
  }
  if (out.length > 1) {
    const f = out[0];
    const l = out[out.length - 1];
    if (f[0] === l[0] && f[1] === l[1]) {
      out.pop();
      ends[ends.length - 1] = 0;
    }
  }
  return {poly: out, ends};
}

/** Flattens a loop record to a float polygon. */
export function flattenLoop(loop: LoopRecord, quant?: number): Loop {
  return flattenLoopWithEnds(loop, quant).poly;
}

function segTangents(
  verb: SegmentVerb,
  startPt: Point,
  pts: Point[],
): [Point, Point] | null {
  const chord = (): Point => {
    const e = pts[pts.length - 1];
    return [e[0] - startPt[0], e[1] - startPt[1]];
  };
  const nonzero = (t: Point): boolean => t[0] !== 0 || t[1] !== 0;
  let st: Point;
  let et: Point;
  if (verb === VERB_LINE) {
    st = chord();
    et = st;
  } else if (verb === VERB_QUAD) {
    st = [pts[0][0] - startPt[0], pts[0][1] - startPt[1]];
    if (!nonzero(st)) {
      st = chord();
    }
    et = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]];
    if (!nonzero(et)) {
      et = chord();
    }
  } else {
    st = [pts[0][0] - startPt[0], pts[0][1] - startPt[1]];
    if (!nonzero(st)) {
      st = [pts[1][0] - startPt[0], pts[1][1] - startPt[1]];
    }
    if (!nonzero(st)) {
      st = chord();
    }
    et = [pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]];
    if (!nonzero(et)) {
      et = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1]];
    }
    if (!nonzero(et)) {
      et = chord();
    }
  }
  if (!nonzero(st) || !nonzero(et)) {
    return null;
  }
  return [st, et];
}

/**
 * Returns the sorted polygon indices of segment joins that turn more than
 * `thresholdDeg`. The angle comes from the analytic segment tangents, not
 * from the flattened polygon: the short flatten edges turn quantization
 * noise into false corners, but control points about 1u apart do not.
 */
export function segmentJoinCorners(
  loop: LoopRecord,
  ends: number[],
  thresholdDeg: number,
): number[] {
  const segs = loop.segments;
  const m = segs.length;
  if (m < 2) {
    return [];
  }
  const tang: Array<[Point, Point] | null> = [];
  let cur = loop.start;
  for (let k = 0; k < m; k++) {
    tang.push(segTangents(segs[k][0], cur, segs[k][1]));
    cur = segs[k][1][segs[k][1].length - 1];
  }
  const out: number[] = [];
  for (let j = 0; j < m; j++) {
    const nxt = (j + 1) % m;
    const tEnd = tang[j]?.[1] ?? null;
    const tStart = tang[nxt]?.[0] ?? null;
    if (!tEnd || !tStart) {
      continue;
    }
    const l1 = Math.hypot(tEnd[0], tEnd[1]);
    const l2 = Math.hypot(tStart[0], tStart[1]);
    if (l1 === 0 || l2 === 0) {
      continue;
    }
    const cos = Math.max(
      -1,
      Math.min(1, (tEnd[0] * tStart[0] + tEnd[1] * tStart[1]) / (l1 * l2)),
    );
    if ((Math.acos(cos) * 180) / Math.PI > thresholdDeg) {
      out.push(ends[j]);
    }
  }
  out.sort((a, b) => a - b);
  return out.filter((v, i) => i === 0 || v !== out[i - 1]);
}

function segLengths(poly: Loop): number[] {
  const out: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    out.push(Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return out;
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Returns the point at arclength `s` (wrapped) on a closed polygon.
 * `lens` and `total` are optional precomputed edge lengths and their sum.
 */
export function pointOnPoly(
  poly: Loop,
  s: number,
  lens?: number[],
  total?: number,
): Point {
  let edgeLens = lens;
  let len = total ?? 0;
  if (!edgeLens) {
    edgeLens = segLengths(poly);
    len = sum(edgeLens);
  }
  let rest = ((s % len) + len) % len;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ln = edgeLens[i];
    if (rest <= ln) {
      const t = ln ? rest / ln : 0;
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    rest -= ln;
  }
  return [poly[0][0], poly[0][1]];
}

function nearestArclength(poly: Loop, pt: Point): number {
  let bestS = 0;
  let bestD2 = Infinity;
  let acc = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const ln2 = dx * dx + dy * dy;
    let t: number;
    let d2: number;
    if (ln2 === 0) {
      t = 0;
      d2 = (pt[0] - a[0]) * (pt[0] - a[0]) + (pt[1] - a[1]) * (pt[1] - a[1]);
    } else {
      t = Math.max(
        0,
        Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / ln2),
      );
      const px = a[0] + t * dx;
      const py = a[1] + t * dy;
      d2 = (pt[0] - px) * (pt[0] - px) + (pt[1] - py) * (pt[1] - py);
    }
    if (d2 < bestD2) {
      bestD2 = d2;
      bestS = acc + t * Math.sqrt(ln2);
    }
    acc += Math.sqrt(ln2);
  }
  return bestS;
}

function cornerIndices(poly: Loop, thresholdDeg: number): number[] {
  const m = poly.length;
  const out: number[] = [];
  for (let i = 0; i < m; i++) {
    const p0 = poly[(i - 1 + m) % m];
    const p1 = poly[i];
    const p2 = poly[(i + 1) % m];
    const v1x = p1[0] - p0[0];
    const v1y = p1[1] - p0[1];
    const v2x = p2[0] - p1[0];
    const v2y = p2[1] - p1[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 === 0 || l2 === 0) {
      continue;
    }
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    if ((Math.acos(cos) * 180) / Math.PI > thresholdDeg) {
      out.push(i);
    }
  }
  return out;
}

function resampleClosed(poly: Loop, n: number, startPt: Point): Loop {
  const lens = segLengths(poly);
  const total = sum(lens);
  const s0 = nearestArclength(poly, startPt);
  const out: Loop = [];
  for (let k = 0; k < n; k++) {
    out.push(pointOnPoly(poly, s0 + (k * total) / n, lens, total));
  }
  return out;
}

/**
 * Splits `n` nodes over corner-to-corner runs so that the node spacing
 * stays even by arclength. Largest remainder against the ideal counts
 * `n * runLen / total`; an extra node is refused when it would push a
 * run's gap below 0.75 times the nominal step.
 */
export function allocateIntervals(
  runLen: number[],
  total: number,
  n: number,
): number[] {
  const k = runLen.length;
  const m = runLen.map(rl => (n * rl) / total);
  const alloc = m.map(mj => Math.max(1, Math.floor(mj)));
  let count = sum(alloc);
  const order: number[] = [];
  for (let i = 0; i < k; i++) {
    order.push(i);
  }
  order.sort((u, v) => {
    const fu = m[u] - Math.floor(m[u]);
    const fv = m[v] - Math.floor(m[v]);
    if (fv !== fu) {
      return fv - fu;
    }
    if (m[v] !== m[u]) {
      return m[v] - m[u];
    }
    return u - v;
  });
  const guard = 0.75;
  while (count < n) {
    let placed = false;
    for (let oi = 0; oi < order.length && count < n; oi++) {
      const j = order[oi];
      if (alloc[j] + 1 <= m[j] / guard) {
        alloc[j]++;
        count++;
        placed = true;
      }
    }
    if (!placed) {
      const byLen = order.slice().sort((u, v) => m[v] - m[u]);
      let bi = 0;
      while (count < n) {
        alloc[byLen[bi % k]]++;
        count++;
        bi++;
      }
    }
  }
  while (count > n) {
    let worst = -1;
    let worstExcess = -Infinity;
    for (let rj = 0; rj < k; rj++) {
      if (alloc[rj] > 1 && alloc[rj] - m[rj] > worstExcess) {
        worstExcess = alloc[rj] - m[rj];
        worst = rj;
      }
    }
    if (worst < 0) {
      break;
    }
    alloc[worst]--;
    count--;
  }
  return alloc;
}

/**
 * Resamples a closed polygon to `n` nodes with a node on every corner
 * (polygon indices). The node nearest `startPt` comes first. Without
 * corners, or with more corners than nodes, it samples evenly.
 */
export function resampleClosedCornersWith(
  poly: Loop,
  n: number,
  startPt: Point,
  corners: number[],
): Loop {
  if (!corners.length || corners.length > n) {
    return resampleClosed(poly, n, startPt);
  }
  const lens = segLengths(poly);
  const totalLen = sum(lens);
  const acc = [0];
  for (let i = 0; i < lens.length; i++) {
    acc.push(acc[i] + lens[i]);
  }
  const total = acc[acc.length - 1];
  const k = corners.length;
  const cS = corners.map(idx => acc[idx]);
  const runLen: number[] = [];
  for (let j = 0; j < k; j++) {
    const nxt = cS[(j + 1) % k] + (j === k - 1 ? total : 0);
    runLen.push(nxt - cS[j]);
  }
  const alloc = allocateIntervals(runLen, total, n);
  const sampled: Array<[number, Point]> = [];
  for (let j = 0; j < k; j++) {
    for (let q = 0; q < alloc[j]; q++) {
      const s = cS[j] + (q * runLen[j]) / alloc[j];
      sampled.push([
        ((s % total) + total) % total,
        pointOnPoly(poly, s, lens, totalLen),
      ]);
    }
  }
  const s0 = nearestArclength(poly, startPt);
  // On a symmetric loop the start sits midway between two samples, and
  // last-bit float noise in s0 then picks either one. A near-tie (within
  // 1e-9u, far below the step) goes to the smallest sample index, so the
  // rotation is stable.
  const wrapDist = (s: number): number =>
    Math.min(Math.abs(s - s0), total - Math.abs(s - s0));
  let bestD = Infinity;
  for (const [s] of sampled) {
    const dd = wrapDist(s);
    if (dd < bestD) {
      bestD = dd;
    }
  }
  let best = 0;
  for (let i = 0; i < sampled.length; i++) {
    if (wrapDist(sampled[i][0]) <= bestD + 1e-9) {
      best = i;
      break;
    }
  }
  const out: Loop = [];
  for (let i = 0; i < sampled.length; i++) {
    out.push(sampled[(best + i) % sampled.length][1]);
  }
  return out;
}

/**
 * Resamples an already flattened polygon to `n` nodes, with corners found
 * from adjacent-edge angles above `thresholdDeg`.
 */
export function resampleClosedCorners(
  poly: Loop,
  n: number,
  startPt: Point,
  thresholdDeg: number,
): Loop {
  return resampleClosedCornersWith(
    poly,
    n,
    startPt,
    cornerIndices(poly, thresholdDeg),
  );
}

/** Returns the polygon point nearest the top center of its bounding box. */
export function topCenterStart(poly: Loop): Point {
  const xs = poly.map(p => p[0]);
  const ys = poly.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const minY = Math.min(...ys);
  return pointOnPoly(poly, nearestArclength(poly, [cx, minY]));
}

/**
 * Returns polygon indices where the outline turns more than
 * `thresholdDeg` over a fixed arclength stencil of +/- `d`. The stencil
 * measures the sustained turn, so true corners register while
 * quantization wiggles and smooth curves stay below the threshold.
 */
export function stencilCorners(
  poly: Loop,
  lens: number[],
  total: number,
  d: number,
  thresholdDeg: number,
): number[] {
  const m = poly.length;
  if (m < 3 || total <= 0) {
    return [];
  }
  const reach = Math.min(d, total / 4);
  if (reach <= 0) {
    return [];
  }
  const acc = [0];
  for (let i = 0; i < lens.length; i++) {
    acc.push(acc[i] + lens[i]);
  }
  const pointAt = (sIn: number): Point => {
    const s = ((sIn % total) + total) % total;
    let lo = 0;
    let hi = m;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (acc[mid] <= s) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    const j = Math.min(lo, m - 1);
    const segLen = acc[j + 1] - acc[j];
    const t = segLen === 0 ? 0 : (s - acc[j]) / segLen;
    const a = poly[j];
    const b = poly[(j + 1) % m];
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  };
  const out: number[] = [];
  for (let k = 0; k < m; k++) {
    const s = acc[k];
    const behind = pointAt(s - reach);
    const ahead = pointAt(s + reach);
    const p = poly[k];
    const v1x = p[0] - behind[0];
    const v1y = p[1] - behind[1];
    const v2x = ahead[0] - p[0];
    const v2y = ahead[1] - p[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 === 0 || l2 === 0) {
      continue;
    }
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    if ((Math.acos(cos) * 180) / Math.PI > thresholdDeg) {
      out.push(k);
    }
  }
  return out;
}

const round2 = (p: Point): Point => [
  Math.round(p[0] * 100) / 100,
  Math.round(p[1] * 100) / 100,
];

/**
 * Decodes one loop record to `loop.n` points rounded to 0.01u. Corners
 * are the union of segment-join corners and stencil corners over +/- 3
 * grid steps; the second set catches sharp bends inside one segment. A
 * loop with zero arclength gives n copies of its single point.
 */
export function decodeLoopRecord(loop: LoopRecord, quant?: number): Loop {
  const q = quant || 10;
  const flat = flattenLoopWithEnds(loop, q);
  const poly = flat.poly;
  const n = loop.n;
  if (poly.length < 3) {
    return poly.map(round2);
  }
  const lens = segLengths(poly);
  const total = sum(lens);
  if (total <= 0) {
    const pt = round2(poly[0]);
    const out: Loop = [];
    for (let i = 0; i < n; i++) {
      out.push([pt[0], pt[1]]);
    }
    return out;
  }
  const start = topCenterStart(poly);
  const joinCorners = segmentJoinCorners(loop, flat.ends, CORNER_DEG);
  const stencil = stencilCorners(poly, lens, total, 3 / q, CORNER_DEG);
  const corners = [...new Set([...joinCorners, ...stencil])].sort(
    (a, b) => a - b,
  );
  return resampleClosedCornersWith(poly, n, start, corners).map(round2);
}

function isPackedDeathList(
  deaths: Array<PackedDeath | Death>,
): deaths is PackedDeath[] {
  return deaths.length > 0 && Array.isArray(deaths[0]);
}

/**
 * Expands packed deaths `[kind, surface, hole, size_px]` to objects.
 * Critical values that are already expanded (or have no deaths) return
 * unchanged.
 */
export function expandCritical(
  critical: Critical<PackedDeath> | Critical<Death> | null | undefined,
): Critical<Death> | null {
  if (!critical) {
    return null;
  }
  const deaths: Array<PackedDeath | Death> = critical.deaths;
  if (!Array.isArray(deaths) || !isPackedDeathList(deaths)) {
    // No packed entries: the list is empty or already holds objects.
    return critical as Critical<Death>;
  }
  return {
    ...critical,
    deaths: deaths.map(d => {
      const e: Death = {kind: d[0], size_px: d[3]};
      if (typeof d[1] === 'number') {
        e.surface = d[1];
      }
      if (typeof d[2] === 'number') {
        e.hole = d[2];
      }
      return e;
    }),
  };
}

function resolveLoop(parsed: Model, ref: LoopRef | Loop): Loop {
  const cache = parsed._decodedLoops;
  const record = typeof ref === 'number' ? parsed.loops[ref] : undefined;
  if (typeof ref !== 'number' || !record) {
    throw new RangeError(
      'loop table entry ' +
        String(ref) +
        ' does not exist (table has ' +
        parsed.loops.length +
        ' entries)',
    );
  }
  let loop = cache[ref];
  if (!loop) {
    loop = decodeLoopRecord(record, parsed.quant || 10);
    cache[ref] = loop;
  }
  // Return a copy: callers such as the renderer can change loops.
  return loop.map((p): Point => [p[0], p[1]]);
}

function decodeMasterV3(parsed: Model, master: PackedMaster): Master {
  return {
    surfaces: master.surfaces.map((s, i) => ({
      outer: resolveLoop(parsed, s.outer),
      holes: s.holes.map(h => resolveLoop(parsed, h)),
      depth: s.depth,
      role: (master.roles && master.roles[i]) || undefined,
    })),
    critical: expandCritical(master.critical || null),
    exact: master.exact,
    axes: master.axes,
    morphs: master.morphs,
    delta: master.delta,
  };
}

function decodeColoringV3(parsed: Model, coloring: Coloring): Coloring {
  if (!coloring) {
    return coloring;
  }
  const wg = coloring.wash_geometry;
  if (!wg || !wg.loops || !wg.loops.length) {
    return coloring;
  }
  return {
    ...coloring,
    wash_geometry: {loops: wg.loops.map(ref => resolveLoop(parsed, ref))},
  };
}

function isMaster<M>(v: Variant<M> | null | undefined): v is M {
  return !!v && Array.isArray((v as {surfaces?: unknown}).surfaces);
}

function assertParsed(parsed: unknown, fn: string): asserts parsed is Model {
  const m = parsed as Partial<Model> | null | undefined;
  if (!m || m.version !== 3 || !Array.isArray(m.loops)) {
    throw new TypeError(
      fn + ' needs a parsed v3 model (from parse()) as its first argument',
    );
  }
}

type PackedVariants = Record<string, Variant<PackedMaster>>;
type DecodedVariants = Record<string, Variant<Master>>;

/**
 * Decodes one icon (`{variants}` or a bare variants map) to point loops.
 * Only the loops the icon references are decoded; the parsed model
 * caches them.
 */
export function decodeIcon(parsed: Model, icon: ModelIcon): ModelIcon<Master>;
export function decodeIcon(
  parsed: Model,
  icon: PackedVariants,
): DecodedVariants;
export function decodeIcon(
  parsed: Model,
  icon: ModelIcon | PackedVariants,
): ModelIcon<Master> | DecodedVariants {
  assertParsed(parsed, 'decodeIcon');
  const wrapped = (icon as Partial<ModelIcon>).variants;
  const variants: PackedVariants = wrapped || (icon as PackedVariants);
  const out: DecodedVariants = {};
  for (const name of Object.keys(variants)) {
    const v = variants[name];
    out[name] = isMaster<PackedMaster>(v)
      ? decodeMasterV3(parsed, v)
      : decodeColoringV3(parsed, v as Coloring);
  }
  return wrapped ? {variants: out} : out;
}

/** Options for {@link decodeModel}. */
export interface DecodeModelOptions {
  /** Decode each icon the first time it is read. */
  lazy?: boolean;
}

/**
 * Decodes a whole parsed model to point loops (a fresh version 1 object
 * with no loop table). Eager by default. With `{lazy: true}` an icon
 * decodes when `model.icons[name]` is first read; `Object.keys` still
 * lists every icon.
 */
export function decodeModel(
  parsed: Model,
  options?: DecodeModelOptions,
): DecodedModel {
  assertParsed(parsed, 'decodeModel');
  const lazy = !!(options && options.lazy);
  const icons: Record<string, DecodedIcon> = {};
  const getters: Record<string, () => DecodedIcon> = {};
  for (const name of Object.keys(parsed.icons || {})) {
    if (!lazy) {
      icons[name] = decodeIcon(parsed, parsed.icons[name]);
      continue;
    }
    const get = (): DecodedIcon => {
      const icon = decodeIcon(parsed, parsed.icons[name]);
      Object.defineProperty(icons, name, {
        value: icon,
        enumerable: true,
        configurable: true,
        writable: true,
      });
      return icon;
    };
    getters[name] = get;
    Object.defineProperty(icons, name, {
      enumerable: true,
      configurable: true,
      get,
    });
  }
  const out: DecodedModel = {
    format: parsed.format || 'topo-icon-model',
    version: 1,
    grid: parsed.grid || 24,
    icons,
  };
  if (parsed.sources) {
    out.sources = parsed.sources;
    // Per-icon value axes are stored as "axes:<icon>" -> JSON.
    for (const key of Object.keys(parsed.sources)) {
      if (key.indexOf('axes:') !== 0) {
        continue;
      }
      const name = key.slice(5);
      if (!(name in icons)) {
        continue;
      }
      const axes: unknown = JSON.parse(parsed.sources[key]);
      if (lazy) {
        const get = getters[name];
        Object.defineProperty(icons, name, {
          enumerable: true,
          configurable: true,
          get: () => {
            const icon = get();
            icon.axes = axes;
            return icon;
          },
        });
      } else {
        icons[name].axes = axes;
      }
    }
  }
  return out;
}

/** Parses and decodes model bytes in one call. */
export function decode(input: Uint8Array | ArrayBuffer): DecodedModel {
  return decodeModel(parse(input));
}
