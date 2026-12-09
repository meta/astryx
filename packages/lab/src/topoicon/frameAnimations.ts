// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file frameAnimations.ts
 * @input A renderer, a decoded model and a theme (weight, roundness)
 * @output Exports buildAnimations, BASE_CSS, PERIOD, DEFAULT_NAMES and the
 *   geometry helpers (parseD, groupSurfaces, clipX, fillFrames, deriveCenterline ...)
 * @position Internal to Lab; builds the geometry of single-icon CSS animations
 *
 * Builds path data for CSS-driven icon animations from rendered outlines:
 * bell ring, check draw-on along a derived centerline, play/pause morph,
 * menu-to-close bars, heart fill and a progress ring. It runs once per theme
 * change and never per frame.
 */

import {centroid, frameAt, loopArea, prepareMorph} from './animator';
import type {Loop, Point, Surface} from './types';

/** Icon name for each animation key. */
export const DEFAULT_NAMES = {
  bell: 'bell',
  check: 'check',
  play: 'play',
  pause: 'pause',
  menu: 'menu',
  heart: 'heart',
  progress: 'circle',
};

/** A key of {@link DEFAULT_NAMES}. */
export type AnimationKey = keyof typeof DEFAULT_NAMES;

/** Path data keyframes per fill direction of the heart. */
const HEART_STOPS = 9;

/** Loop period of each animation, in milliseconds. */
export const PERIOD = {
  bell: 1800,
  check: 2600,
  playPause: 2600,
  menu: 2600,
  heart: 2800,
  progress: 4000,
};

// Path data and loops

/**
 * Parses renderer path data (M/m L/l H/h V/v Z/z, compact numbers) into
 * closed loops. A loop with fewer than three points is dropped.
 */
export function parseD(d: string): Loop[] {
  const loops: Loop[] = [];
  let cur: Loop | null = null;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  const re = /([MmLlHhVvZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
  let cmd: string | null = null;
  let nums: number[] = [];
  const current = (): Loop => {
    if (!cur) {
      throw new TypeError('path data has a segment before its move');
    }
    return cur;
  };
  function flush(): void {
    if (!cmd) {
      return;
    }
    let i = 0;
    const rel = cmd === cmd.toLowerCase();
    let c = cmd.toUpperCase();
    if (c === 'Z') {
      if (cur && cur.length > 2) {
        loops.push(cur);
      }
      cur = null;
      x = sx;
      y = sy;
      return;
    }
    while (i < nums.length) {
      if (c === 'M' || c === 'L') {
        const nx = nums[i++];
        const ny = nums[i++];
        x = rel ? x + nx : nx;
        y = rel ? y + ny : ny;
        if (c === 'M' && !cur) {
          cur = [[x, y]];
          sx = x;
          sy = y;
          // Extra pairs after a move are lines.
          c = 'L';
        } else {
          current().push([x, y]);
        }
      } else if (c === 'H') {
        x = rel ? x + nums[i++] : nums[i++];
        current().push([x, y]);
      } else if (c === 'V') {
        y = rel ? y + nums[i++] : nums[i++];
        current().push([x, y]);
      }
    }
  }
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) {
    if (m[1]) {
      flush();
      cmd = m[1];
      nums = [];
      if (cmd === 'Z' || cmd === 'z') {
        flush();
        cmd = null;
      }
    } else {
      nums.push(parseFloat(m[2]));
    }
  }
  flush();
  // `flush` assigns `cur`, which control-flow narrowing does not see.
  const last = cur as Loop | null;
  if (last && last.length > 2) {
    loops.push(last);
  }
  return loops;
}

function fmt(v: number): string {
  return (Math.round(v * 100) / 100).toString();
}

/**
 * Absolute, point-for-point path data. Two loop lists with the same point
 * counts give the same command list, so CSS can interpolate `d`.
 */
function loopsToD(loops: Loop[]): string {
  return loops
    .map(l => 'M' + l.map(p => fmt(p[0]) + ' ' + fmt(p[1])).join('L') + 'Z')
    .join('');
}

// Geometry helpers

/** Unsigned area of a loop. */
export const area = loopArea;

/** `[minX, minY, maxX, maxY]` of all loops. */
type Box = [number, number, number, number];

function bbox(loops: Loop[]): Box {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of loops) {
    for (const p of l) {
      b[0] = Math.min(b[0], p[0]);
      b[1] = Math.min(b[1], p[1]);
      b[2] = Math.max(b[2], p[0]);
      b[3] = Math.max(b[3], p[1]);
    }
  }
  return b;
}

function inside(pt: Point, poly: Loop): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

/** Groups even-odd loops into surfaces `{outer, holes}` by nesting depth. */
export function groupSurfaces(loops: Loop[]): Surface[] {
  const info = loops.map((l, i) => {
    const parents: number[] = [];
    loops.forEach((o, j) => {
      if (j !== i && area(o) > area(l) && inside(l[0], o)) {
        parents.push(j);
      }
    });
    return {i, depth: parents.length, parents};
  });
  const surfaces: Surface[] = [];
  const byLoop = new Map<number, number>();
  for (const n of info) {
    if (n.depth % 2 === 0) {
      byLoop.set(n.i, surfaces.length);
      surfaces.push({outer: loops[n.i], holes: []});
    }
  }
  for (const n of info) {
    if (n.depth % 2 !== 1) {
      continue;
    }
    let best = -1;
    for (const j of n.parents) {
      if (byLoop.has(j) && (best < 0 || area(loops[j]) < area(loops[best]))) {
        best = j;
      }
    }
    const owner = byLoop.get(best);
    if (owner !== undefined) {
      surfaces[owner].holes.push(loops[n.i]);
    }
  }
  return surfaces;
}

/** Sutherland-Hodgman clip against the vertical line `x = cut`. */
export function clipX(poly: Loop, cut: number, keepLeft: boolean): Loop {
  const keep = (p: Point): boolean => (keepLeft ? p[0] <= cut : p[0] >= cut);
  const out: Loop = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ka = keep(a);
    const kb = keep(b);
    if (ka) {
      out.push(a);
    }
    if (ka !== kb) {
      const t = (cut - a[0]) / (b[0] - a[0]);
      out.push([cut, a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

function scaleAbout(loop: Loop, c: Point, s: number): Loop {
  return loop.map(p => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);
}

// Theme to rendered loops

/** An icon as the renderer takes it. Only `variants.outline` is checked here. */
export interface FrameIcon {
  variants?: Record<string, unknown>;
}

/** The renderer options that this module sends. */
export interface FrameRenderOptions<I extends FrameIcon = FrameIcon> {
  variant: 'outline';
  icon: I;
  size: number;
  weight: number;
  roundness?: number;
}

/** The part of the renderer that this module uses. */
export interface FrameRenderer<I extends FrameIcon = FrameIcon> {
  renderIcon(opts: FrameRenderOptions<I>): {svg: string};
}

/** The part of the animator that this module uses. */
export interface FrameAnimator {
  prepareMorph: typeof prepareMorph;
  frameAt: typeof frameAt;
}

/** Theme axes. Colours are for the markup step and are not read here. */
export interface FrameTheme {
  /** Outline offset, in grid units. */
  weight?: number;
  /** Sent to the renderer only when set. */
  roundness?: number | null;
  ink?: string;
  wash?: string;
}

function renderLoops<I extends FrameIcon>(
  renderer: FrameRenderer<I>,
  icon: I,
  theme: FrameTheme,
): Loop[] {
  const opts: FrameRenderOptions<I> = {
    variant: 'outline',
    icon,
    size: 24,
    weight: theme.weight || 0,
  };
  if (theme.roundness !== undefined && theme.roundness !== null) {
    opts.roundness = theme.roundness;
  }
  const r = renderer.renderIcon(opts);
  const re = /<path d="([^"]+)"[^>]*fill-rule="evenodd"/g;
  let m: RegExpExecArray | null;
  let loops: Loop[] = [];
  while ((m = re.exec(r.svg))) {
    loops = loops.concat(parseD(m[1]));
  }
  return loops;
}

// Per-animation geometry

/** Bell body and clapper path data, and the ring pivot. */
export interface BellGeometry {
  body: string;
  bodyWash: string;
  clapper: string;
  pivot: Point;
}

function buildBell(loops: Loop[]): BellGeometry | null {
  const s = groupSurfaces(loops);
  if (!s.length) {
    return null;
  }
  s.sort((a, b) => area(b.outer) - area(a.outer));
  const body = s[0];
  const rest = s.slice(1);
  const b = bbox([body.outer]);
  return {
    body: loopsToD([body.outer, ...body.holes]),
    bodyWash: loopsToD(body.holes),
    clapper: loopsToD(rest.flatMap(x => [x.outer, ...x.holes])),
    // The bell swings about a point 1 unit below the top center.
    pivot: [(b[0] + b[2]) / 2, b[1] + 1],
  };
}

// Centerline of a stroke glyph that is stored as a filled outline

/** Raster step of the skeleton, in grid units. */
const SKEL_STEP = 0.1;
/** Simplification tolerance of the skeleton path, in grid units. */
const SKEL_SIMPLIFY = 0.35;

function distToSeg(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2
    ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
    : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Distance from `p` to an open polyline. */
export function distToPolyline(p: Point, line: Loop): number {
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    d = Math.min(d, distToSeg(p, line[i], line[i + 1]));
  }
  return d;
}

function distToBoundary(p: Point, loops: Loop[]): number {
  let d = Infinity;
  for (const l of loops) {
    for (let i = 0; i < l.length; i++) {
      d = Math.min(d, distToSeg(p, l[i], l[(i + 1) % l.length]));
    }
  }
  return d;
}

/** True when `p` is inside the ink under the even-odd rule. */
export function inInk(p: Point, loops: Loop[]): boolean {
  let c = false;
  for (const l of loops) {
    if (inside(p, l)) {
      c = !c;
    }
  }
  return c;
}

function simplifyDP(pts: Loop, tol: number): Loop {
  if (pts.length < 3) {
    return pts.slice();
  }
  const a = pts[0];
  const b = pts[pts.length - 1];
  let worst = -1;
  let wi = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distToSeg(pts[i], a, b);
    if (d > worst) {
      worst = d;
      wi = i;
    }
  }
  if (worst <= tol) {
    return [a, b];
  }
  const l = simplifyDP(pts.slice(0, wi + 1), tol);
  const r = simplifyDP(pts.slice(wi), tol);
  return l.slice(0, -1).concat(r);
}

function polylineLength(line: Loop): number {
  let s = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    s += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  }
  return s;
}

/** A derived stroke centerline. `legs` is each leg's share of the length. */
export interface Centerline {
  points: Loop;
  stroke: number;
  width: number;
  legs: number[];
}

/**
 * Derives the centerline of a one-surface, hole-free outline: a raster
 * skeleton (Guo-Hall thinning), reduced to its longest path, simplified and
 * extended to just inside the stroke ends. Returns null when the glyph is
 * not one open stroke.
 */
export function deriveCenterline(loops: Loop[]): Centerline | null {
  const surfaces = groupSurfaces(loops);
  if (surfaces.length !== 1 || surfaces[0].holes.length) {
    return null;
  }
  const b = bbox(loops);
  const st = SKEL_STEP;
  const pad = 2;
  const W = Math.ceil((b[2] - b[0]) / st) + 2 * pad;
  const H = Math.ceil((b[3] - b[1]) / st) + 2 * pad;
  const x0 = b[0] - pad * st;
  const y0 = b[1] - pad * st;
  const cellCenter = (x: number, y: number): Point => [
    x0 + (x + 0.5) * st,
    y0 + (y + 0.5) * st,
  ];
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (inInk(cellCenter(x, y), loops)) {
        g[y * W + x] = 1;
      }
    }
  }
  // Guo-Hall thinning keeps the 2-pixel diagonals that Zhang-Suen erodes.
  // Cells hold 0 or 1, so bitwise OR is the logical OR as a count.
  let changed = true;
  const del: number[] = [];
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let yy = 1; yy < H - 1; yy++) {
        for (let xx = 1; xx < W - 1; xx++) {
          const i = yy * W + xx;
          if (!g[i]) {
            continue;
          }
          const p2 = g[i - W];
          const p3 = g[i - W + 1];
          const p4 = g[i + 1];
          const p5 = g[i + W + 1];
          const p6 = g[i + W];
          const p7 = g[i + W - 1];
          const p8 = g[i - 1];
          const p9 = g[i - W - 1];
          const C =
            (p2 ? 0 : p3 | p4) +
            (p4 ? 0 : p5 | p6) +
            (p6 ? 0 : p7 | p8) +
            (p8 ? 0 : p9 | p2);
          const N1 = (p9 | p2) + (p3 | p4) + (p5 | p6) + (p7 | p8);
          const N2 = (p2 | p3) + (p4 | p5) + (p6 | p7) + (p8 | p9);
          const N = Math.min(N1, N2);
          const M =
            pass === 0
              ? p8 === 1 && (p6 === 1 || p7 === 1 || p9 === 0)
              : p4 === 1 && (p2 === 1 || p3 === 1 || p5 === 0);
          if (C !== 1 || N < 2 || N > 3 || M) {
            continue;
          }
          del.push(i);
        }
      }
      if (del.length) {
        changed = true;
        for (const j of del) {
          g[j] = 0;
        }
      }
    }
  }
  // Longest path: two breadth-first sweeps over the 8-connected skeleton.
  const nodes: number[] = [];
  for (let j = 0; j < W * H; j++) {
    if (g[j]) {
      nodes.push(j);
    }
  }
  if (nodes.length < 4) {
    return null;
  }
  const OFF = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1];
  const sweep = (from: number): {far: number; prev: Int32Array} => {
    const dist = new Int32Array(W * H).fill(-1);
    const prev = new Int32Array(W * H).fill(-1);
    const q = [from];
    let far = from;
    dist[from] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      if (dist[c] > dist[far]) {
        far = c;
      }
      for (const o of OFF) {
        const d = c + o;
        if (g[d] && dist[d] < 0) {
          dist[d] = dist[c] + 1;
          prev[d] = c;
          q.push(d);
        }
      }
    }
    return {far, prev};
  };
  const a = sweep(nodes[0]).far;
  const s2 = sweep(a);
  const path: Loop = [];
  for (let c = s2.far; c >= 0; c = s2.prev[c]) {
    path.push(cellCenter(c % W, Math.floor(c / W)));
  }
  const line = simplifyDP(path, SKEL_SIMPLIFY);
  if (line.length < 2) {
    return null;
  }
  // The stroke half width is the median inset of the skeleton.
  const insets = path.map(p => distToBoundary(p, loops)).sort((u, v) => u - v);
  const half = insets[insets.length >> 1];
  // Butt or square ends fork the skeleton toward their corners. Drop an end
  // leg shorter than the stroke, so that the line ends on the arm's axis.
  const legLen = (i: number, j: number): number =>
    Math.hypot(line[j][0] - line[i][0], line[j][1] - line[i][1]);
  while (line.length > 2 && legLen(0, 1) < 2 * half) {
    line.shift();
  }
  while (
    line.length > 2 &&
    legLen(line.length - 2, line.length - 1) < 2 * half
  ) {
    line.pop();
  }
  // Thinning stops short of the stroke ends. Extend each end along its
  // direction to the boundary, then pull back inside by half a radius.
  const extend = (end: Point, prevPt: Point): Point => {
    let dx = end[0] - prevPt[0];
    let dy = end[1] - prevPt[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    let t = 0;
    while (
      t < 6 &&
      inInk([end[0] + (t + 0.05) * dx, end[1] + (t + 0.05) * dy], loops)
    ) {
      t += 0.05;
    }
    t = Math.max(0, t - half * 0.5);
    return [end[0] + t * dx, end[1] + t * dy];
  };
  line[0] = extend(line[0], line[1]);
  line[line.length - 1] = extend(line[line.length - 1], line[line.length - 2]);
  // Draw from the shorter end leg to the longer one (short arm first).
  const n2 = line.length;
  if (legLen(0, 1) > legLen(n2 - 2, n2 - 1)) {
    line.reverse();
  }
  // The mask is at least the stroke plus 1 unit wide, and wide enough that
  // every ink point (miter corners too) is within half a width of the line.
  let cover = 0;
  for (let yy = 0; yy < H; yy++) {
    for (let xx = 0; xx < W; xx++) {
      const pt = cellCenter(xx, yy);
      if (inInk(pt, loops)) {
        cover = Math.max(cover, distToPolyline(pt, line));
      }
    }
  }
  for (const l of loops) {
    for (const p of l) {
      cover = Math.max(cover, distToPolyline(p, line));
    }
  }
  // A branched glyph (x, arrow) has far ink much further from the line than
  // a stroke's half width. It is not one stroke.
  if (2 * cover > 1.6 * 2 * half + 1) {
    return null;
  }
  const total = polylineLength(line);
  const legs: number[] = [];
  for (let m = 0; m + 1 < line.length; m++) {
    legs.push(legLen(m, m + 1) / total);
  }
  return {
    points: line,
    stroke: 2 * half,
    width: Math.max(2 * half + 1, 2 * cover + 2 * st),
    legs,
  };
}

/** Check draw-on geometry. `centerline` is null when the check wipes instead. */
export interface CheckGeometry {
  ink: string;
  wash: string;
  centerline: string | null;
  points: Loop | null;
  /** Share of the draw time for the short arm. */
  firstLeg: number;
  maskWidth: number;
  bbox: Box;
}

interface CenterlineInfo {
  points: Loop | null;
  stroke?: number;
  width: number | null;
  legs: number[] | null;
}

/**
 * Builds the check. A given path data string is the centerline, `false`
 * forces the wipe, and otherwise the centerline comes from the outline.
 */
function buildCheck(
  loops: Loop[],
  centerline: string | false | undefined,
): CheckGeometry {
  let info: CenterlineInfo | null = null;
  let d: string | null = null;
  if (typeof centerline === 'string') {
    const pts = parseD(centerline.replace(/[Zz]/g, ''))[0] || null;
    d = centerline;
    info = {points: null, width: null, legs: null};
    if (pts) {
      info.points = pts;
      const tl = polylineLength(pts);
      info.legs = [
        Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / tl,
      ];
    }
  } else if (centerline !== false) {
    info = deriveCenterline(loops);
  }
  if (info && info.points && !d) {
    d = 'M' + info.points.map(p => fmt(p[0]) + ' ' + fmt(p[1])).join('L');
  }
  const stroke = info && info.stroke ? info.stroke : 2;
  return {
    ink: loopsToD(loops),
    wash: loopsToD(groupSurfaces(loops).flatMap(x => x.holes)),
    centerline: info ? d : null,
    points: info ? info.points : null,
    firstLeg: info && info.legs ? info.legs[0] : 0.35,
    maskWidth: info && info.width ? info.width : stroke + 1,
    bbox: bbox(loops),
  };
}

/** Point-compatible play and pause path data, or the reason it fell back. */
export type PlayPauseGeometry =
  | {
      fallback?: undefined;
      a: string;
      b: string;
      aWash: string;
      bWash: string;
      aLoops: Loop[];
      bLoops: Loop[];
      cut: number;
    }
  | {fallback: 'structure' | 'pairing'};

/**
 * Cuts play at the gap between the pause bars and pairs each half with one
 * bar through the animator's alignment, so frames 0 and 1 have the same
 * point counts and no part fuses or splits.
 */
function buildPlayPause(
  animator: FrameAnimator,
  playLoops: Loop[],
  pauseLoops: Loop[],
): PlayPauseGeometry {
  const play = groupSurfaces(playLoops);
  const pause = groupSurfaces(pauseLoops);
  if (play.length !== 1 || pause.length !== 2) {
    return {fallback: 'structure'};
  }
  pause.sort((a, b) => centroid(a.outer)[0] - centroid(b.outer)[0]);
  const cut = (bbox([pause[0].outer])[2] + bbox([pause[1].outer])[0]) / 2;
  const halves = [true, false].map(left => ({
    outer: clipX(play[0].outer, cut, left),
    holes: play[0].holes
      .map(h => clipX(h, cut, left))
      .filter(h => h.length > 2 && area(h) > 0.01),
  }));
  const a: Loop[] = [];
  const b: Loop[] = [];
  const aWash: Loop[] = [];
  const bWash: Loop[] = [];
  for (let i = 0; i < 2; i++) {
    const plan = animator.prepareMorph(
      {surfaces: [halves[i]]},
      {surfaces: [pause[i]]},
    );
    const f0 = animator.frameAt(plan, 0);
    const f1 = animator.frameAt(plan, 1);
    if (
      !plan.sameSignature ||
      f0.surfaces.length !== 1 ||
      f1.surfaces.length !== 1
    ) {
      return {fallback: 'pairing'};
    }
    const s0 = f0.surfaces[0];
    const s1 = f1.surfaces[0];
    a.push(s0.outer);
    b.push(s1.outer);
    for (const h of s0.holes) {
      a.push(h);
      aWash.push(h);
    }
    for (const h of s1.holes) {
      b.push(h);
      bWash.push(h);
    }
  }
  return {
    a: loopsToD(a),
    b: loopsToD(b),
    aWash: loopsToD(aWash),
    bWash: loopsToD(bWash),
    aLoops: a,
    bLoops: b,
    cut,
  };
}

/** One menu bar and its rigid move into the close X (null: it fades). */
export interface MenuBar {
  d: string;
  center: Point;
  to: {dx: number; dy: number; rot: number} | null;
}

/**
 * Menu to close: the outer bars rotate 45 degrees about their own centers
 * and move to the icon center. The middle bar fades. The bars stay rigid.
 */
function buildMenu(loops: Loop[]): MenuBar[] | null {
  const s = groupSurfaces(loops);
  if (s.length !== 3) {
    return null;
  }
  s.sort((a, b) => centroid(a.outer)[1] - centroid(b.outer)[1]);
  return s.map((x, i) => {
    const bb = bbox([x.outer]);
    const c: Point = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
    return {
      d: loopsToD([x.outer, ...x.holes]),
      center: c,
      // 12 is the center of the 24-unit grid.
      to:
        i === 1
          ? null
          : {dx: 12 - c[0], dy: 12 - c[1], rot: i === 0 ? 45 : -45},
    };
  });
}

/** One outline-to-filled frame at progress `u`. */
export interface FillFrame {
  u: number;
  loops: Loop[];
  holes: Loop[];
  d: string;
  wash: string;
}

/**
 * Outline-to-filled frames. Each hole shrinks about its centroid with scale
 * sqrt(1 - u), so the hole area is (1 - u) and the fill grows linearly.
 */
export function fillFrames(loops: Loop[], stops: number): FillFrame[] {
  const s = groupSurfaces(loops);
  const frames: FillFrame[] = [];
  for (let k = 0; k < stops; k++) {
    const u = k / (stops - 1);
    const sc = Math.sqrt(1 - u);
    const out: Loop[] = [];
    const holes: Loop[] = [];
    for (const x of s) {
      out.push(x.outer);
      for (const h of x.holes) {
        // At u = 1 the hole keeps its point count but has zero area.
        const hh = scaleAbout(h, centroid(h), Math.max(sc, 0));
        out.push(hh);
        holes.push(hh);
      }
    }
    frames.push({
      u,
      loops: out,
      holes,
      d: loopsToD(out),
      wash: loopsToD(holes),
    });
  }
  return frames;
}

/** Options for {@link buildAnimations}. */
export interface BuildAnimationsOptions<I extends FrameIcon = FrameIcon> {
  renderer: FrameRenderer<I>;
  /** Default: this package's animator. */
  animator?: FrameAnimator;
  model: {icons: Record<string, I | undefined>};
  theme?: FrameTheme;
  /** Icon name per animation key, for renamed glyph sets. */
  names?: Partial<Record<AnimationKey, string>>;
  /** Check centerline by icon name or by `check`: path data, or `false` to wipe. */
  centerlines?: Record<string, string | false>;
}

/** Geometry for each animation. A missing icon gives null and a `missing` entry. */
export interface FrameAnimations {
  missing: string[];
  bell: BellGeometry | null;
  check: CheckGeometry | null;
  playPause: PlayPauseGeometry | null;
  menu: MenuBar[] | null;
  heart: FillFrame[] | null;
  progress: {d: string} | null;
}

/** Builds the geometry of every animation for one theme. */
export function buildAnimations<I extends FrameIcon>(
  opts: BuildAnimationsOptions<I>,
): FrameAnimations {
  const {renderer, model} = opts;
  const animator = opts.animator ?? {prepareMorph, frameAt};
  const theme = opts.theme || {};
  const names: Record<AnimationKey, string> = {...DEFAULT_NAMES, ...opts.names};
  const given = opts.centerlines || {};
  const icon = (key: AnimationKey): I | null => {
    const ic = model.icons[names[key]];
    return ic && ic.variants && ic.variants.outline ? ic : null;
  };
  const loopsOf = (key: AnimationKey): Loop[] | null => {
    const ic = icon(key);
    return ic ? renderLoops(renderer, ic, theme) : null;
  };
  const bell = loopsOf('bell');
  const check = loopsOf('check');
  const play = loopsOf('play');
  const pause = loopsOf('pause');
  const menu = loopsOf('menu');
  const heart = loopsOf('heart');
  const prog = loopsOf('progress');
  const line =
    given[names.check] !== undefined ? given[names.check] : given.check;
  const missing: string[] = [];
  for (const k of Object.keys(DEFAULT_NAMES) as AnimationKey[]) {
    if (!icon(k)) {
      missing.push(k + ' (' + names[k] + ')');
    }
  }
  return {
    missing,
    bell: bell && buildBell(bell),
    check: check && buildCheck(check, line),
    playPause: play && pause ? buildPlayPause(animator, play, pause) : null,
    menu: menu && buildMenu(menu),
    heart: heart && fillFrames(heart, HEART_STOPS),
    progress: prog && {d: loopsToD(prog)},
  };
}

/** Animation CSS shared by every instance. */
export const BASE_CSS = [
  '.tai-anim path,.tai-anim g{transform-box:view-box}',
  '.tai-rm{display:none}',
  '@property --tai-p{syntax:"<number>";inherits:true;initial-value:0}',
  '.tai-progress svg.tai-anim .tai-fill{-webkit-mask:conic-gradient(currentColor calc(var(--tai-p)*1turn),transparent 0);mask:conic-gradient(currentColor calc(var(--tai-p)*1turn),transparent 0)}',
  '.tai-progress{--tai-p:var(--tai-value,0);transition:--tai-p .6s cubic-bezier(.4,0,.2,1)}',
  '@media (prefers-reduced-motion: reduce){.tai-anim{display:none}.tai-rm{display:block}.tai-progress{transition:none}}',
].join('\n');
