// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file animator.ts
 * @input Two masters (`{surfaces}`) and a time `t` in [0, 1]
 * @output Exports morphFrame, prepareMorph, frameAt, switchFrame,
 *   animateSwitch, signature, sameSignature and the alignment internals
 * @position Internal to Lab; the renderer draws the frames it returns
 *
 * Morphs one icon structure into another. Matched loops are resampled to a
 * shared node count, aligned and interpolated linearly. Holes and surfaces
 * without a partner shrink out or grow in as keyframed events.
 */

import type {Loop, Master, Point, Surface} from '../format/types';

/** The part of a master that the animator reads. */
export type MorphMaster = Pick<Master, 'surfaces'>;

const N_CANDIDATES = [16, 24, 32, 48, 64, 96, 128, 192, 256];
/** Maximum resample error, in grid units. */
const ERR_TOL = 0.05;
/** Turn angle above which a vertex is a corner that the resample keeps. */
const CORNER_DEG = 30;
/** Deaths and disappearances use [0, 0.3]; births and appearances use [0.7, 1]. */
export const EVENT_WINDOW = 0.3;

// Geometry helpers

/** Shoelace area with the sign of the winding. */
export function signedArea(poly: Loop): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += (q[0] - p[0]) * (q[1] + p[1]);
  }
  return a / 2;
}

/** Unsigned area of a loop. */
export function loopArea(poly: Loop): number {
  return Math.abs(signedArea(poly));
}

/** Mean of the loop vertices. */
export function centroid(poly: Loop): Point {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p[0];
    y += p[1];
  }
  return [x / poly.length, y / poly.length];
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

function pointOnPoly(poly: Loop, arclength: number): Point {
  const lens = segLengths(poly);
  const total = sum(lens);
  let s = ((arclength % total) + total) % total;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ln = lens[i];
    if (s <= ln) {
      const t = ln ? s / ln : 0;
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    s -= ln;
  }
  return [poly[0][0], poly[0][1]];
}

/** Returns the squared distance from `pt` to segment `a-b` and its parameter. */
function segmentProjection(
  pt: Point,
  a: Point,
  b: Point,
): {t: number; d2: number; len2: number} {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) {
    return {t: 0, d2: (pt[0] - a[0]) ** 2 + (pt[1] - a[1]) ** 2, len2};
  }
  const t = Math.max(
    0,
    Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / len2),
  );
  const px = a[0] + t * dx;
  const py = a[1] + t * dy;
  return {
    t,
    d2: (pt[0] - px) * (pt[0] - px) + (pt[1] - py) * (pt[1] - py),
    len2,
  };
}

function nearestArclength(poly: Loop, pt: Point): number {
  let bestS = 0;
  let bestD2 = Infinity;
  let acc = 0;
  for (let i = 0; i < poly.length; i++) {
    const {t, d2, len2} = segmentProjection(
      pt,
      poly[i],
      poly[(i + 1) % poly.length],
    );
    if (d2 < bestD2) {
      bestD2 = d2;
      bestS = acc + t * Math.sqrt(len2);
    }
    acc += Math.sqrt(len2);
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
  const total = sum(segLengths(poly));
  const s0 = nearestArclength(poly, startPt);
  const out: Loop = [];
  for (let k = 0; k < n; k++) {
    out.push(pointOnPoly(poly, s0 + (k * total) / n));
  }
  return out;
}

/**
 * Allocates node intervals to corner-to-corner runs so that the gaps stay
 * close to `total / n`. The allocation uses the largest remainder of the
 * ideal counts `n * runLen / total`. It refuses an extra interval when the
 * run's gap goes below 0.75 of the nominal step. A run shorter than one
 * step keeps exactly one node (its corner). The result always sums to `n`
 * when that is possible.
 */
export function allocateIntervals(
  runLen: number[],
  total: number,
  n: number,
): number[] {
  const k = runLen.length;
  const m = runLen.map(rl => (n * rl) / total);
  const alloc = m.map(mj => Math.max(1, Math.floor(mj)));
  let allocated = sum(alloc);
  const order: number[] = [];
  for (let i = 0; i < k; i++) {
    order.push(i);
  }
  // Largest fractional part first. Ties go to the larger ideal count, then
  // to the lower run index, so that the result is deterministic.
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
  while (allocated < n) {
    let placed = false;
    for (let oi = 0; oi < order.length && allocated < n; oi++) {
      const j = order[oi];
      if (alloc[j] + 1 <= m[j] / guard) {
        alloc[j]++;
        allocated++;
        placed = true;
      }
    }
    if (!placed) {
      const byLen = order.slice().sort((u, v) => m[v] - m[u]);
      let bi = 0;
      while (allocated < n) {
        alloc[byLen[bi % k]]++;
        allocated++;
        bi++;
      }
    }
  }
  while (allocated > n) {
    let worst = -1;
    let worstExcess = -Infinity;
    for (let rj = 0; rj < k; rj++) {
      if (alloc[rj] > 1 && alloc[rj] - m[rj] > worstExcess) {
        worstExcess = alloc[rj] - m[rj];
        worst = rj;
      }
    }
    // Every run has one node, so no more nodes can go.
    if (worst < 0) {
      break;
    }
    alloc[worst]--;
    allocated--;
  }
  return alloc;
}

/**
 * Resamples a closed loop to `n` nodes that keep its corners. The first
 * node is the sample nearest to `startPt`.
 */
export function resampleClosedCorners(
  poly: Loop,
  n: number,
  startPt: Point,
  thresholdDeg: number,
): Loop {
  const corners = cornerIndices(poly, thresholdDeg);
  if (!corners.length || corners.length > n) {
    return resampleClosed(poly, n, startPt);
  }
  const lens = segLengths(poly);
  const acc = [0];
  for (let i = 0; i < lens.length; i++) {
    acc.push(acc[i] + lens[i]);
  }
  const total = acc[acc.length - 1];
  const k = corners.length;
  const cornerS = corners.map(i => acc[i]);
  const runLen: number[] = [];
  for (let j = 0; j < k; j++) {
    const next = cornerS[(j + 1) % k] + (j === k - 1 ? total : 0);
    runLen.push(next - cornerS[j]);
  }
  const alloc = allocateIntervals(runLen, total, n);
  const sampled: Array<[number, Point]> = [];
  for (let j = 0; j < k; j++) {
    for (let q = 0; q < alloc[j]; q++) {
      const s = cornerS[j] + (q * runLen[j]) / alloc[j];
      sampled.push([((s % total) + total) % total, pointOnPoly(poly, s)]);
    }
  }
  const s0 = nearestArclength(poly, startPt);
  const cyclicDistance = (s: number): number =>
    Math.min(Math.abs(s - s0), total - Math.abs(s - s0));
  // On a symmetric loop the start sits midway between two samples, and
  // last-bit float noise in s0 can flip a plain argmin. A near-tie (within
  // 1e-9 units, far below one step) goes to the lowest sample index.
  let bestD = Infinity;
  for (const [s] of sampled) {
    bestD = Math.min(bestD, cyclicDistance(s));
  }
  let best = 0;
  for (let i = 0; i < sampled.length; i++) {
    if (cyclicDistance(sampled[i][0]) <= bestD + 1e-9) {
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

function pointToPolyDistance(pt: Point, poly: Loop): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const {d2} = segmentProjection(pt, poly[i], poly[(i + 1) % poly.length]);
    if (d2 < best) {
      best = d2;
    }
  }
  return Math.sqrt(best);
}

/** Largest distance from a vertex of `poly` to the resampled loop. */
export function resampleError(
  poly: Loop,
  resampled: Loop | null | undefined,
): number {
  if (!resampled || resampled.length < 3) {
    return Infinity;
  }
  let worst = 0;
  for (const p of poly) {
    worst = Math.max(worst, pointToPolyDistance(p, resampled));
  }
  return worst;
}

/** The loop point nearest to the top center of its bounding box. */
export function topCenterStart(poly: Loop): Point {
  const xs = poly.map(p => p[0]);
  const ys = poly.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const minY = Math.min(...ys);
  return pointOnPoly(poly, nearestArclength(poly, [cx, minY]));
}

function chooseN(
  polyA: Loop,
  polyB: Loop,
  startA: Point,
  startB: Point,
): {n: number; errA: number; errB: number} {
  let errA = Infinity;
  let errB = Infinity;
  for (const n of N_CANDIDATES) {
    errA = resampleError(
      polyA,
      resampleClosedCorners(polyA, n, startA, CORNER_DEG),
    );
    errB = resampleError(
      polyB,
      resampleClosedCorners(polyB, n, startB, CORNER_DEG),
    );
    if (Math.max(errA, errB) < ERR_TOL) {
      return {n, errA, errB};
    }
  }
  return {n: N_CANDIDATES[N_CANDIDATES.length - 1], errA, errB};
}

/** Cyclic shift of `bPts` that gives the smallest total squared distance. */
export function bestShift(aPts: Loop, bPts: Loop): number {
  const n = aPts.length;
  let bestJ = 0;
  let bestCost = Infinity;
  for (let j = 0; j < n; j++) {
    let cost = 0;
    for (let i = 0; i < n; i++) {
      const b = bPts[(i + j) % n];
      const dx = aPts[i][0] - b[0];
      const dy = aPts[i][1] - b[1];
      cost += dx * dx + dy * dy;
    }
    if (cost < bestCost) {
      bestCost = cost;
      bestJ = j;
    }
  }
  return bestJ;
}

// Loop-pair alignment

/** Two loops resampled to the same node count, aligned node to node. */
export interface AlignedLoopPair {
  a: Loop;
  b: Loop;
  nodes: number;
  errA: number;
  errB: number;
  shift: number;
  meanTravel: number;
  maxTravel: number;
}

/**
 * Aligns two loops for interpolation: matches the winding, starts both at
 * the top center, picks the smallest node count that resamples both loops
 * within tolerance, then applies the best cyclic shift.
 */
export function alignLoopPair(polyA: Loop, polyB: Loop): AlignedLoopPair {
  let b = polyB;
  if (signedArea(polyA) > 0 !== signedArea(polyB) > 0) {
    b = polyB.slice().reverse();
  }
  const startA = topCenterStart(polyA);
  const startB = topCenterStart(b);
  const choice = chooseN(polyA, b, startA, startB);
  const aPts = resampleClosedCorners(polyA, choice.n, startA, CORNER_DEG);
  let bPts = resampleClosedCorners(b, choice.n, startB, CORNER_DEG);
  const shift = bestShift(aPts, bPts);
  if (shift) {
    const unshifted = bPts;
    bPts = unshifted.map((_p, i) => unshifted[(i + shift) % choice.n]);
  }
  let travel = 0;
  let maxTravel = 0;
  for (let i = 0; i < choice.n; i++) {
    const d = Math.hypot(bPts[i][0] - aPts[i][0], bPts[i][1] - aPts[i][1]);
    travel += d;
    if (d > maxTravel) {
      maxTravel = d;
    }
  }
  return {
    a: aPts,
    b: bPts,
    nodes: choice.n,
    errA: choice.errA,
    errB: choice.errB,
    shift,
    meanTravel: travel / choice.n,
    maxTravel,
  };
}

// Surface and hole matching

function surfaceArea(s: Surface): number {
  let a = loopArea(s.outer);
  for (const h of s.holes) {
    a -= loopArea(h);
  }
  return a;
}

// Position is the main signal. Area and hole count break ties.
const MIX_W_AREA = 1;
const MIX_W_POS = 2;
const MIX_W_HOLES = 0.5;

interface SurfaceStats {
  area: number;
  holes: number;
  cx: number;
  cy: number;
}

function matchCost(statA: SurfaceStats, statB: SurfaceStats): number {
  const areaTerm = Math.abs(Math.log(statA.area / statB.area));
  // 24 is the model grid, so position cost is relative to the icon size.
  const posTerm = Math.hypot(statA.cx - statB.cx, statA.cy - statB.cy) / 24;
  const holeTerm = Math.abs(statA.holes - statB.holes);
  return MIX_W_AREA * areaTerm + MIX_W_POS * posTerm + MIX_W_HOLES * holeTerm;
}

/** A surface with its index in its master. */
export interface IndexedSurface {
  s: Surface;
  i: number;
}

/** Surface pairs plus the surfaces of each side that have no partner. */
export interface SurfaceMatch {
  pairs: Array<[IndexedSurface, IndexedSurface]>;
  extraA: IndexedSurface[];
  extraB: IndexedSurface[];
}

function surfaceStats(s: Surface): SurfaceStats {
  const c = centroid(s.outer);
  return {area: surfaceArea(s), holes: s.holes.length, cx: c[0], cy: c[1]};
}

/**
 * Greedy surface assignment: takes the cheapest remaining pair until one
 * side has no surfaces left. Ties go to the first pair in index order.
 */
export function matchSurfaces(
  surfacesA: Surface[],
  surfacesB: Surface[],
): SurfaceMatch {
  const a = surfacesA.map((s, i) => ({s, i}));
  const b = surfacesB.map((s, i) => ({s, i}));
  const statsA = a.map(e => surfaceStats(e.s));
  const statsB = b.map(e => surfaceStats(e.s));
  const remA = a.map(e => e.i);
  const remB = b.map(e => e.i);
  const pairs: Array<[IndexedSurface, IndexedSurface]> = [];
  while (remA.length && remB.length) {
    let bi = -1;
    let bj = -1;
    let bc = Infinity;
    for (const i of remA) {
      for (const j of remB) {
        const c = matchCost(statsA[i], statsB[j]);
        if (c < bc) {
          bc = c;
          bi = i;
          bj = j;
        }
      }
    }
    pairs.push([a[bi], b[bj]]);
    remA.splice(remA.indexOf(bi), 1);
    remB.splice(remB.indexOf(bj), 1);
  }
  return {pairs, extraA: remA.map(i => a[i]), extraB: remB.map(j => b[j])};
}

/** Sorts holes in reading order: centroid y, then x, rounded to 0.1 units. */
function holeOrder(holes: Loop[]): Array<{h: Loop; i: number}> {
  return holes
    .map((h, i) => ({h, i}))
    .sort((u, v) => {
      const cu = centroid(u.h);
      const cv = centroid(v.h);
      const ry = Math.round(cu[1] * 10) - Math.round(cv[1] * 10);
      if (ry !== 0) {
        return ry;
      }
      return Math.round(cu[0] * 10) - Math.round(cv[0] * 10);
    });
}

function scaleLoop(pts: Loop, center: Point, s: number): Loop {
  return pts.map(p => [
    center[0] + (p[0] - center[0]) * s,
    center[1] + (p[1] - center[1]) * s,
  ]);
}

function lerpLoop(a: Loop, b: Loop, t: number): Loop {
  return a.map((p, i) => [
    p[0] + (b[i][0] - p[0]) * t,
    p[1] + (b[i][1] - p[1]) * t,
  ]);
}

function smootherstep(value: number): number {
  const x = Math.max(0, Math.min(1, value));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// Morph planning

/** Surface count and hole counts per surface, sorted high to low. */
export interface Signature {
  surfaces: number;
  holes: number[];
}

/** The topology signature of a master. */
export function signature(master: MorphMaster): Signature {
  const holes = master.surfaces.map(s => s.holes.length);
  holes.sort((x, y) => y - x);
  return {surfaces: master.surfaces.length, holes};
}

/** True when both masters have the same surface and hole counts. */
export function sameSignature(a: MorphMaster, b: MorphMaster): boolean {
  const sa = signature(a);
  const sb = signature(b);
  if (sa.surfaces !== sb.surfaces) {
    return false;
  }
  for (let i = 0; i < sa.holes.length; i++) {
    if (sa.holes[i] !== sb.holes[i]) {
      return false;
    }
  }
  return true;
}

/** The kinds of discrete event a morph schedules. */
export type MorphEventType =
  'hole-death' | 'hole-birth' | 'surface-disappear' | 'surface-appear';

/** A discrete event at keyframe `at`. */
export interface MorphEvent {
  type: MorphEventType;
  at: number;
  surface: number;
}

/** A hole that has no partner and shrinks out or grows in. */
export interface EventHole {
  pts: Loop;
  centroid: Point;
  surface: number;
  hole: number;
}

/** The plan for one matched surface pair. */
export interface SurfacePlan {
  outer: AlignedLoopPair;
  holes: AlignedLoopPair[];
  dying: EventHole[];
  birthing: EventHole[];
  depthA: number | undefined;
  depthB: number | undefined;
}

/** A surface that has no partner and fades out or in. */
export interface EventSurface {
  surface: Surface;
  centroid: Point;
}

/** A prepared morph. `frameAt(plan, t)` is cheap. */
export interface MorphPlan {
  masterA: MorphMaster;
  masterB: MorphMaster;
  surfaces: SurfacePlan[];
  disappearing: EventSurface[];
  appearing: EventSurface[];
  events: MorphEvent[];
  sameSignature: boolean;
  signatureA: Signature;
  signatureB: Signature;
  meanTravel: number;
}

function isMorphMaster(value: unknown): value is MorphMaster {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as {surfaces?: unknown}).surfaces)
  );
}

/**
 * Plans a morph between two masters. The plan holds the aligned loop pairs
 * and the scheduled discrete events.
 */
export function prepareMorph(
  masterA: MorphMaster,
  masterB: MorphMaster,
): MorphPlan {
  if (!isMorphMaster(masterA) || !isMorphMaster(masterB)) {
    throw new TypeError('prepareMorph needs two masters ({surfaces: [...]})');
  }
  const match = matchSurfaces(masterA.surfaces, masterB.surfaces);
  const surfaces: SurfacePlan[] = [];
  const events: MorphEvent[] = [];
  const travels: number[] = [];
  match.pairs.forEach((pair, pi) => {
    const sa = pair[0].s;
    const sb = pair[1].s;
    const outer = alignLoopPair(sa.outer, sb.outer);
    travels.push(outer.meanTravel);
    const ha = holeOrder(sa.holes);
    const hb = holeOrder(sb.holes);
    const holes: AlignedLoopPair[] = [];
    const nH = Math.min(ha.length, hb.length);
    for (let i = 0; i < nH; i++) {
      const aligned = alignLoopPair(ha[i].h, hb[i].h);
      travels.push(aligned.meanTravel);
      holes.push(aligned);
    }
    const toEventHole = (e: {h: Loop; i: number}): EventHole => ({
      pts: e.h,
      centroid: centroid(e.h),
      surface: pi,
      hole: e.i,
    });
    const dying = ha.slice(nH).map(toEventHole);
    const birthing = hb.slice(nH).map(toEventHole);
    for (let i = 0; i < dying.length; i++) {
      events.push({type: 'hole-death', at: EVENT_WINDOW, surface: pi});
    }
    for (let i = 0; i < birthing.length; i++) {
      events.push({type: 'hole-birth', at: 1 - EVENT_WINDOW, surface: pi});
    }
    surfaces.push({
      outer,
      holes,
      dying,
      birthing,
      depthA: sa.depth,
      depthB: sb.depth,
    });
  });
  const disappearing = match.extraA.map(e => {
    events.push({type: 'surface-disappear', at: EVENT_WINDOW, surface: e.i});
    return {surface: e.s, centroid: centroid(e.s.outer)};
  });
  const appearing = match.extraB.map(e => {
    events.push({type: 'surface-appear', at: 1 - EVENT_WINDOW, surface: e.i});
    return {surface: e.s, centroid: centroid(e.s.outer)};
  });
  return {
    masterA,
    masterB,
    surfaces,
    disappearing,
    appearing,
    events,
    sameSignature: sameSignature(masterA, masterB),
    signatureA: signature(masterA),
    signatureB: signature(masterB),
    meanTravel: travels.length ? sum(travels) / travels.length : 0,
  };
}

/** A master-shaped frame of a morph. */
export interface MorphFrame extends Master {
  critical: null;
  t: number;
  eventsFired: string[];
  sameSignature: boolean;
}

/**
 * Interpolates one frame of a prepared plan at `t` in [0, 1]. Surfaces
 * that appear or disappear carry `opacity`. Holes that die or are born are
 * scaled loops, and are absent past their keyframe.
 */
export function frameAt(plan: MorphPlan, time: number): MorphFrame {
  const t = Math.max(0, Math.min(1, time));
  const out: Surface[] = [];
  const eventsFired: string[] = [];
  plan.surfaces.forEach((sp, pi) => {
    const surf: Surface = {
      outer: lerpLoop(sp.outer.a, sp.outer.b, t),
      holes: sp.holes.map(h => lerpLoop(h.a, h.b, t)),
    };
    if (sp.depthA !== undefined) {
      surf.depth = t < 0.5 ? sp.depthA : sp.depthB;
    }
    for (const d of sp.dying) {
      if (t < EVENT_WINDOW) {
        const s = 1 - smootherstep(t / EVENT_WINDOW);
        surf.holes.push(scaleLoop(d.pts, d.centroid, s));
      } else {
        eventsFired.push('hole-death@surface' + pi);
      }
    }
    for (const b of sp.birthing) {
      if (t > 1 - EVENT_WINDOW) {
        const s = smootherstep((t - (1 - EVENT_WINDOW)) / EVENT_WINDOW);
        surf.holes.push(scaleLoop(b.pts, b.centroid, s));
      }
    }
    out.push(surf);
  });
  for (const d of plan.disappearing) {
    if (t < EVENT_WINDOW) {
      const s = 1 - smootherstep(t / EVENT_WINDOW);
      const surf: Surface = {
        outer: scaleLoop(d.surface.outer, d.centroid, s),
        holes: d.surface.holes.map(h => scaleLoop(h, d.centroid, s)),
        opacity: 1 - smootherstep(t / EVENT_WINDOW),
      };
      if (d.surface.depth !== undefined) {
        surf.depth = d.surface.depth;
      }
      out.push(surf);
    } else {
      eventsFired.push('surface-disappear');
    }
  }
  for (const a of plan.appearing) {
    if (t > 1 - EVENT_WINDOW) {
      const s = smootherstep((t - (1 - EVENT_WINDOW)) / EVENT_WINDOW);
      const surf: Surface = {
        outer: scaleLoop(a.surface.outer, a.centroid, s),
        holes: a.surface.holes.map(h => scaleLoop(h, a.centroid, s)),
        opacity: s,
      };
      if (a.surface.depth !== undefined) {
        surf.depth = a.surface.depth;
      }
      out.push(surf);
    }
  }
  return {
    surfaces: out,
    critical: null,
    t,
    eventsFired,
    sameSignature: plan.sameSignature,
  };
}

// Per-frame calls reuse the alignment plan of each (A, B) pair.
const planCache = new WeakMap<MorphMaster, WeakMap<MorphMaster, MorphPlan>>();

function cachedPlan(masterA: MorphMaster, masterB: MorphMaster): MorphPlan {
  let byA = planCache.get(masterA);
  if (!byA) {
    byA = new WeakMap();
    planCache.set(masterA, byA);
  }
  let plan = byA.get(masterB);
  if (!plan) {
    plan = prepareMorph(masterA, masterB);
    byA.set(masterB, plan);
  }
  return plan;
}

/**
 * Interpolated master data at `t` in [0, 1] between two masters. The same
 * signature gives pure node interpolation. Different signatures give
 * keyframed hole and surface events. Frames have `critical: null`, so
 * weight and size transforms do not apply to them.
 */
export function morphFrame(
  masterA: MorphMaster,
  masterB: MorphMaster,
  t: number,
): MorphFrame {
  return frameAt(cachedPlan(masterA, masterB), t);
}

/** A discrete-switch frame. */
export interface SwitchFrame extends Master {
  critical: null;
  t: number;
  switched: boolean;
  keyT: number;
}

/**
 * Discrete-switch frame for a tear (a slit that connects two boundaries).
 * Node interpolation cannot compute a tear, so this returns a copy of
 * masterA for `t < keyT` and of masterB after. A caller that wants a soft
 * switch crossfades two rendered frames around `keyT`.
 */
export function switchFrame(
  masterA: MorphMaster,
  masterB: MorphMaster,
  t: number,
  keyT = 0.5,
): SwitchFrame {
  const picked = t < keyT ? masterA : masterB;
  return {
    surfaces: picked.surfaces.map(s => {
      const c: Surface = {
        outer: s.outer.map((p): Point => [p[0], p[1]]),
        holes: s.holes.map(h => h.map((p): Point => [p[0], p[1]])),
      };
      if (s.depth !== undefined) {
        c.depth = s.depth;
      }
      return c;
    }),
    critical: null,
    t,
    switched: t >= keyT,
    keyT,
  };
}

/** Options for {@link animateSwitch}. */
export interface AnimateSwitchOptions {
  /** Duration in milliseconds. Default 600. */
  duration?: number;
  onFrame?: (frame: MorphFrame, t: number) => void;
  onDone?: (frame: MorphFrame) => void;
  /** Maps raw progress to eased progress. Default smootherstep; `null` is linear. */
  easing?: ((x: number) => number) | null;
}

/** The handle that {@link animateSwitch} returns. */
export interface AnimationHandle {
  /** Stops the loop. `onDone` is not called. */
  cancel: () => void;
  plan: MorphPlan;
}

/**
 * Animates from one master to another with requestAnimationFrame, or with
 * a 16 ms timer where requestAnimationFrame does not exist.
 */
export function animateSwitch(
  from: MorphMaster,
  to: MorphMaster,
  opts: AnimateSwitchOptions = {},
): AnimationHandle {
  const duration = opts.duration ?? 600;
  const onFrame = opts.onFrame ?? (() => {});
  const onDone = opts.onDone ?? (() => {});
  const easing = opts.easing === undefined ? smootherstep : opts.easing;
  const plan = cachedPlan(from, to);
  let cancelled = false;
  const hasRaf = typeof requestAnimationFrame !== 'undefined';
  const schedule = (cb: () => void): unknown =>
    hasRaf ? requestAnimationFrame(cb) : setTimeout(cb, 16);
  const unschedule = (handle: unknown): void => {
    if (hasRaf && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(handle as number);
    } else {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    }
  };
  // The timer fallback gives no timestamp, so the tick reads its own clock.
  const now =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? () => performance.now()
      : Date.now;
  let start: number | null = null;
  let handle: unknown = null;
  function tick(): void {
    if (cancelled) {
      return;
    }
    const current = now();
    if (start === null) {
      start = current;
    }
    const raw = duration <= 0 ? 1 : Math.min(1, (current - start) / duration);
    const t = easing ? easing(raw) : raw;
    onFrame(frameAt(plan, t), t);
    if (raw < 1) {
      handle = schedule(tick);
    } else {
      onDone(frameAt(plan, 1));
    }
  }
  handle = schedule(tick);
  return {
    cancel: () => {
      cancelled = true;
      if (handle !== null) {
        unschedule(handle);
      }
    },
    plan,
  };
}
