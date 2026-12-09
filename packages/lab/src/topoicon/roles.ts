// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roles.ts
 * @input A decoded master (surfaces on the 24-unit frame) and a stroke width
 * @output Exports classify, arcsOf and the role result types
 * @position Internal to Lab; names design features for topoicon rules
 *
 * Names the features an icon designer uses on a decoded master: dots,
 * stems, terminals, corners, arcs, counters, apertures, the keyline shape
 * and the live area. Rules can then use the designer's vocabulary.
 */

import type {Loop, Point, Surface} from './types';

const GRID = 24;

/** A curved run of a loop, by point index. */
export interface Arc {
  /** `corner`: a rounded corner between straight runs; `intrinsic`: the shape. */
  kind: 'corner' | 'intrinsic';
  from: number;
  to: number;
  turn: number;
  radius: number;
  /** Set when the whole loop is curved (a ring or a disc). */
  whole?: boolean;
}

/** A straight stroke run between two parallel sides. */
export interface Stem {
  from: Point;
  to: Point;
  length: number;
  thickness: number;
  orientation: 'horizontal' | 'vertical' | 'diagonal';
}

/** A stroke end and its cap style. */
export interface Terminal {
  at: Point;
  cap: 'round' | 'square';
}

/** A sharp turn of the outline. Concave corners are joins. */
export interface Corner {
  at: Point;
  turn: number;
  kind: 'convex' | 'concave';
}

/** An enclosed hole. */
export interface Counter {
  area: number;
  minWidth: number;
}

/** A near-closed opening, on one outline or between two parts. */
export interface Aperture {
  at: [Point, Point];
  width: number;
  between?: [number, number];
}

/** The features of one surface. `arcs` has one list per loop (outer first). */
export interface SurfaceRoles {
  role: 'dot' | 'body';
  arcs: Arc[][];
  stems: Stem[];
  terminals: Terminal[];
  corners: Corner[];
  counters: Counter[];
  apertures: Aperture[];
}

export type Keyline = 'circle' | 'square' | 'portrait' | 'landscape';

type Bounds = [number, number, number, number];

/** The result of {@link classify}. */
export interface RolesResult {
  keyline: Keyline;
  liveArea: {
    bounds: Bounds;
    padding: {left: number; top: number; right: number; bottom: number};
  };
  surfaces: SurfaceRoles[];
  summary: {
    dots: number;
    stems: number;
    terminals: number;
    counters: number;
    apertures: number;
    joins: number;
    keyline: Keyline;
  };
}

type RoleSurface = Pick<Surface, 'outer' | 'holes'>;

function area(loop: Loop): number {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i],
      q = loop[(i + 1) % loop.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function bounds(loops: readonly Loop[]): Bounds {
  const b: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of loops) {
    for (const p of l) {
      if (p[0] < b[0]) {
        b[0] = p[0];
      }
      if (p[1] < b[1]) {
        b[1] = p[1];
      }
      if (p[0] > b[2]) {
        b[2] = p[0];
      }
      if (p[1] > b[3]) {
        b[3] = p[1];
      }
    }
  }
  return b;
}

/** The turn at point i. A positive turn goes toward the ink (convex). */
function turnAt(loop: Loop, i: number, ccw: boolean): number {
  const n = loop.length,
    a = loop[(i - 1 + n) % n],
    b = loop[i],
    c = loop[(i + 1) % n];
  const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]),
    t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  return ccw ? angleDiff(t2, t1) : -angleDiff(t2, t1);
}

function dist(p: Point, q: Point): number {
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) {
    d -= 2 * Math.PI;
  }
  while (d < -Math.PI) {
    d += 2 * Math.PI;
  }
  return d;
}

/**
 * A dot is small and compact. Its width across its widest diameter is at
 * least 0.7 of that diameter. A short stroke (a ray, a dash) is narrower.
 */
function isDot(s: RoleSurface, stroke: number): boolean {
  if (s.holes.length) {
    return false;
  }
  const b = bounds([s.outer]);
  if (Math.max(b[2] - b[0], b[3] - b[1]) > 2.2 * stroke) {
    return false;
  }
  const pts = s.outer;
  let d = 0,
    pa = pts[0],
    pb = pts[0];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dd = dist(pts[i], pts[j]);
      if (dd > d) {
        d = dd;
        pa = pts[i];
        pb = pts[j];
      }
    }
  }
  if (d === 0) {
    return false;
  }
  const ux = (pb[0] - pa[0]) / d,
    uy = (pb[1] - pa[1]) / d;
  let lo = Infinity,
    hi = -Infinity;
  for (const p of pts) {
    const t = (p[0] - pa[0]) * -uy + (p[1] - pa[1]) * ux;
    if (t < lo) {
      lo = t;
    }
    if (t > hi) {
      hi = t;
    }
  }
  return hi - lo >= 0.7 * d;
}

interface StraightRun {
  a: Point;
  b: Point;
  length: number;
  angle: number;
}

/**
 * Straight runs: consecutive segments whose direction stays within about
 * 6 degrees, at least 2 units long.
 */
function straightRuns(loop: Loop): StraightRun[] {
  const n = loop.length;
  const runs: StraightRun[] = [];
  const dir = (k: number): number => {
    const a = loop[k % n],
      b = loop[(k + 1) % n];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  let start = 0;
  while (
    start < n &&
    Math.abs(angleDiff(dir(start), dir(start + n - 1))) < 0.1
  ) {
    start++;
  }
  for (let i = 0; i < n;) {
    const k = start + i,
      d0 = dir(k);
    let len = 0,
      j = 0;
    while (j < n && Math.abs(angleDiff(dir(k + j), d0)) < 0.1) {
      len += dist(loop[(k + j) % n], loop[(k + j + 1) % n]);
      j++;
    }
    if (j === 0) {
      j = 1;
    }
    if (len >= 2) {
      runs.push({a: loop[k % n], b: loop[(k + j) % n], length: len, angle: d0});
    }
    i += j;
  }
  return runs;
}

/** Two antiparallel straight runs about one stroke apart are one stem. */
function stemsOf(loops: readonly Loop[], stroke: number): Stem[] {
  const runs = loops.flatMap(straightRuns);
  const stems: Stem[] = [];
  const used = new Set<number>();
  for (let i = 0; i < runs.length; i++) {
    if (used.has(i)) {
      continue;
    }
    for (let j = i + 1; j < runs.length; j++) {
      if (used.has(j)) {
        continue;
      }
      const r = runs[i],
        s = runs[j];
      if (Math.abs(Math.abs(angleDiff(r.angle, s.angle)) - Math.PI) > 0.12) {
        continue;
      }
      const nx = -Math.sin(r.angle),
        ny = Math.cos(r.angle);
      const side = (s.a[0] - r.a[0]) * nx + (s.a[1] - r.a[1]) * ny;
      const gap = Math.abs(side);
      if (gap < 0.5 * stroke || gap > 1.6 * stroke) {
        continue;
      }
      const ux = Math.cos(r.angle),
        uy = Math.sin(r.angle);
      const s0 = (s.a[0] - r.a[0]) * ux + (s.a[1] - r.a[1]) * uy;
      const s1 = (s.b[0] - r.a[0]) * ux + (s.b[1] - r.a[1]) * uy;
      const lo = Math.max(0, Math.min(s0, s1)),
        hi = Math.min(r.length, Math.max(s0, s1));
      if (hi - lo < 1.5) {
        continue;
      }
      used.add(i);
      used.add(j);
      const deg = ((((r.angle * 180) / Math.PI) % 180) + 180) % 180;
      const c0 = [r.a[0] + ux * lo, r.a[1] + uy * lo],
        c1 = [r.a[0] + ux * hi, r.a[1] + uy * hi];
      const sign = side > 0 ? 1 : -1;
      const off = [((nx * gap) / 2) * sign, ((ny * gap) / 2) * sign];
      stems.push({
        from: [c0[0] + off[0], c0[1] + off[1]],
        to: [c1[0] + off[0], c1[1] + off[1]],
        length: hi - lo,
        thickness: gap,
        orientation:
          deg < 15 || deg > 165
            ? 'horizontal'
            : deg > 75 && deg < 105
              ? 'vertical'
              : 'diagonal',
      });
      break;
    }
  }
  return stems;
}

/**
 * Terminals: the outline turns back by about 180 degrees within about two
 * strokes of length. Round caps turn smoothly; square caps turn in two
 * sharp corners.
 */
function terminalsOf(loop: Loop, ccw: boolean, stroke: number): Terminal[] {
  const n = loop.length;
  const turns: number[] = [],
    seg: number[] = [];
  for (let i = 0; i < n; i++) {
    turns.push(turnAt(loop, i, ccw));
    seg.push(dist(loop[i], loop[(i + 1) % n]));
  }
  const out: Terminal[] = [];
  const taken = new Array<boolean>(n).fill(false);
  for (let s = 0; s < n; s++) {
    if (taken[s] || turns[s] <= 0.05) {
      continue;
    }
    let sum = 0,
      len = 0,
      sharp = 0,
      k = 0;
    while (k < n && len <= 2.2 * stroke) {
      const t = turns[(s + k) % n];
      if (t < -0.05) {
        break;
      }
      sum += t;
      if (t > 1.2) {
        sharp++;
      }
      if (sum >= Math.PI * 0.85) {
        break;
      }
      len += seg[(s + k) % n];
      k++;
    }
    if (sum >= Math.PI * 0.85 && len <= 2.2 * stroke && len >= 0.4 * stroke) {
      for (let m = 0; m <= k; m++) {
        taken[(s + m) % n] = true;
      }
      const mid = loop[(s + (k >> 1)) % n];
      out.push({
        at: [+mid[0].toFixed(2), +mid[1].toFixed(2)],
        cap: sharp >= 2 ? 'square' : 'round',
      });
    }
  }
  return out;
}

interface CurvedRun {
  idx: number[];
  s0: number;
  s1: number;
}

interface FlatSide {
  len: number;
  join: boolean;
  curvedNext: boolean;
}

/**
 * Finds the curved runs of a loop. A `corner` arc joins two straight runs
 * with a turn of about a right angle and a small radius for its part (a
 * rounded-rectangle corner): a sharper style can square it. An `intrinsic`
 * arc is the shape itself (a ring, a shackle, a dial) and keeps its curve.
 */
export function arcsOf(loop: Loop, ccw: boolean, partMin: number): Arc[] {
  const n = loop.length;
  const out: Arc[] = [];
  if (n < 6) {
    return out;
  }
  // Curvature per point; -1 marks a sharp join.
  const w: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = loop[(i - 1 + n) % n],
      b = loop[i],
      c = loop[(i + 1) % n];
    const t = Math.abs(turnAt(loop, i, ccw));
    const len = (dist(a, b) + dist(b, c)) / 2;
    w.push(t > 0.6 ? -1 : t / Math.max(len, 1e-3));
  }
  const curved = (k: number): boolean => w[k] > 0.05;
  let start = 0;
  while (start < n && curved(start)) {
    start++;
  }
  if (start === n) {
    out.push({
      kind: 'intrinsic',
      from: 0,
      to: n - 1,
      turn: 2 * Math.PI,
      radius: partMin / 2,
      whole: true,
    });
    return out;
  }
  const runs: CurvedRun[] = [];
  for (let s = 0; s < n;) {
    const k = (start + s) % n;
    if (!curved(k)) {
      s++;
      continue;
    }
    const run: number[] = [];
    while (s < n && curved((start + s) % n)) {
      run.push((start + s) % n);
      s++;
    }
    runs.push({idx: run, s0: s - run.length, s1: s - 1});
  }
  const stats = (r: CurvedRun): {sign: number; radius: number} => {
    let t = 0,
      l = 0;
    r.idx.forEach((j, m) => {
      t += turnAt(loop, j, ccw);
      if (m) {
        l += dist(loop[r.idx[m - 1]], loop[j]);
      }
    });
    return {
      sign: t >= 0 ? 1 : -1,
      radius: Math.abs(t) > 1e-6 ? l / Math.abs(t) : Infinity,
    };
  };
  // Runs split by one or two flat points, with the same turn direction and
  // a similar radius, are one arc: curvature dips on a long arc.
  for (let q = runs.length - 1; q > 0; q--) {
    const a = runs[q - 1],
      b = runs[q],
      sa = stats(a),
      sb = stats(b);
    const similar =
      Math.abs(sa.radius - sb.radius) <= 0.35 * Math.max(sa.radius, sb.radius);
    if (sa.sign === sb.sign && b.s0 - a.s1 <= 2 && similar) {
      for (let g = a.s1 + 1; g < b.s0; g++) {
        a.idx.push((start + g) % n);
      }
      a.idx = a.idx.concat(b.idx);
      a.s1 = b.s1;
      runs.splice(q, 1);
    }
  }
  // The flat length before or after a run, up to the next curve or join.
  const flatAround = (from: number, step: number): FlatSide => {
    let len = 0,
      j = from;
    for (let c = 0; c < n; c++) {
      const nx = (j + step + n) % n;
      if (curved(nx) || w[nx] < 0) {
        const nn = (nx + step + n) % n;
        return {len, join: w[nx] < 0, curvedNext: curved(nx) && curved(nn)};
      }
      len += dist(loop[j], loop[nx]);
      j = nx;
    }
    return {len, join: false, curvedNext: false};
  };
  // A corner sits between straight runs or joins. A short flat that leads
  // into more curve means the arc continues (a shackle).
  const side = (f: FlatSide): boolean =>
    f.join || f.len >= 1 || (f.len >= 0.4 && !f.curvedNext);
  for (const rr of runs) {
    const run = rr.idx;
    if (run.length < 3) {
      continue;
    }
    let turn = 0,
      length = 0;
    for (let r = 0; r < run.length; r++) {
      turn += turnAt(loop, run[r], ccw);
      if (r) {
        length += dist(loop[run[r - 1]], loop[run[r]]);
      }
    }
    const abs = Math.abs(turn),
      radius = abs > 1e-6 ? length / abs : Infinity;
    const before = flatAround(run[0], -1),
      after = flatAround(run[run.length - 1], 1);
    const bounded = side(before) && side(after);
    // A part that joins next to a corner (a shackle leg on a lock body) can
    // cut its arc short. Next to a join, a smaller turn still counts.
    const deg = (abs * 180) / Math.PI;
    const nextToJoin = before.join || after.join;
    const cornerTurn =
      (deg >= 75 && deg <= 105) || (nextToJoin && deg >= 55 && deg <= 105);
    const kind =
      bounded && cornerTurn && radius <= 0.3 * partMin ? 'corner' : 'intrinsic';
    out.push({kind, from: run[0], to: run[run.length - 1], turn, radius});
  }
  return out;
}

function cornersOf(loop: Loop, ccw: boolean): Corner[] {
  const out: Corner[] = [];
  for (let i = 0; i < loop.length; i++) {
    const t = turnAt(loop, i, ccw);
    if (Math.abs(t) > 0.6) {
      out.push({at: loop[i], turn: t, kind: t > 0 ? 'convex' : 'concave'});
    }
  }
  return out;
}

/**
 * Apertures: two points of one outline that are far apart along the
 * outline but close in space, with empty space between them (a C).
 */
function aperturesOf(loop: Loop, stroke: number): Aperture[] {
  const n = loop.length;
  const out: Aperture[] = [];
  if (n < 12) {
    return out;
  }
  const cum = [0];
  for (let i = 0; i < n; i++) {
    cum.push(cum[i] + dist(loop[i], loop[(i + 1) % n]));
  }
  const total = cum[n],
    step = Math.max(1, Math.floor(n / 64));
  let best: Aperture | null = null;
  for (let a = 0; a < n; a += step) {
    for (let b = a + step; b < n; b += step) {
      const along = Math.min(cum[b] - cum[a], total - (cum[b] - cum[a]));
      if (along < 8 * stroke) {
        continue;
      }
      const d = dist(loop[a], loop[b]);
      if (d < 0.4 * stroke || d > 1.75 * stroke || (best && d >= best.width)) {
        continue;
      }
      const mid: Point = [
        (loop[a][0] + loop[b][0]) / 2,
        (loop[a][1] + loop[b][1]) / 2,
      ];
      if (inside(mid, loop)) {
        continue;
      }
      best = {at: [loop[a], loop[b]], width: d};
    }
  }
  if (best) {
    out.push(best);
  }
  return out;
}

function inside(pt: Point, poly: Loop): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

function counterWidth(hole: Loop): number {
  const b = bounds([hole]);
  return Math.min(b[2] - b[0], b[3] - b[1]);
}

/**
 * The keyline shape: `circle` when the outline keeps a nearly constant
 * distance from the centre, else square, portrait or landscape by aspect.
 */
function keylineOf(b: Bounds, loop: Loop): Keyline {
  const w = b[2] - b[0],
    h = b[3] - b[1];
  if (w <= 0 || h <= 0) {
    return 'square';
  }
  if (w / h > 1.2) {
    return 'landscape';
  }
  if (h / w > 1.2) {
    return 'portrait';
  }
  const cx = (b[0] + b[2]) / 2,
    cy = (b[1] + b[3]) / 2;
  const rs = loop.map(p => Math.hypot(p[0] - cx, p[1] - cy));
  rs.sort((a, z) => a - z);
  // Arrowheads and tails do not decide the shape.
  const cut = rs.slice(Math.floor(rs.length * 0.1), Math.ceil(rs.length * 0.9));
  const mean = cut.reduce((s, r) => s + r, 0) / cut.length;
  const sd = Math.sqrt(
    cut.reduce((s, r) => s + (r - mean) * (r - mean), 0) / cut.length,
  );
  return sd / mean < 0.03 ? 'circle' : 'square';
}

/**
 * Names the design features of a decoded master.
 *
 * @param master - surfaces on the 24-unit frame
 * @param options.stroke - the stroke width in units (default 2)
 */
export function classify(
  master: {surfaces: readonly RoleSurface[]},
  options?: {stroke?: number},
): RolesResult {
  const stroke = options?.stroke || 2;
  const all: Loop[] = [];
  const surfaces: SurfaceRoles[] = master.surfaces.map(s => {
    all.push(s.outer);
    const ccw = area(s.outer) > 0;
    if (isDot(s, stroke)) {
      return {
        role: 'dot',
        arcs: [],
        stems: [],
        terminals: [],
        corners: [],
        counters: [],
        apertures: [],
      };
    }
    const loops = [s.outer, ...s.holes];
    const sb = bounds([s.outer]),
      partMin = Math.min(sb[2] - sb[0], sb[3] - sb[1]);
    return {
      role: 'body',
      arcs: loops.map((l, li) => arcsOf(l, li === 0 ? ccw : !ccw, partMin)),
      stems: stemsOf(loops, stroke),
      terminals: terminalsOf(s.outer, ccw, stroke),
      corners: cornersOf(s.outer, ccw),
      counters: s.holes.map(h => ({
        area: Math.abs(area(h)),
        minWidth: counterWidth(h),
      })),
      apertures: aperturesOf(s.outer, stroke),
    };
  });
  const b = bounds(all);
  // The keyline uses the bodies together: dots do not change it.
  const bodies = master.surfaces.filter((_, i) => surfaces[i].role === 'body');
  const bodyOuters = bodies.map(s => s.outer);
  const outline = bodyOuters.flat();
  let keyline = keylineOf(bodies.length ? bounds(bodyOuters) : b, outline);
  // A circular main body in a square live area still reads as a circle.
  let main: RoleSurface | null = null;
  for (const s of bodies) {
    if (!main || Math.abs(area(s.outer)) > Math.abs(area(main.outer))) {
      main = s;
    }
  }
  if (
    keyline === 'square' &&
    main &&
    keylineOf(bounds([main.outer]), main.outer) === 'circle'
  ) {
    const mb = bounds([main.outer]),
      ub = bounds(bodyOuters);
    if (mb[2] - mb[0] >= 0.4 * (ub[2] - ub[0])) {
      keyline = 'circle';
    }
  }
  // Apertures between parts: a terminal that nearly touches another part.
  surfaces.forEach((sa, i) => {
    for (const t of sa.terminals) {
      master.surfaces.forEach((sb, j) => {
        if (j === i || surfaces[j].role !== 'body') {
          return;
        }
        let dmin = Infinity;
        for (const p of sb.outer) {
          const d = dist(p, t.at);
          if (d < dmin) {
            dmin = d;
          }
        }
        if (dmin > 0.2 && dmin < 1.25 * stroke) {
          sa.apertures.push({at: [t.at, t.at], width: dmin, between: [i, j]});
        }
      });
    }
  });
  const count = (k: 'stems' | 'terminals' | 'counters' | 'apertures'): number =>
    surfaces.reduce((n, s) => n + s[k].length, 0);
  return {
    keyline,
    liveArea: {
      bounds: b,
      padding: {left: b[0], top: b[1], right: GRID - b[2], bottom: GRID - b[3]},
    },
    surfaces,
    summary: {
      dots: surfaces.filter(s => s.role === 'dot').length,
      stems: count('stems'),
      terminals: count('terminals'),
      counters: count('counters'),
      apertures: count('apertures'),
      joins: surfaces.reduce(
        (n, s) => n + s.corners.filter(c => c.kind === 'concave').length,
        0,
      ),
      keyline,
    },
  };
}
