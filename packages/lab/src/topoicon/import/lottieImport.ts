// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lottieImport.ts
 * @input A Lottie animation (parsed JSON) and compile options
 * @output Exports compile, controls, pauseOffscreen, sample and pathD
 * @position Internal to Lab; converts Lottie icon animations to SVG plus native CSS
 *
 * Compiles a Lottie animation to static SVG markup and CSS @keyframes, so the
 * browser animates the icon with no player and no per-frame script. Path
 * morphs never animate the CSS `d` property: they become precomputed frames
 * that CSS steps through. Unsupported features are reported with a handling
 * note.
 */

import {escapeXml} from '../format/svgEscape';

/** A cubic-bezier handle of a keyframe. */
export interface LottieEase {
  x: number | number[];
  y: number | number[];
}

/** One keyframe of an animated property. */
export interface LottieKeyframe {
  t: number;
  s?: unknown;
  e?: unknown;
  h?: number;
  o?: LottieEase;
  i?: LottieEase;
}

/** A property: static when `a` is not 1, else `k` holds keyframes. */
export interface LottieProp {
  a?: number;
  k?: unknown;
  /** An expression. */
  x?: unknown;
  [key: string]: unknown;
}

/** A bezier path: vertices and the in and out tangents, relative. */
export interface LottiePath {
  c?: boolean;
  v: number[][];
  i: number[][];
  o: number[][];
}

/** Transform properties of a layer or a group. */
export interface LottieTransform {
  a?: LottieProp;
  p?: LottieProp;
  s?: LottieProp;
  r?: LottieProp;
  o?: LottieProp;
  sk?: LottieProp;
}

/** A shape item (`ty`: gr, sh, el, rc, fl, st, tm, tr ...). */
export interface LottieShape extends LottieTransform {
  ty: string;
  nm?: string;
  it?: LottieShape[];
  ks?: LottieProp;
  c?: LottieProp;
  w?: LottieProp;
  e?: LottieProp;
  lc?: number;
  lj?: number;
  /** Miter limit of a stroke. */
  ml?: number;
  /** Trim mode: 1 at once, 2 one after another. */
  m?: number;
  bm?: number;
  hd?: boolean;
  /** Path direction (3 is reversed) on a shape; the dash list on a stroke. */
  d?: unknown;
  [key: string]: unknown;
}

/** A layer. Only shape layers (`ty` 4) compile. */
export interface LottieLayer {
  ty?: number;
  nm?: string;
  ind?: number;
  parent?: number;
  ip?: number;
  op?: number;
  ddd?: number;
  hasMask?: boolean;
  masksProperties?: unknown[];
  tt?: number;
  tm?: unknown;
  ks?: LottieTransform;
  shapes?: LottieShape[];
  hd?: boolean;
  ef?: unknown[];
  bm?: number;
  ao?: number;
  st?: number;
  sr?: number;
  sy?: unknown[];
  td?: number;
  [key: string]: unknown;
}

/** A Lottie animation. */
export interface LottieAnimation {
  nm?: string;
  fr?: number;
  ip?: number;
  op?: number;
  w?: number;
  h?: number;
  layers?: LottieLayer[];
  assets?: Array<{p?: string; [key: string]: unknown}>;
  [key: string]: unknown;
}

type AnimatedProp = LottieProp & {a: 1; k: LottieKeyframe[]};

// Helpers

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function isAnim(p: LottieProp | undefined): p is AnimatedProp {
  return !!p && p.a === 1 && Array.isArray(p.k);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** The first number of a scalar or a vector value. */
function first(v: unknown): number {
  return Number(Array.isArray(v) ? v[0] : v);
}

/** A scalar or a vector value as a number list. */
function numbers(v: unknown): number[] {
  return (Array.isArray(v) ? v : [v]).map(Number);
}

function valueAt0(p: LottieProp | undefined, dflt: unknown): unknown {
  if (!p) {
    return dflt;
  }
  if (isAnim(p)) {
    return p.k[0].s;
  }
  return p.k === undefined ? dflt : p.k;
}

function isPath(v: unknown): v is LottiePath {
  return (
    isRecord(v) &&
    Array.isArray(v.v) &&
    Array.isArray(v.i) &&
    Array.isArray(v.o)
  );
}

/** The path of a shape value, which is a path or a one-path list. */
function pathOf(v: unknown): LottiePath {
  const p = Array.isArray(v) ? v[0] : v;
  if (!isPath(p)) {
    throw new TypeError('expected a Lottie path');
  }
  return p;
}

/** `cubic-bezier(x1, y1, x2, y2)` at time x (Newton steps, then a clamp). */
function bezierY(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
): number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const xt = ((ax * t + bx) * t + cx) * t - x;
    const d = (3 * ax * t + 2 * bx) * t + cx;
    if (Math.abs(xt) < 1e-6) {
      break;
    }
    if (Math.abs(d) < 1e-6) {
      break;
    }
    t -= xt / d;
  }
  t = Math.max(0, Math.min(1, t));
  return ((ay * t + by) * t + cy) * t;
}

function easing(kf: Partial<LottieKeyframe>): string {
  if (kf.h === 1) {
    return 'step-end';
  }
  const o = kf.o || {x: 0, y: 0};
  const i = kf.i || {x: 1, y: 1};
  return (
    'cubic-bezier(' +
    r3(first(o.x)) +
    ',' +
    r3(first(o.y)) +
    ',' +
    r3(first(i.x)) +
    ',' +
    r3(first(i.y)) +
    ')'
  );
}

function lerp(a: unknown, b: unknown, y: number): unknown {
  if (typeof a === 'number') {
    return a + (Number(b) - a) * y;
  }
  if (Array.isArray(a)) {
    return a.map((v: unknown, i) =>
      lerp(v, Array.isArray(b) ? b[i] : undefined, y),
    );
  }
  if (isRecord(a) && a.v) {
    const pb = isRecord(b) ? b : {};
    return {
      c: a.c,
      v: lerp(a.v, pb.v, y),
      i: lerp(a.i, pb.i, y),
      o: lerp(a.o, pb.o, y),
    };
  }
  return a;
}

/** Value of a property at frame `t`: a number, a vector or a path list. */
export function sample(p: LottieProp | undefined, t: number): unknown {
  if (!p) {
    throw new TypeError('missing Lottie property');
  }
  if (!isAnim(p)) {
    return p.k;
  }
  const k = p.k;
  if (t <= k[0].t) {
    return k[0].s;
  }
  for (let n = 0; n < k.length - 1; n++) {
    const a = k[n];
    const b = k[n + 1];
    // On a key, the value is the key's own value (also after a hold).
    if (t === b.t && b.s !== undefined) {
      return b.s;
    }
    if (t < b.t) {
      const end = a.e !== undefined ? a.e : b.s;
      if (a.h === 1 || end === undefined) {
        return a.s;
      }
      const x = (t - a.t) / Math.max(b.t - a.t, 1e-9);
      const o = a.o || {x: 0, y: 0};
      const i = a.i || {x: 1, y: 1};
      const y = bezierY(first(o.x), first(o.y), first(i.x), first(i.y), x);
      return lerp(a.s, end, y);
    }
  }
  const last = k[k.length - 1];
  return last.s !== undefined ? last.s : k[k.length - 2].e || k[k.length - 2].s;
}

// Geometry

/** SVG path data of a Lottie bezier path. */
export function pathD(sh: LottiePath): string {
  const {v, i, o} = sh;
  const n = v.length;
  if (!n) {
    return '';
  }
  let d = 'M' + r3(v[0][0]) + ' ' + r3(v[0][1]);
  const seg = (a: number, b: number): string => {
    const c1 = [v[a][0] + o[a][0], v[a][1] + o[a][1]];
    const c2 = [v[b][0] + i[b][0], v[b][1] + i[b][1]];
    if (!o[a][0] && !o[a][1] && !i[b][0] && !i[b][1]) {
      return 'L' + r3(v[b][0]) + ' ' + r3(v[b][1]);
    }
    return (
      'C' +
      r3(c1[0]) +
      ' ' +
      r3(c1[1]) +
      ' ' +
      r3(c2[0]) +
      ' ' +
      r3(c2[1]) +
      ' ' +
      r3(v[b][0]) +
      ' ' +
      r3(v[b][1])
    );
  };
  for (let k = 1; k < n; k++) {
    d += seg(k - 1, k);
  }
  if (sh.c) {
    d += seg(n - 1, 0) + 'Z';
  }
  return d;
}

/**
 * An ellipse as Lottie draws it: it starts at the top and runs clockwise, or
 * counter-clockwise when the direction is reversed (`d` 3). Trim paths
 * depend on this start point and direction.
 */
function ellipseD(pos: unknown, size: unknown, reversed = false): string {
  const p = numbers(pos);
  const s = numbers(size);
  const cx = p[0];
  const cy = p[1];
  const rx = s[0] / 2;
  const ry = s[1] / 2;
  const arc = ' 0 1 ' + (reversed ? '0 ' : '1 ');
  return (
    'M' +
    r3(cx) +
    ' ' +
    r3(cy - ry) +
    'A' +
    r3(rx) +
    ' ' +
    r3(ry) +
    arc +
    r3(cx) +
    ' ' +
    r3(cy + ry) +
    'A' +
    r3(rx) +
    ' ' +
    r3(ry) +
    arc +
    r3(cx) +
    ' ' +
    r3(cy - ry) +
    'Z'
  );
}

/**
 * A rectangle as Lottie draws it: it starts at the top-right corner (below
 * the corner arc when rounded) and runs clockwise, or counter-clockwise when
 * the direction is reversed (`d` 3).
 */
function rectD(
  pos: unknown,
  size: unknown,
  radius: unknown,
  reversed = false,
): string {
  const p = numbers(pos);
  const s = numbers(size);
  const x0 = p[0] - s[0] / 2;
  const y0 = p[1] - s[1] / 2;
  const x1 = x0 + s[0];
  const y1 = y0 + s[1];
  const r = Math.max(0, Math.min(Number(radius) || 0, s[0] / 2, s[1] / 2));
  // Corner points in clockwise order from the top-right corner. Each corner
  // has the point where its arc starts and the point where it ends.
  const corners: Array<[number[], number[]]> = [
    [
      [x1 - r, y0],
      [x1, y0 + r],
    ],
    [
      [x1, y1 - r],
      [x1 - r, y1],
    ],
    [
      [x0 + r, y1],
      [x0, y1 - r],
    ],
    [
      [x0, y0 + r],
      [x0 + r, y0],
    ],
  ];
  const pt = (q: number[]): string => r3(q[0]) + ' ' + r3(q[1]);
  const arc = (q: number[]): string =>
    r
      ? 'A' + r3(r) + ' ' + r3(r) + ' 0 0 ' + (reversed ? '0 ' : '1 ') + pt(q)
      : '';
  if (!reversed) {
    let d = 'M' + pt(corners[0][1]);
    for (const n of [1, 2, 3, 0]) {
      d += 'L' + pt(corners[n][0]) + arc(corners[n][1]);
    }
    return d + 'Z';
  }
  let d = 'M' + pt(corners[0][0]);
  for (const n of [3, 2, 1, 0]) {
    d += 'L' + pt(corners[n][1]) + arc(corners[n][0]);
  }
  return d + 'Z';
}

/**
 * A copy of a layer with each keyframe time in composition time. A layer
 * keyframe at layer time `t` plays at `st + t * sr`.
 */
function retimeLayer(layer: LottieLayer): LottieLayer {
  const start = Number(layer.st) || 0;
  const stretch = layer.sr === undefined ? 1 : Number(layer.sr);
  if (start === 0 && stretch === 1) {
    return layer;
  }
  const retime = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(retime);
    }
    if (!isRecord(value)) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      out[key] = retime(value[key]);
    }
    if (isAnim(value as LottieProp)) {
      out.k = (value.k as LottieKeyframe[]).map(kf =>
        isRecord(kf) && typeof kf.t === 'number'
          ? {...(retime(kf) as LottieKeyframe), t: start + kf.t * stretch}
          : kf,
      );
    }
    return out;
  };
  return {
    ...layer,
    ks: layer.ks ? (retime(layer.ks) as LottieTransform) : layer.ks,
    shapes: layer.shapes
      ? (retime(layer.shapes) as LottieShape[])
      : layer.shapes,
  };
}

/**
 * The position properties of a transform. A position with separate
 * dimensions (`s: true`) has its own x and y properties.
 */
function positionProps(tr: LottieTransform): Array<LottieProp | undefined> {
  const p = tr.p;
  if (p && p.s === true && isRecord(p.x) && isRecord(p.y)) {
    return [p.x as LottieProp, p.y as LottieProp];
  }
  return [p];
}

/** The animated properties of a transform, for keyframe times. */
function transformProps(tr: LottieTransform): Array<LottieProp | undefined> {
  return [tr.a, ...positionProps(tr), tr.s, tr.r].filter(Boolean);
}

function positionAt(tr: LottieTransform, t: number): number[] {
  const props = positionProps(tr);
  if (props.length === 2) {
    return [first(sample(props[0], t)), first(sample(props[1], t))];
  }
  return numbers(tr.p ? sample(tr.p, t) : [0, 0]);
}

function transformCSS(tr: LottieTransform, t: number): string {
  const a = numbers(tr.a ? sample(tr.a, t) : [0, 0]);
  const p = positionAt(tr, t);
  const s = numbers(tr.s ? sample(tr.s, t) : [100, 100]);
  const r = tr.r ? sample(tr.r, t) : 0;
  // Always the same function list, so that keyframes interpolate each
  // number. A missing rotate() makes the browser interpolate matrices.
  return (
    'translate(' +
    r3(p[0]) +
    'px,' +
    r3(p[1] || 0) +
    'px) rotate(' +
    r3(first(r)) +
    'deg) scale(' +
    r3(s[0] / 100) +
    ',' +
    r3((s[1] === undefined ? s[0] : s[1]) / 100) +
    ') translate(' +
    r3(-a[0]) +
    'px,' +
    r3(-(a[1] || 0)) +
    'px)'
  );
}

// Compiler

/** Options for {@link compile}. */
export interface CompileOptions {
  /** Class name stem; default the animation name. */
  name?: string;
  /** Frame for the static SVG and for reduced motion; default the in point. */
  rest?: number;
  /** Rendered width and height in pixels; default 24. */
  size?: number;
  /** Accessible label. Without it the icon is decorative. */
  title?: string;
}

/** A feature that does not compile, and what happens to it. */
export interface UnsupportedFeature {
  feature: string;
  where: string;
  handling: string;
}

/** What the compiler did. */
export interface CompileReport {
  name: string;
  frames: number;
  fps: number;
  duration_s: number;
  supported: string[];
  unsupported: UnsupportedFeature[];
  tracks: number;
  morphTracks: number;
}

/** A path morph as CSS flipbook frames: one path per frame from t0 to t1. */
export interface MorphTrack {
  pid: string;
  t0: number;
  t1: number;
  frames: string[];
}

/** The compiled animation. */
export interface CompileResult {
  svg: string;
  css: string;
  morphs: MorphTrack[];
  report: CompileReport;
  /** Duration in seconds. */
  duration: number;
}

/** Layer keys the compiler reads, or that do not change the drawing. */
const LAYER_KEYS = new Set([
  'ty',
  'nm',
  'mn',
  'ind',
  'parent',
  'ip',
  'op',
  'st',
  'sr',
  'ks',
  'ao',
  'ddd',
  'hd',
  'bm',
  'cl',
  'ln',
  'tg',
  'ct',
  'hasMask',
  'masksProperties',
  'tt',
  'tp',
  'td',
  'ef',
  'sy',
  'shapes',
  'refId',
  'w',
  'h',
  'tm',
]);

/** Shape item keys the compiler reads, or that do not change the drawing. */
const SHAPE_KEYS = new Set([
  'ty',
  'nm',
  'mn',
  'hd',
  'ix',
  'ind',
  'cix',
  'bm',
  'np',
  'ln',
  'cl',
  'd',
  'it',
  'ks',
  'p',
  's',
  'r',
  'c',
  'o',
  'w',
  'lc',
  'lj',
  'ml',
  'ml2',
  'e',
  'm',
  'g',
  't',
  'h',
  'a',
  'sk',
  'sa',
  'fillEnabled',
]);

/** Transform keys of a layer (`ks`) the compiler reads or reports. */
const TRANSFORM_KEYS = new Set([
  'a',
  'p',
  's',
  'r',
  'o',
  'sk',
  'sa',
  'rx',
  'ry',
  'rz',
  'or',
  'ty',
  'nm',
]);

/** Lottie layer types that never compile, by type number. */
const LAYER_KINDS: Record<number, string> = {
  1: 'solid layer',
  6: 'audio layer',
  13: 'camera layer',
};

const LINE_CAPS = ['butt', 'butt', 'round', 'square'];
const LINE_JOINS = ['miter', 'miter', 'round', 'bevel'];

/** Keeps file values out of markup. */
function positiveNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Compiles a Lottie animation to SVG markup at the rest frame plus CSS:
 * transforms, opacity, trim paths (as stroke-dasharray and offset), colour
 * roles as custom properties, and a reduced-motion rule that holds the
 * rest frame.
 */
export function compile(
  json: LottieAnimation,
  options?: CompileOptions,
): CompileResult {
  const o = options || {};
  const name = (o.name || json.nm || 'anim').replace(/[^A-Za-z0-9_-]/g, '');
  const cls = 'tl-' + name;
  const fr = json.fr || 30;
  const ip = json.ip || 0;
  const op = json.op || ip + 1;
  const dur = (op - ip) / fr;
  const rest = o.rest === undefined ? ip : o.rest;
  const report: CompileReport = {
    name,
    frames: op - ip,
    fps: fr,
    duration_s: r3(dur),
    supported: [],
    unsupported: [],
    tracks: 0,
    morphTracks: 0,
  };
  const css: string[] = [];
  const keyframes: string[] = [];
  const morphs: MorphTrack[] = [];
  const colors: string[] = [];
  let uid = 0;
  const flag = (feature: string, where: string, handling: string): void => {
    report.unsupported.push({feature, where, handling});
  };
  const pct = (t: number): string =>
    r3(Math.max(0, Math.min(100, ((t - ip) / (op - ip)) * 100))) + '%';

  function hasExpr(obj: unknown): boolean {
    if (!isRecord(obj)) {
      return false;
    }
    if (typeof obj.x === 'string') {
      return true;
    }
    for (const k in obj) {
      const v = obj[k];
      if (v && typeof v === 'object' && hasExpr(v)) {
        return true;
      }
    }
    return false;
  }

  /** Reports keys of a Lottie object that the compiler does not know. */
  function flagUnknownKeys(
    obj: Record<string, unknown>,
    known: ReadonlySet<string>,
    where: string,
  ): void {
    for (const key of Object.keys(obj)) {
      if (!known.has(key) && obj[key] !== undefined && obj[key] !== null) {
        flag('property ' + key, where, 'not compiled');
      }
    }
  }

  /** True when a property has a non-zero value at any time. */
  function nonZero(p: LottieProp | undefined): boolean {
    if (!p) {
      return false;
    }
    if (isAnim(p)) {
      return p.k.some(kf => numbers(kf.s ?? 0).some(v => v !== 0));
    }
    return numbers(p.k ?? 0).some(v => v !== 0);
  }

  /**
   * Reports motion paths: position keys whose spatial tangents leave the
   * straight line between two keys. Tangents along that line move the
   * layer straight, as compiled.
   */
  function flagMotionPath(tr: LottieTransform, where: string): void {
    const p = tr.p;
    if (!isAnim(p)) {
      return;
    }
    const keys = p.k as Array<LottieKeyframe & {to?: unknown; ti?: unknown}>;
    const offLine = (
      from: number[],
      to: number[],
      tangent: unknown,
    ): boolean => {
      if (tangent === undefined) {
        return false;
      }
      const t = numbers(tangent);
      const dx = (to[0] ?? 0) - (from[0] ?? 0);
      const dy = (to[1] ?? 0) - (from[1] ?? 0);
      const cross = dx * (t[1] ?? 0) - dy * (t[0] ?? 0);
      const scale = Math.hypot(dx, dy) * Math.hypot(t[0] ?? 0, t[1] ?? 0);
      return scale > 0
        ? Math.abs(cross) / scale > 0.01
        : Math.hypot(t[0] ?? 0, t[1] ?? 0) > 0.01;
    };
    for (let n = 0; n + 1 < keys.length; n++) {
      const key = keys[n];
      if (key.h) {
        continue;
      }
      const from = numbers(key.s ?? [0, 0]);
      const to = numbers(key.e ?? keys[n + 1].s ?? from);
      if (offLine(from, to, key.to) || offLine(from, to, key.ti)) {
        flag('motion path', where, 'moves in straight lines between keys');
        return;
      }
    }
  }

  function colorRole(c: unknown): string {
    const key = numbers(c)
      .slice(0, 3)
      .map(v => Math.round(v * 255))
      .join(',');
    let idx = colors.indexOf(key);
    if (idx < 0) {
      colors.push(key);
      idx = colors.length - 1;
    }
    return idx === 0
      ? 'var(--icon-ink, currentColor)'
      : 'var(--icon-secondary, var(--icon-ink, currentColor))';
  }

  /** Keyframes for one CSS property from one or more Lottie properties. */
  function animate(
    props: Array<LottieProp | undefined>,
    valueAt: (t: number) => string,
    where: string,
  ): string | null {
    const times = new Map<number, Partial<LottieKeyframe>>();
    for (const p of props) {
      if (isAnim(p)) {
        for (const kf of p.k) {
          times.set(kf.t, kf);
        }
      }
    }
    let ts = [...times.keys()].sort((a, b) => a - b);
    if (!ts.length) {
      return null;
    }
    // Keys outside the in/out range are clipped to the range, with the
    // exact value at the boundary. The eased curve inside stays.
    if (ts[ts.length - 1] > op) {
      ts = ts.filter(t => t < op).concat([op]);
      if (!times.has(op)) {
        times.set(op, {});
      }
    }
    if (ts[0] < ip) {
      ts = [ip].concat(ts.filter(t => t > ip));
      if (!times.has(ip)) {
        times.set(ip, {});
      }
    }
    report.tracks++;
    const kname = cls + '-' + uid++;
    const body = ts.map(t => {
      const kf = times.get(t) ?? {};
      return (
        pct(t) +
        '{' +
        valueAt(t) +
        (kf.o || kf.h ? ';animation-timing-function:' + easing(kf) : '') +
        '}'
      );
    });
    // Hold the first and last values. Without explicit 0% and 100% the
    // browser interpolates toward the element's own (rest) value.
    if (ts[0] > ip) {
      body.unshift('0%{' + valueAt(ts[0]) + '}');
    }
    if (ts[ts.length - 1] < op) {
      body.push('100%{' + valueAt(ts[ts.length - 1]) + '}');
    }
    const animated = props.filter(isAnim).length;
    if (animated > 1) {
      report.supported.push(
        'merged ' +
          animated +
          ' tracks at ' +
          where +
          ' (shared keyframe times; easing of the track that owns each key)',
      );
    }
    keyframes.push('@keyframes ' + kname + '{' + body.join('') + '}');
    return kname;
  }

  function animationRule(names: Array<string | null>): string {
    const list = names.filter((n): n is string => !!n);
    if (!list.length) {
      return '';
    }
    return (
      'animation:' +
      list
        .map(
          n =>
            n +
            ' var(--icon-anim-duration,' +
            r3(dur) +
            's) linear var(--icon-anim-iterations,1) both',
        )
        .join(',') +
      ';'
    );
  }

  function opacityOf(p: LottieProp, t: number): number {
    return r3(first(sample(p, t)) / 100);
  }

  /** Path morph: precomputed frames for a CSS flipbook. */
  function morphTrack(ks: AnimatedProp, pid: string): MorphTrack {
    const t0 = ks.k[0].t;
    const t1 = ks.k[ks.k.length - 1].t;
    const frames: string[] = [];
    for (let t = t0; t <= t1 + 1e-9; t += 1) {
      frames.push(pathD(pathOf(sample(ks, t))));
    }
    return {pid, t0, t1, frames};
  }

  /** A group: collects geometry, then paints it with the group's fill and stroke. */
  function shapeGroup(
    items: LottieShape[],
    where: string,
    depth: number,
  ): string {
    const geo: Array<{
      kind: 'sh' | 'el' | 'rc' | 'gr';
      it: LottieShape;
      where: string;
    }> = [];
    const paints: LottieShape[] = [];
    // The loop callback assigns these. The cast stops narrowing to `null`.
    let trim = null as LottieShape | null;
    let tr = null as LottieShape | null;
    let out = '';
    items.forEach((it, n) => {
      const w = where + '/' + (it.nm || it.ty + n);
      if (hasExpr(it)) {
        flag(
          'expression',
          w,
          'bake the expression to keyframes in After Effects (Bodymovin: "Convert expressions to keyframes")',
        );
      }
      if (it.hd) {
        flag('hidden shape', w, 'skipped');
        return;
      }
      flagUnknownKeys(it, SHAPE_KEYS, w);
      if (it.bm) {
        flag('blend mode', w, 'not compiled: draws as normal');
      }
      switch (it.ty) {
        case 'sh':
        case 'el':
        case 'rc':
        case 'gr':
          geo.push({kind: it.ty, it, where: w});
          break;
        case 'fl':
          paints.push(it);
          break;
        case 'st':
          if (Array.isArray(it.d) && it.d.length) {
            flag('stroke dashes', w, 'not compiled: draws a solid stroke');
          }
          paints.push(it);
          break;
        case 'tm':
          if (it.m === 2) {
            flag(
              'individual trim',
              w,
              'trims every path at once, not one after another',
            );
          }
          trim = it;
          break;
        case 'tr':
          flagMotionPath(it, w);
          tr = it;
          break;
        case 'mm':
          flag(
            'merge paths',
            w,
            'flatten in the source (merge paths have no CSS equivalent)',
          );
          break;
        case 'rp':
          flag('repeater', w, 'expand the copies in the source');
          break;
        case 'rd':
          flag('round corners', w, 'bake the rounded path in the source');
          break;
        case 'gf':
        case 'gs':
          flag('gradient', w, 'flattened to its first stop colour');
          if (it.ty === 'gs' && Array.isArray(it.d) && it.d.length) {
            flag('stroke dashes', w, 'not compiled: draws a solid stroke');
          }
          paints.push(it);
          break;
        default:
          flag('shape ' + it.ty, w, 'skipped');
      }
    });
    const gId = 'g' + uid++;
    const gAnim: Array<string | null> = [];
    const groupTr: LottieShape | null = tr;
    if (groupTr) {
      if (groupTr.sk && valueAt0(groupTr.sk, 0)) {
        flag(
          'skew',
          where,
          'not compiled (CSS skew differs from After Effects skew axis)',
        );
      }
      const trProps = transformProps(groupTr);
      gAnim.push(
        animate(trProps, t => 'transform:' + transformCSS(groupTr, t), where),
      );
      const opacity = groupTr.o;
      if (opacity) {
        gAnim.push(
          animate([opacity], t => 'opacity:' + opacityOf(opacity, t), where),
        );
      }
      css.push(
        '.' +
          cls +
          ' .' +
          gId +
          '{transform-box:view-box;transform-origin:0 0;transform:' +
          transformCSS(groupTr, rest) +
          (opacity ? ';opacity:' + opacityOf(opacity, rest) : '') +
          ';' +
          animationRule(gAnim) +
          '}',
      );
    }
    const groupTrim: LottieShape | null = trim;
    out += '<g class="' + gId + '">';
    for (const gi of geo) {
      if (gi.kind === 'gr') {
        out += shapeGroup(gi.it.it || [], gi.where, depth + 1);
        continue;
      }
      const it = gi.it;
      let d: string;
      const pid = 'p' + uid++;
      const pAnim: Array<string | null> = [];
      let attrs = '';
      let styles: string[] = [];
      if (gi.kind === 'sh') {
        const ks = it.ks;
        if (isAnim(ks)) {
          report.morphTracks++;
          d = pathD(pathOf(sample(ks, rest)));
          morphs.push(morphTrack(ks, pid));
        } else {
          const k = ks ? ks.k : undefined;
          const firstPath: unknown = Array.isArray(k) ? k[0] : k;
          d = pathD(pathOf(firstPath || k));
        }
      } else if (gi.kind === 'el') {
        if (isAnim(it.p) || isAnim(it.s)) {
          flag('animated ellipse size', gi.where, 'compiled as its rest frame');
        }
        d = ellipseD(
          valueAt0(it.p, [0, 0]),
          valueAt0(it.s, [0, 0]),
          it.d === 3,
        );
      } else {
        if (isAnim(it.p) || isAnim(it.s) || isAnim(it.r)) {
          flag('animated rectangle', gi.where, 'compiled as its rest frame');
        }
        d = rectD(
          valueAt0(it.p, [0, 0]),
          valueAt0(it.s, [0, 0]),
          valueAt0(it.r, 0),
          it.d === 3,
        );
      }
      for (const pt of paints) {
        let c = valueAt0(pt.c, [0, 0, 0, 1]);
        if (pt.ty === 'gf' || pt.ty === 'gs') {
          c = [0, 0, 0, 1];
        }
        const role = colorRole(c);
        const op0 = Number(valueAt0(pt.o, 100)) / 100;
        // Colours are CSS properties: presentation attributes cannot hold var().
        if (pt.ty === 'fl' || pt.ty === 'gf') {
          styles = styles.filter(x => x !== 'fill:none');
          styles.push(
            'fill:' + role + (op0 !== 1 ? ';fill-opacity:' + r3(op0) : ''),
          );
          // On a fill, `r` is the fill rule: 2 is even-odd; 1 and unset are nonzero.
          if ((pt.r as unknown) === 2) {
            styles.push('fill-rule:evenodd');
          }
        } else {
          const w0 = Number(valueAt0(pt.w, 1));
          if (!styles.some(x => /^fill:/.test(x))) {
            styles.push('fill:none');
          }
          styles.push(
            'stroke:' +
              role +
              ';stroke-width:calc(' +
              r3(w0) +
              'px * var(--icon-stroke-scale, 1))' +
              ';stroke-linecap:' +
              LINE_CAPS[pt.lc || 2] +
              ';stroke-linejoin:' +
              LINE_JOINS[pt.lj || 2] +
              (typeof pt.ml === 'number' && pt.ml > 0
                ? ';stroke-miterlimit:' + r3(pt.ml)
                : ''),
          );
          if (isAnim(pt.w)) {
            flag(
              'animated stroke width',
              gi.where,
              'compiled as its rest width (weight follows the theme instead)',
            );
          }
        }
        if (isAnim(pt.c)) {
          flag(
            'animated colour',
            gi.where,
            'colour roles are theme tokens; the rest colour role is used',
          );
        }
        const paintOpacity = pt.o;
        if (isAnim(paintOpacity)) {
          const prop = pt.ty === 'fl' ? 'fill-opacity' : 'stroke-opacity';
          pAnim.push(
            animate(
              [paintOpacity],
              t => prop + ':' + opacityOf(paintOpacity, t),
              gi.where,
            ),
          );
        }
      }
      if (!paints.length) {
        styles.push('fill:var(--icon-ink, currentColor)');
      }
      if (styles.length) {
        attrs += ' style="' + styles.join(';') + '"';
      }
      if (groupTrim) {
        const trimShape = groupTrim;
        const trimCap =
          paints
            .filter(pt => pt.ty === 'st')
            .map(pt => LINE_CAPS[pt.lc || 2])[0] || 'round';
        // Trim paths: pathLength 100, the dash is the visible part, the offset is the start.
        attrs += ' pathLength="100"';
        const vis = (t: number): string => {
          const s = first(sample(trimShape.s, t));
          const e = first(sample(trimShape.e, t));
          const off = trimShape.o
            ? (first(sample(trimShape.o, t)) / 360) * 100
            : 0;
          const a0 = Math.min(s, e);
          const len = Math.abs(e - s);
          // A zero-length dash still draws its round caps as a dot, so such
          // a key uses butt caps (stroke-linecap switches discretely).
          return (
            'stroke-dasharray:' +
            r3(len) +
            ' ' +
            r3(100.01 - len) +
            ';stroke-dashoffset:' +
            r3(-(a0 + off)) +
            (len < 0.05 ? ';stroke-linecap:butt' : ';stroke-linecap:' + trimCap)
          );
        };
        pAnim.push(
          animate(
            [trimShape.s, trimShape.e, trimShape.o].filter(Boolean),
            vis,
            gi.where,
          ),
        );
        css.push('.' + cls + ' .' + pid + '{' + vis(rest) + '}');
        report.supported.push('trim paths at ' + gi.where);
      }
      if (pAnim.filter(Boolean).length) {
        css.push('.' + cls + ' .' + pid + '{' + animationRule(pAnim) + '}');
      }
      out += '<path class="' + pid + '" d="' + d + '"' + attrs + '/>';
    }
    return out + '</g>';
  }

  // Keyframe times of a layer are in its own time. Move them to the
  // composition's time: start time plus layer time times the stretch.
  const timed = (json.layers || []).map(retimeLayer);
  // Lottie lists the top layer first.
  const layers = timed.slice().reverse();
  const byInd = new Map<number, LottieLayer>();
  for (const layer of timed) {
    if (layer.ind !== undefined) {
      byInd.set(layer.ind, layer);
    }
  }
  if (
    (json.assets || []).some(a => a.p && /^data:image|\.png|\.jpg/.test(a.p))
  ) {
    flag(
      'image assets',
      'assets',
      'rejected: an icon animation must be vector',
    );
  }
  let body = '';
  layers.forEach((layer, n) => {
    const where = 'layer ' + (layer.nm || layer.ind || n);
    if (layer.ty === 2) {
      flag('image layer', where, 'rejected');
      return;
    }
    if (layer.ty === 0) {
      flag(
        'precomp',
        where,
        'rejected beyond depth 0: flatten the precomp in the source',
      );
      return;
    }
    if (layer.ty === 5) {
      flag('text layer', where, 'rejected: convert text to shapes');
      return;
    }
    // A null layer acts only through parenting.
    if (layer.ty === 3) {
      return;
    }
    if (layer.ty !== 4) {
      flag(
        LAYER_KINDS[layer.ty ?? -1] || 'layer type ' + layer.ty,
        where,
        'skipped: only shape layers compile',
      );
      return;
    }
    if (layer.hd) {
      flag('hidden layer', where, 'skipped');
      return;
    }
    if (Array.isArray(layer.ef) && layer.ef.length) {
      flag('layer effects', where, 'not compiled: bake them into the shapes');
    }
    if (layer.bm) {
      flag('blend mode', where, 'not compiled: draws as normal');
    }
    flagUnknownKeys(layer, LAYER_KEYS, where);
    if (layer.ks) {
      flagUnknownKeys(
        layer.ks as Record<string, unknown>,
        TRANSFORM_KEYS,
        where + ' transform',
      );
      flagMotionPath(layer.ks, where);
      if (nonZero(layer.ks.sk)) {
        flag('layer skew', where, 'not compiled');
      }
    }
    if (layer.ao) {
      flag('auto-orient', where, 'not compiled: the layer keeps its rotation');
    }
    if (Array.isArray(layer.sy) && layer.sy.length) {
      flag('layer styles', where, 'not compiled');
    }
    if (layer.td) {
      flag('matte source', where, 'drawn as a normal layer');
    }
    if (layer.ddd) {
      flag('3D layer', where, 'flattened to 2D');
    }
    if (layer.hasMask || (layer.masksProperties || []).length) {
      flag('mask', where, 'rejected: bake the mask into the shapes');
    }
    if (layer.tt) {
      flag('track matte', where, 'rejected: bake the matte into the shapes');
    }
    if (layer.tm) {
      flag('time remap', where, 'rejected: bake the remap into keyframes');
    }
    if (hasExpr(layer.ks)) {
      flag(
        'expression',
        where,
        'bake the expression to keyframes in After Effects',
      );
    }
    const lid = 'l' + uid++;
    const lAnim: Array<string | null> = [];
    const ks = layer.ks || {};
    lAnim.push(
      animate(
        transformProps(ks),
        t => 'transform:' + transformCSS(ks, t),
        where,
      ),
    );
    const opacity = ks.o;
    if (opacity) {
      lAnim.push(
        animate([opacity], t => 'opacity:' + opacityOf(opacity, t), where),
      );
    }
    // In and out points: the layer is visible only between them.
    if ((layer.ip || 0) > ip || (layer.op || op) < op) {
      report.tracks++;
      const vn = cls + '-' + uid++;
      keyframes.push(
        '@keyframes ' +
          vn +
          '{0%{visibility:hidden}' +
          pct(layer.ip || 0) +
          '{visibility:visible}' +
          pct(layer.op || op) +
          '{visibility:hidden}}',
      );
      lAnim.push(vn);
    }
    css.push(
      '.' +
        cls +
        ' .' +
        lid +
        '{transform-box:view-box;transform-origin:0 0;transform:' +
        transformCSS(ks, rest) +
        (opacity ? ';opacity:' + opacityOf(opacity, rest) : '') +
        ';' +
        animationRule(lAnim) +
        '}',
    );
    let inner =
      '<g class="' +
      lid +
      '">' +
      shapeGroup(layer.shapes || [], where, 0) +
      '</g>';
    const parent =
      layer.parent !== undefined ? byInd.get(layer.parent) : undefined;
    if (parent) {
      const pidL = 'l' + uid++;
      const pks = parent.ks || {};
      if (parent.parent !== undefined) {
        flag('nested parenting', where, 'only one parent level is compiled');
      }
      const pAn = animate(
        transformProps(pks),
        t => 'transform:' + transformCSS(pks, t),
        where + ' parent',
      );
      css.push(
        '.' +
          cls +
          ' .' +
          pidL +
          '{transform-box:view-box;transform-origin:0 0;transform:' +
          transformCSS(pks, rest) +
          ';' +
          animationRule([pAn]) +
          '}',
      );
      inner = '<g class="' + pidL + '">' + inner + '</g>';
    }
    body += inner;
  });

  // Morph flipbooks: each precomputed frame is a path, and CSS shows one at a time.
  for (const m of morphs) {
    const n = m.frames.length;
    const fb = m.pid + 'f';
    const kname = cls + '-' + uid++;
    // One keyframes rule steps a custom property through the frame index.
    keyframes.push(
      '@keyframes ' +
        kname +
        '{0%{--f:0}' +
        pct(m.t0) +
        '{--f:0}' +
        pct(m.t1) +
        '{--f:' +
        (n - 1) +
        '}100%{--f:' +
        (n - 1) +
        '}}',
    );
    css.push('@property --f{syntax:"<integer>";inherits:true;initial-value:0}');
    css.push('.' + cls + ' .' + fb + '{' + animationRule([kname]) + '}');
    const frames = m.frames
      .map(
        (d, k) =>
          '<path d="' +
          d +
          '" style="opacity:clamp(0, 1 - max(var(--f) - ' +
          k +
          ', ' +
          k +
          ' - var(--f)), 1)"/>',
      )
      .join('');
    // The original path stays for reduced motion and as the rest frame.
    body = body.replace(
      new RegExp('(<path class="' + m.pid + '"[^>]*?)(/>)'),
      (_all, head: string) => {
        const paint = head.replace(/^<path class="[^"]*" d="[^"]*"/, '');
        return (
          '<g class="' +
          fb +
          ' tl-morph"' +
          paint.replace(/ pathLength="100"/, '') +
          '>' +
          frames +
          '</g>' +
          '<g style="display:var(--tl-rest, none)">' +
          head +
          '/></g>'
        );
      },
    );
  }

  css.push(
    '@media (prefers-reduced-motion: reduce){.' +
      cls +
      ' *{animation:none!important}.' +
      cls +
      '{--tl-rest:inline}.' +
      cls +
      ' .tl-morph{display:none}}',
  );
  const W = positiveNumber(json.w, 24);
  const H = positiveNumber(json.h, 24);
  // Accessibility: one labelled element (role img and title), or hidden when decorative.
  const size = positiveNumber(o.size, 24);
  const a11y = o.title
    ? ' role="img" aria-label="' +
      escapeXml(o.title) +
      '"><title>' +
      escapeXml(o.title) +
      '</title'
    : ' aria-hidden="true" focusable="false"';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" class="' +
    cls +
    '" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" width="' +
    size +
    '" height="' +
    size +
    '"' +
    a11y +
    '>' +
    body +
    '</svg>';
  const style = keyframes
    .concat(css.filter((x, i, a) => a.indexOf(x) === i))
    .join('\n');
  return {svg, css: style, morphs, report, duration: dur};
}

// Runtime

/** Imperative controls over the CSS animations of an element. */
export interface LottieControls {
  play: () => void;
  pause: () => void;
  seek: (ms: number) => void;
  speed: (rate: number) => void;
  /** Reverses from the current time, so a toggle can interrupt itself. */
  reverse: () => void;
  /** Plays from one time to another, in milliseconds. */
  segment: (fromMs: number, toMs: number) => void;
  finished: () => Promise<Animation[]>;
}

/**
 * Imperative controls through the Web Animations API (no player). The
 * controls own the one timer that ends a segment. Every other control
 * cancels it, and `speed` moves it to the new rate.
 */
export function controls(el: Element): LottieControls {
  const anims = (): Animation[] =>
    typeof el.getAnimations === 'function'
      ? el.getAnimations({subtree: true})
      : [];
  let segmentEnd: number | null = null;
  let segmentDirection = 1;
  let segmentTimer: ReturnType<typeof setTimeout> | undefined;

  function cancelSegment(): void {
    clearTimeout(segmentTimer);
    segmentTimer = undefined;
    segmentEnd = null;
  }

  /** Ends the segment when the animations reach its end at their rate. */
  function scheduleSegmentEnd(): void {
    clearTimeout(segmentTimer);
    segmentTimer = undefined;
    const end = segmentEnd;
    const lead = anims()[0];
    if (end === null || !lead) {
      segmentEnd = null;
      return;
    }
    const rate = Math.abs(lead.playbackRate);
    if (!rate) {
      // At speed 0 nothing moves; the next speed() schedules the end.
      return;
    }
    const now = typeof lead.currentTime === 'number' ? lead.currentTime : end;
    segmentTimer = setTimeout(
      () => {
        segmentTimer = undefined;
        segmentEnd = null;
        for (const a of anims()) {
          a.pause();
          a.currentTime = end;
        }
      },
      Math.abs(end - now) / rate,
    );
  }

  return {
    play: () => {
      cancelSegment();
      anims().forEach(a => a.play());
    },
    pause: () => {
      cancelSegment();
      anims().forEach(a => a.pause());
    },
    seek: ms => {
      cancelSegment();
      anims().forEach(a => {
        a.currentTime = ms;
      });
    },
    speed: r => {
      // During a segment the rate keeps the segment's direction.
      const rate = segmentEnd === null ? r : segmentDirection * Math.abs(r);
      anims().forEach(a => {
        a.playbackRate = rate;
      });
      scheduleSegmentEnd();
    },
    reverse: () => {
      cancelSegment();
      anims().forEach(a => a.reverse());
    },
    segment: (fromMs, toMs) => {
      segmentDirection = toMs >= fromMs ? 1 : -1;
      segmentEnd = toMs;
      for (const a of anims()) {
        a.currentTime = fromMs;
        a.playbackRate = segmentDirection * Math.abs(a.playbackRate || 1);
        a.play();
      }
      scheduleSegmentEnd();
    },
    finished: () => Promise.all(anims().map(a => a.finished)),
  };
}

/**
 * Pauses the CSS animations of an off-screen icon, so a long feed of
 * animated icons does not keep the main thread or the compositor busy.
 */
export function pauseOffscreen(el: Element): {disconnect: () => void} {
  if (typeof IntersectionObserver !== 'function') {
    return {disconnect: () => {}};
  }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const state = e.isIntersecting ? '' : 'paused';
      e.target.querySelectorAll('*').forEach(n => {
        if ('style' in n) {
          (n as Element & ElementCSSInlineStyle).style.animationPlayState =
            state;
        }
      });
    }
  });
  io.observe(el);
  return io;
}
