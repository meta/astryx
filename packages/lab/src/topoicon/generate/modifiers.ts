// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modifiers.ts
 * @input An icon, a renderer, a modifier name, and size and weight options
 * @output Exports render, composeOnSVG, MODIFIERS, MARGIN and the geometry helpers
 * @position Internal to Lab; generated modifier variants over topoicon glyphs
 *
 * A modifier adds a standard mark (slash, badge, plus, minus, check, x or a
 * level fill) to a base icon. An SVG mask cuts a knockout gap of one stroke
 * around the mark, so the base master stays unchanged. Marks are pixel-fit
 * at the target size and keep a margin inside the 24-unit frame.
 */

import {
  cellsToRects,
  knockedInk,
  roundCutCells,
  slivers,
} from './modifierRaster';
import type {Rect} from './modifierRaster';
import {svgOpen} from './emit';
import {parse as parsePath, pointAt} from './modulate';
import {escapeXml} from '../format/svgEscape';
import type {IconColors, Loop, Point} from '../format/types';

const GRID = 24;
const DEFAULT_STROKE = 2;
/** Points per curve or arc when path data flattens to loops. */
const CURVE_STEPS = 8;

/** The modifier names. */
export const MODIFIERS = [
  'slash',
  'badge',
  'plus',
  'minus',
  'check',
  'x',
  'level',
] as const;

export type ModifierName = (typeof MODIFIERS)[number];

/** A loop at most this many strokes wide is small detail (a dot). */
const SMALL_DETAIL_STROKES = 2;
/** Float noise in a width, in units. */
const DETAIL_EPS = 1e-6;
/** A loop with at least this share of its points in a knockout is covered. */
const COVER_FRACTION = 0.5;
/** Default margin of a mark to the frame, in units. */
const DEFAULT_MARGIN = 1;
/**
 * A disc badge leaves the bottom-right corner only when its knockout there
 * cuts at least DISC_MOVE_SHARE of the ink, and another corner cuts less
 * than DISC_CORNER_RATIO of that. Both values fit 35 drawn badges.
 */
const DISC_MOVE_SHARE = 0.4;
const DISC_CORNER_RATIO = 0.25;
/** A slash flips when its cut removes this many times more ink (fit to 58 drawn slashes). */
const FLIP_RATIO = 2.4;
/** Leftover pieces smaller than this (square px) are specks. */
const MIN_FRAGMENT_PX2 = 0.25;
/** Performance cap on the rectangles of sliver removal. */
const MAX_SLIVER_RECTS = 256;

/** The default margin of a mark to the frame, in units. */
export const MARGIN = DEFAULT_MARGIN;

interface MaskIdCounter {
  next: number;
}

function isMaskIdCounter(value: unknown): value is MaskIdCounter {
  return isRecord(value) && typeof value.next === 'number';
}

/**
 * The value under `key` in this JavaScript realm, created on first use. A
 * value that `accepts` rejects stays in place, and this copy keeps its own.
 * Core has the same helper, but no package entry exposes it to Lab, and this
 * library imports nothing from Core.
 */
function realmValue<T>(
  key: symbol,
  create: () => T,
  accepts: (value: unknown) => value is T,
): T {
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  if (Object.hasOwn(realm, key)) {
    const existing = realm[key];
    return accepts(existing) ? existing : create();
  }
  const value = create();
  realm[key] = value;
  return value;
}

/**
 * Mask ids must be unique in a document. Every copy of this module in the
 * page, such as a swizzled copy and the package, shares one counter.
 */
const maskIds = realmValue(
  Symbol.for('@astryxdesign/lab/topoicon/mask-ids/v1'),
  (): MaskIdCounter => ({next: 0}),
  isMaskIdCounter,
);

function nextMaskId(prefix: string | undefined): string {
  maskIds.next += 1;
  return (prefix || 'topo-mod') + '-' + maskIds.next;
}

type DiscCorner = 'br' | 'tr' | 'bl' | 'tl';

/** A request for a human decision, or a note about an automatic change. */
export interface ModifierFlag {
  code: string;
  by?: number;
  arm?: number;
  loop?: number;
  gap?: number;
  rects?: number;
  count?: number;
  corner?: DiscCorner;
}

interface MarkCommon {
  gap: number;
  margin?: number;
  flags: ModifierFlag[];
  /** Rectangles also knocked out (slivers and cut-end rounding). */
  extra?: Rect[];
}

/** A stroke mark: a slash or an overlay glyph. */
export interface StrokeGeometry extends MarkCommon {
  kind: 'strokes';
  strokes: Point[][];
  /** The slash on the other diagonal. */
  alt?: Point[][];
  direction?: 'tl-br' | 'tr-bl';
  width: number;
  knockoutWidth: number;
  cap: 'round';
  centre?: [number, number];
  arm?: number;
}

/** A dot badge. */
export interface DotGeometry extends MarkCommon {
  kind: 'dot';
  cx: number;
  cy: number;
  r: number;
  knockoutR: number;
}

/** A filled disc in a corner with the mark knocked out of it. */
export interface DiscGeometry extends MarkCommon {
  kind: 'disc';
  cx: number;
  cy: number;
  r: number;
  knockoutR: number;
  width: number;
  cap: 'round';
  arm: number;
  strokes: Point[][];
}

/** A level fill inside the icon's largest hole. */
export interface LevelGeometry {
  kind: 'level';
  rect: Rect;
  rx: number;
  gap: number;
}

export type MarkGeometry = StrokeGeometry | DotGeometry | DiscGeometry;

/** Colours for a modifier render. */
export interface ModifierColors extends IconColors {
  badge?: string;
  levelTrack?: string;
}

/** Options that shape the mark geometry. */
export interface GeometryOptions {
  margin?: number;
  /** Inset of the slash cap centre from the frame, in units. Default 2. */
  slashInset?: number;
  badgeRadius?: number;
  overlayStyle?: string;
  discRadius?: number;
  discMarkStroke?: number;
  overlayArm?: number;
  slashDirection?: 'auto' | 'tl-br' | 'tr-bl';
  discCorner?: DiscCorner;
  /** Loops that decide the slash direction and disc corner. */
  directionLoops?: Loop[];
  minFragmentPx2?: number;
  /** Radius (units) for the convex corners a cut leaves. 0 is a straight cut. */
  cutRadius?: number;
  idPrefix?: string;
  _slashDir?: 'tl-br' | 'tr-bl';
  _discCorner?: DiscCorner;
}

/** What {@link IconRenderer.renderIcon} returns, as this module reads it. */
export interface RenderedIcon {
  svg: string;
  variant: string;
  delta?: number | null;
  /** The small-size growth the renderer applied after the weight. */
  liveArea?: {matrix: number[] | null} | null;
  /** The containment move the renderer applied last. */
  containment?: {matrix: number[] | null} | null;
}

/** A renderer, such as the renderer module itself. */
export interface IconRenderer {
  renderIcon(options: {
    variant?: string;
    icon: object;
    weight?: number;
    size?: number;
    colors?: ModifierColors;
    title?: string;
  }): RenderedIcon;
}

/** Options for {@link render}. */
export interface RenderOptions extends GeometryOptions {
  renderer: IconRenderer;
  /** One icon of a model: `{variants}` or a variants map. */
  icon: object;
  modifier: string;
  variant?: string;
  weight?: number;
  size?: number;
  colors?: ModifierColors;
  title?: string;
  /** Level fill, 0..1. Default 1. */
  level?: number;
}

/** Options for {@link composeOnSVG}. */
export interface ComposeOnSvgOptions extends GeometryOptions {
  modifier: string;
  /** The drawn SVG's ink markup. */
  inner: string;
  /** Its outlines as point loops. */
  loops: Loop[];
  size?: number;
  markStroke?: number;
  baseStroke?: number;
  colors?: ModifierColors;
  /** Accessible name. Without it the icon is decorative. */
  title?: string;
}

/** The result of a modifier render. */
export interface ModifierResult {
  modifier: string;
  stroke: number;
  baseStroke: number;
  size: number;
  flags: ModifierFlag[];
  base?: RenderedIcon;
  geometry: MarkGeometry | LevelGeometry | null;
  loops: Loop[];
  margin: number;
  bounds?: Rect;
  svg: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function round2(v: number): number {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

/**
 * Parses SVG path data to closed point loops. Line ends stay as points;
 * a curve or an arc flattens to CURVE_STEPS points. A subpath with fewer
 * than three points is dropped.
 */
export function loopsOfD(d: string): Loop[] {
  const out: Loop[] = [];
  let pts: Loop = [];
  const close = (): void => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (
      pts.length > 1 &&
      Math.abs(first[0] - last[0]) < 1e-9 &&
      Math.abs(first[1] - last[1]) < 1e-9
    ) {
      pts.pop();
    }
    if (pts.length >= 3) {
      out.push(pts);
    }
    pts = [];
  };
  for (const seg of parsePath(d)) {
    if (seg.kind === 'M' || seg.kind === 'Z') {
      close();
      if (seg.kind === 'M') {
        pts.push(seg.end);
      }
      continue;
    }
    // A segment after a close starts at the start of the closed subpath.
    if (!pts.length) {
      pts.push(seg.p0);
    }
    if (seg.kind === 'L') {
      pts.push(seg.end);
    } else {
      for (let j = 1; j <= CURVE_STEPS; j++) {
        pts.push(pointAt(seg, j / CURVE_STEPS));
      }
    }
  }
  close();
  return out;
}

function pathDataOf(svg: string): string[] {
  return (svg.match(/ d="([^"]+)"/g) ?? []).map(s => s.slice(4, -1));
}

function bbox(pts: readonly Point[]): Rect {
  const b: Rect = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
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
  return b;
}

function area(pts: Loop): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0],
    y = a[1] + t * dy - p[1];
  return Math.sqrt(x * x + y * y);
}

function distToStrokes(p: Point, strokes: readonly Point[][]): number {
  let best = Infinity;
  for (const line of strokes) {
    for (let i = 0; i + 1 < line.length; i++) {
      best = Math.min(best, distToSegment(p, line[i], line[i + 1]));
    }
  }
  return best;
}

/** Fits a stroke width to whole device pixels at `size` px. */
export function fitStrokeWidth(w: number, size: number): number {
  const px = size / GRID;
  return Math.max(1, Math.round(w * px)) / px;
}

/** Moves a stroke centre so that the stroke edges land on whole pixels. */
export function fitCentre(c: number, wFit: number, size: number): number {
  const px = size / GRID;
  const wpx = Math.round(wFit * px);
  const cpx = c * px;
  const snapped = wpx % 2 === 1 ? Math.floor(cpx) + 0.5 : Math.round(cpx);
  return snapped / px;
}

/** Overlay glyphs as polylines in a unit box centred on (0, 0), arm 1. */
const GLYPHS: Record<string, Point[][]> = {
  plus: [
    [
      [-1, 0],
      [1, 0],
    ],
    [
      [0, -1],
      [0, 1],
    ],
  ],
  minus: [
    [
      [-1, 0],
      [1, 0],
    ],
  ],
  x: [
    [
      [-0.8, -0.8],
      [0.8, 0.8],
    ],
    [
      [0.8, -0.8],
      [-0.8, 0.8],
    ],
  ],
  check: [
    [
      [-1, 0.05],
      [-0.3, 0.75],
      [1, -0.6],
    ],
  ],
};

function glyphOf(modifier: string): Point[][] | undefined {
  return Object.prototype.hasOwnProperty.call(GLYPHS, modifier)
    ? GLYPHS[modifier]
    : undefined;
}

/** The base stroke (unweighted) sets the knockout gap. */
function baseStrokeOf(critical: unknown): number {
  return isRecord(critical) && typeof critical.stroke_u === 'number'
    ? critical.stroke_u
    : DEFAULT_STROKE;
}

/** The mark stroke (weighted) matches the icon's visible weight. */
function markStrokeOf(base: RenderedIcon, critical: unknown): number {
  const delta = typeof base.delta === 'number' ? base.delta : 0;
  return baseStrokeOf(critical) + 2 * delta;
}

/** Clamps a gap to at least `g` and a whole number of pixels. */
export function fitGap(g: number, size: number): number {
  const px = size / GRID;
  return Math.max(1, Math.ceil(g * px - 1e-9)) / px;
}

function snapUp(v: number, size: number): number {
  const px = size / GRID;
  return Math.ceil(v * px - 1e-9) / px;
}

function snapDown(v: number, size: number): number {
  const px = size / GRID;
  return Math.floor(v * px + 1e-9) / px;
}

function lineSVG(
  strokes: readonly Point[][],
  width: number,
  attrs: string,
): string {
  return strokes
    .map(line => {
      const d = line
        .map((p, i) => (i ? 'L' : 'M') + round2(p[0]) + ' ' + round2(p[1]))
        .join('');
      return (
        '<path d="' +
        d +
        '" fill="none" stroke-width="' +
        round2(width) +
        '" ' +
        attrs +
        '/>'
      );
    })
    .join('');
}

function shiftStrokes(strokes: Point[][], by: number): Point[][] {
  return strokes.map(l => l.map((p): Point => [p[0] - by, p[1] - by]));
}

/**
 * Builds the geometry of one modifier in 24-unit coordinates, pixel-fit at
 * `size`. The visible mark stays inside [margin, 24 - margin] or is flagged.
 * Returns null for `level` and unknown names.
 */
export function geometry(
  modifier: string,
  markStroke: number,
  baseStroke: number,
  size: number,
  opts: GeometryOptions,
): MarkGeometry | null {
  const px = size / GRID;
  let margin = typeof opts.margin === 'number' ? opts.margin : DEFAULT_MARGIN;
  const w = fitStrokeWidth(markStroke, size);
  const gap = fitGap(baseStroke, size);
  const flags: ModifierFlag[] = [];
  const glyph = glyphOf(modifier);
  let g: MarkGeometry;
  if (modifier === 'slash') {
    // The bar runs corner to corner on a diagonal. The cap centre sits
    // `slashInset` from the frame; a heavy stroke moves the ends inward so
    // that the cap keeps the margin. Ends are on half pixels.
    const capReach = w / 2;
    const inset = typeof opts.slashInset === 'number' ? opts.slashInset : 2;
    const e =
      Math.ceil(Math.max(inset, margin + capReach) * px * 2 - 1e-9) / (px * 2);
    const tlbr: Point[][] = [
      [
        [e, e],
        [GRID - e, GRID - e],
      ],
    ];
    const trbl: Point[][] = [
      [
        [GRID - e, e],
        [e, GRID - e],
      ],
    ];
    const flipped = opts._slashDir === 'tr-bl';
    g = {
      kind: 'strokes',
      strokes: flipped ? trbl : tlbr,
      alt: flipped ? tlbr : trbl,
      direction: flipped ? 'tr-bl' : 'tl-br',
      width: w,
      gap,
      knockoutWidth: w + 2 * gap,
      cap: 'round',
      flags,
    };
  } else if (modifier === 'badge') {
    const rpx = Math.max(1, Math.round((opts.badgeRadius || 3) * px));
    const r = rpx / px;
    // Top-right corner, two units in from the frame, on whole pixels.
    const cx = GRID - 2 - r,
      cy = 2 + r;
    g = {kind: 'dot', cx, cy, r, gap, knockoutR: r + gap, flags};
  } else if (glyph && opts.overlayStyle === 'disc') {
    // A filled disc that touches the frame in a corner, with the mark
    // knocked out of it. Mark arm 0.65 R and mark stroke 0.29 R match
    // drawn badges.
    const R = Math.round((opts.discRadius || 6) * px) / px;
    const corner = opts._discCorner || 'br';
    const dcx = corner[1] === 'r' ? GRID - R : R,
      dcy = corner[0] === 'b' ? GRID - R : R;
    const armD = Math.round(0.65 * R * px * 2) / (px * 2);
    const wD = fitStrokeWidth(opts.discMarkStroke || 0.29 * R, size);
    g = {
      kind: 'disc',
      cx: dcx,
      cy: dcy,
      r: R,
      gap,
      knockoutR: R + gap,
      width: wD,
      cap: 'round',
      arm: armD,
      strokes: glyph.map(line =>
        line.map((p): Point => [dcx + p[0] * armD, dcy + p[1] * armD]),
      ),
      flags,
    };
    // The disc touches the frame by convention.
    margin = 0;
  } else if (glyph) {
    const armFit = Math.max(1, Math.round((opts.overlayArm || 3) * px)) / px;
    const make = (
      arm: number,
    ): StrokeGeometry & {centre: [number, number]; arm: number} => {
      const c = fitCentre(GRID - 2 - w / 2 - arm, w, size);
      return {
        kind: 'strokes',
        width: w,
        gap,
        knockoutWidth: w + 2 * gap,
        cap: 'round',
        centre: [c, c],
        arm,
        strokes: glyph.map(line =>
          line.map((p): Point => [c + p[0] * arm, c + p[1] * arm]),
        ),
        flags,
      };
    };
    let overlay = make(armFit);
    // Edge guard: shift inward by whole pixels, then shrink the arm.
    const over = markBounds(overlay)[2] - (GRID - margin);
    if (over > 1e-9) {
      const shift = snapUp(over, size);
      overlay.centre = [overlay.centre[0] - shift, overlay.centre[1] - shift];
      overlay.strokes = shiftStrokes(overlay.strokes, shift);
      flags.push({code: 'mark-moved-inward', by: round2(shift)});
    }
    while (
      markBounds(overlay)[0] < margin - 1e-9 &&
      overlay.arm - 1 / px >= 1 / px
    ) {
      overlay = make(overlay.arm - 1 / px);
      flags.push({code: 'mark-shrunk', arm: round2(overlay.arm)});
    }
    g = overlay;
  } else {
    return null;
  }
  const b = markBounds(g);
  g.margin = margin;
  if (
    b[0] < margin - 1e-9 ||
    b[1] < margin - 1e-9 ||
    b[2] > GRID - margin + 1e-9 ||
    b[3] > GRID - margin + 1e-9
  ) {
    flags.push({code: 'mark-does-not-fit'});
  }
  g.flags = flags;
  return g;
}

function requireGeometry(
  modifier: string,
  markStroke: number,
  baseStroke: number,
  size: number,
  opts: GeometryOptions,
): MarkGeometry {
  const g = geometry(modifier, markStroke, baseStroke, size, opts);
  if (!g) {
    throw new TypeError('modifier "' + modifier + '" has no mark geometry');
  }
  return g;
}

/** Returns the visible bounds of a mark, caps and dot included. */
export function markBounds(g: MarkGeometry): Rect {
  if (g.kind === 'dot' || g.kind === 'disc') {
    return [g.cx - g.r, g.cy - g.r, g.cx + g.r, g.cy + g.r];
  }
  const b = bbox(g.strokes.flat());
  const h = g.width / 2;
  return [b[0] - h, b[1] - h, b[2] + h, b[3] + h];
}

function flagsFor(
  modifier: string,
  g: MarkGeometry,
  loops: readonly Loop[],
  stroke: number,
): ModifierFlag[] {
  const flags: ModifierFlag[] = [];
  let inside: (p: Point) => boolean;
  if (g.kind === 'dot') {
    inside = p => Math.hypot(p[0] - g.cx, p[1] - g.cy) <= g.knockoutR;
  } else if (g.kind === 'strokes') {
    inside = p => distToStrokes(p, g.strokes) <= g.knockoutWidth / 2;
  } else {
    // A disc has no stroke knockout width, so no loop counts as covered.
    inside = () => false;
  }
  loops.forEach((loop, i) => {
    const hits = loop.filter(inside).length;
    if (!hits) {
      return;
    }
    const b = bbox(loop);
    const small =
      Math.min(b[2] - b[0], b[3] - b[1]) <=
      SMALL_DETAIL_STROKES * stroke + DETAIL_EPS;
    if (modifier === 'slash' && small) {
      flags.push({code: 'slash-crosses-small-detail', loop: i});
    } else if (g.kind !== 'strokes' || modifier !== 'slash') {
      if (hits / loop.length >= COVER_FRACTION) {
        flags.push({
          code:
            modifier === 'badge'
              ? 'badge-covers-feature'
              : 'overlay-covers-feature',
          loop: i,
        });
      }
    }
  });
  return flags;
}

function rectsSVG(rects: readonly Rect[]): string {
  return rects
    .map(
      r =>
        '<rect x="' +
        round2(r[0]) +
        '" y="' +
        round2(r[1]) +
        '" width="' +
        round2(r[2] - r[0]) +
        '" height="' +
        round2(r[3] - r[1]) +
        '" fill="black"/>',
    )
    .join('');
}

function splitSVG(svg: string): {open: string; inner: string} {
  const match = svg.match(/^<svg[^>]*>/);
  if (!match) {
    throw new TypeError('the renderer output is not an <svg> element');
  }
  const open = match[0];
  return {open, inner: svg.slice(open.length, svg.lastIndexOf('</svg>'))};
}

type Matrix = readonly number[];

/** The matrix that applies `first`, then `second`. */
function compose(first: Matrix, second: Matrix): number[] {
  return [
    second[0] * first[0] + second[2] * first[1],
    second[1] * first[0] + second[3] * first[1],
    second[0] * first[2] + second[2] * first[3],
    second[1] * first[2] + second[3] * first[3],
    second[0] * first[4] + second[2] * first[5] + second[4],
    second[1] * first[4] + second[3] * first[5] + second[5],
  ];
}

/** The bounds of a rectangle after a matrix. */
function mapRect(r: Rect, m: Matrix): Rect {
  return bbox(
    [
      [r[0], r[1]],
      [r[2], r[1]],
      [r[2], r[3]],
      [r[0], r[3]],
    ].map((p): Point => [
      m[0] * p[0] + m[2] * p[1] + m[4],
      m[1] * p[0] + m[3] * p[1] + m[5],
    ]),
  );
}

/** A rendered icon as the 24-unit frame that the marks use. */
interface DrawnIcon {
  open: string;
  title: string;
  inner: string;
  loops: Loop[];
  /** Maps master coordinates to the drawn ink in the frame. */
  matrix: number[];
  /** Frame units per unit of the drawn path data. */
  frame: number;
}

/**
 * Reads the drawn ink of a render. An exact master draws in its own units
 * (its viewBox), so its ink is scaled into the 24-unit frame. The matrix
 * repeats the live area and containment that the renderer applied after
 * the weight, so master geometry lands on the drawn ink.
 */
function drawnIcon(base: RenderedIcon): DrawnIcon {
  const parts = splitSVG(base.svg);
  let inner = parts.inner;
  let title = '';
  const tm = inner.match(/^<title>[\s\S]*?<\/title>/);
  if (tm) {
    title = tm[0];
    inner = inner.slice(title.length);
  }
  let loops = pathDataOf(inner).flatMap(loopsOfD);
  let open = parts.open;
  const vb = open.match(/viewBox="0 0 ([\d.]+) [\d.]+"/);
  const grid = vb ? Number(vb[1]) : GRID;
  const frame = grid > 0 ? GRID / grid : 1;
  if (frame !== 1) {
    open = open.replace(/viewBox="[^"]*"/, 'viewBox="0 0 24 24"');
    inner = '<g transform="scale(' + frame + ')">' + inner + '</g>';
    loops = loops.map(l => l.map((p): Point => [p[0] * frame, p[1] * frame]));
  }
  let matrix = [1, 0, 0, 1, 0, 0];
  for (const stage of [base.liveArea, base.containment]) {
    if (stage && stage.matrix) {
      matrix = compose(matrix, stage.matrix);
    }
  }
  matrix = compose(matrix, [frame, 0, 0, frame, 0, 0]);
  return {open, title, inner, loops, matrix, frame};
}

/** The largest hole of a master: the cavity a level fill uses. */
function largestHole(master: unknown): Loop | null {
  let cavity: Loop | null = null;
  const surfaces =
    isRecord(master) && Array.isArray(master.surfaces) ? master.surfaces : [];
  for (const sf of surfaces) {
    const holes =
      isRecord(sf) && Array.isArray(sf.holes) ? (sf.holes as Loop[]) : [];
    for (const h of holes) {
      if (!cavity || area(h) > area(cavity)) {
        cavity = h;
      }
    }
  }
  return cavity;
}

/**
 * Renders an icon with a modifier mark and its knockout.
 *
 * @example
 * ```
 * const out = render({renderer, icon, modifier: 'slash', weight: 0, size: 24});
 * out.svg;   // the <svg> string
 * out.flags; // requests for a human decision
 * ```
 */
export function render(options: RenderOptions): ModifierResult {
  let opts = options;
  const {renderer, modifier} = opts;
  if (!(MODIFIERS as readonly string[]).includes(modifier)) {
    throw new TypeError(
      'unknown modifier "' + modifier + '"; one of ' + MODIFIERS.join(', '),
    );
  }
  const size = opts.size || GRID;
  const colors = opts.colors ?? {};
  const ink = colors.ink || 'currentColor';
  const base = renderer.renderIcon({
    variant: opts.variant || 'outline',
    icon: opts.icon,
    weight: opts.weight || 0,
    size,
    colors,
    title: opts.title,
  });
  const iconVariants: unknown = (opts.icon as {variants?: unknown}).variants;
  const variants: Record<string, unknown> = isRecord(iconVariants)
    ? iconVariants
    : (opts.icon as Record<string, unknown>);
  const drawnVariant = variants[base.variant] || variants.outline;
  // A duotone coloring has no surfaces of its own: read its base master.
  const master =
    isRecord(drawnVariant) &&
    typeof drawnVariant.base === 'string' &&
    variants[drawnVariant.base]
      ? variants[drawnVariant.base]
      : drawnVariant;
  const critical = isRecord(master) ? master.critical : undefined;
  const drawn = drawnIcon(base);
  const {title, loops} = drawn;
  const baseInner = drawn.inner;
  // Strokes are master values in frame units.
  const baseStroke = baseStrokeOf(critical) * drawn.frame;
  const stroke = markStrokeOf(base, critical) * drawn.frame;
  const id = escapeXml(nextMaskId(opts.idPrefix));
  // The outline decides the slash direction for every style, so that
  // outline and filled agree.
  if (
    modifier === 'slash' &&
    base.variant !== 'outline' &&
    !opts.directionLoops &&
    variants.outline
  ) {
    const ob = renderer.renderIcon({
      variant: 'outline',
      icon: opts.icon,
      weight: opts.weight || 0,
      size,
    });
    opts = {...opts, directionLoops: drawnIcon(ob).loops};
  }
  const out: ModifierResult = {
    modifier,
    stroke,
    baseStroke,
    size,
    flags: [],
    base,
    geometry: null,
    loops,
    margin: opts.margin === undefined ? DEFAULT_MARGIN : opts.margin,
    svg: '',
  };

  if (modifier === 'level') {
    // The cavity is the master's largest hole, before the weight offset.
    const cavity = largestHole(master);
    if (!cavity) {
      throw new Error('level needs an icon with a hole (a cavity to fill)');
    }
    const cb = bbox(cavity);
    // The weighted cavity is the hole moved inward by the weight offset,
    // then moved like the drawn ink. The gap to the ink is the base stroke
    // on whole pixels. It shrinks by whole pixels (flagged) only when the
    // fill would be thinner than one mark stroke. Fill edges are on pixels.
    const delta = typeof base.delta === 'number' ? base.delta : 0;
    const pxl = size / GRID;
    const wc = mapRect(
      [cb[0] + delta, cb[1] + delta, cb[2] - delta, cb[3] - delta],
      drawn.matrix,
    );
    let gap = fitGap(baseStroke, size);
    const minFill = fitStrokeWidth(stroke, size);
    let fill: Rect;
    for (;;) {
      fill = [
        snapUp(wc[0] + gap, size),
        snapUp(wc[1] + gap, size),
        snapDown(wc[2] - gap, size),
        snapDown(wc[3] - gap, size),
      ];
      if (
        Math.min(fill[2] - fill[0], fill[3] - fill[1]) >= minFill - 1e-9 ||
        gap <= 1 / pxl + 1e-9
      ) {
        break;
      }
      gap -= 1 / pxl;
    }
    if (gap < baseStroke - 1e-9) {
      out.flags.push({code: 'level-gap-clamped', gap: round2(gap)});
    }
    if (fill[2] - fill[0] <= 0 || fill[3] - fill[1] <= 0) {
      throw new Error('level cavity has no room for a fill at this weight');
    }
    if (area(cavity) / ((cb[2] - cb[0]) * (cb[3] - cb[1])) < 0.8) {
      out.flags.push({code: 'level-cavity-not-rectangular'});
    }
    const lv = Math.max(
      0,
      Math.min(1, typeof opts.level === 'number' ? opts.level : 1),
    );
    const rx = Math.min(stroke / 2, (fill[3] - fill[1]) / 2);
    out.geometry = {kind: 'level', rect: fill, rx, gap};
    out.bounds = [fill[0], fill[1], fill[2], fill[3]];
    const rectAttrs =
      '<rect x="' +
      round2(fill[0]) +
      '" y="' +
      round2(fill[1]) +
      '" width="' +
      round2(fill[2] - fill[0]) +
      '" height="' +
      round2(fill[3] - fill[1]) +
      '" rx="' +
      round2(rx) +
      '" fill="';
    // The clip reads --icon-level from the page or a theme. The option value
    // is only the fallback, so an inherited value wins.
    const levelRect =
      rectAttrs +
      escapeXml(ink) +
      '" class="topo-level" style="clip-path: inset(0 ' +
      'calc((1 - clamp(0, var(--icon-level, ' +
      lv +
      '), 1)) * 100%) 0 0)"/>';
    // The optional track is the empty part of the level, without the clip.
    const track = colors.levelTrack
      ? rectAttrs + escapeXml(colors.levelTrack) + '"/>'
      : '';
    out.svg = drawn.open + title + baseInner + track + levelRect + '</svg>';
    return out;
  }

  return composeMark({
    modifier,
    opts,
    loops,
    stroke,
    baseStroke,
    size,
    open: drawn.open,
    title,
    baseInner,
    colors,
    ink,
    id,
    out,
  });
}

interface MarkContext {
  modifier: string;
  opts: GeometryOptions;
  loops: Loop[];
  stroke: number;
  baseStroke: number;
  size: number;
  open: string;
  title: string;
  baseInner: string;
  colors: ModifierColors;
  ink: string;
  id: string;
  out: ModifierResult;
}

/** Adds a mark and its knockout over base ink from any source. */
function composeMark(ctx: MarkContext): ModifierResult {
  const {
    modifier,
    opts,
    loops,
    stroke,
    baseStroke,
    size,
    colors,
    ink,
    id,
    out,
  } = ctx;
  let g = requireGeometry(modifier, stroke, baseStroke, size, opts);
  // The slash runs top-left to bottom-right unless that cut removes
  // FLIP_RATIO times more ink than the other diagonal: the slash then runs
  // across the glyph's main diagonal feature, not along it.
  if (
    modifier === 'slash' &&
    g.kind === 'strokes' &&
    g.alt &&
    (opts.slashDirection || 'auto') !== 'tl-br'
  ) {
    const other: StrokeGeometry = {...g, strokes: g.alt};
    const dl = opts.directionLoops || loops;
    const flip =
      opts.slashDirection === 'tr-bl' ||
      knockedInk(dl, g, size) > FLIP_RATIO * knockedInk(dl, other, size);
    if (flip) {
      g = requireGeometry(modifier, stroke, baseStroke, size, {
        ...opts,
        _slashDir: 'tr-bl',
      });
      g.flags.push({code: 'slash-flipped'});
    }
  }
  // A disc badge sits in the bottom-right corner unless the glyph's ink is
  // there. It then moves to the corner whose knockout removes the least ink
  // (top-right, bottom-left, top-left on ties).
  if (g.kind === 'disc' && !opts.discCorner) {
    const dl = opts.directionLoops || loops;
    const inkAt = (c: DiscCorner): number =>
      knockedInk(
        dl,
        requireGeometry(modifier, stroke, baseStroke, size, {
          ...opts,
          _discCorner: c,
        }),
        size,
      );
    const total = knockedInk(
      dl,
      {kind: 'dot', cx: 12, cy: 12, knockoutR: 40},
      size,
    );
    const br = inkAt('br');
    let best: DiscCorner = 'br',
      bestInk = br;
    for (const c of ['tr', 'bl', 'tl'] as const) {
      const k = inkAt(c);
      if (k < bestInk - 1e-9) {
        best = c;
        bestInk = k;
      }
    }
    if (
      best !== 'br' &&
      br >= DISC_MOVE_SHARE * total &&
      bestInk < DISC_CORNER_RATIO * br
    ) {
      g = requireGeometry(modifier, stroke, baseStroke, size, {
        ...opts,
        _discCorner: best,
      });
      g.flags.push({code: 'badge-moved', corner: best});
    }
  } else if (g.kind === 'disc' && opts.discCorner !== 'br') {
    g = requireGeometry(modifier, stroke, baseStroke, size, {
      ...opts,
      _discCorner: opts.discCorner,
    });
  }
  out.geometry = g;
  out.bounds = markBounds(g);
  out.flags = g.flags.concat(flagsFor(modifier, g, loops, stroke));
  // Ink that the knockout leaves thinner than 0.5 px, or smaller than the
  // fragment limit, is knocked out too, in whole sample cells. Larger
  // fragments stay.
  let extra: Rect[] = [];
  let removed = 0;
  const px2 = (GRID / size) * (GRID / size);
  const minFragment =
    (typeof opts.minFragmentPx2 === 'number'
      ? opts.minFragmentPx2
      : MIN_FRAGMENT_PX2) * px2;
  if ((opts.cutRadius ?? 0) > 0) {
    const rc = roundCutCells(loops, g, size, opts.cutRadius ?? 0);
    extra = extra.concat(cellsToRects(rc.cells, rc.pitch));
  }
  // Each cell grows by one sample on every side, so the partly covered
  // pixels at the edge of a piece go too. A removal can leave a new small
  // piece, so repeat (at most 4 passes).
  for (let pass = 0; pass < 4; pass++) {
    g.extra = extra;
    const found = slivers(loops, g, size, minFragment);
    if (!found.slivers.length) {
      break;
    }
    const grow = found.pitch;
    for (const sl of found.slivers) {
      for (const r of cellsToRects(sl.cells, found.pitch)) {
        extra.push([r[0] - grow, r[1] - grow, r[2] + grow, r[3] + grow]);
      }
    }
    removed += found.slivers.length;
  }
  if (extra.length > MAX_SLIVER_RECTS) {
    out.flags.push({code: 'slivers-not-removed', rects: extra.length});
    extra = [];
  } else if (removed) {
    out.flags.push({code: 'slivers-removed', count: removed});
  }
  g.extra = extra;
  let knock: string, mark: string;
  if (g.kind === 'disc') {
    const circle =
      '<circle cx="' + round2(g.cx) + '" cy="' + round2(g.cy) + '" r="';
    knock = circle + round2(g.knockoutR) + '" fill="black"/>' + rectsSVG(extra);
    const discLine = 'stroke-linecap="round" stroke-linejoin="round"';
    mark =
      '<mask id="' +
      id +
      '-d" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">' +
      circle +
      round2(g.r) +
      '" fill="white"/>' +
      lineSVG(g.strokes, g.width, 'stroke="black" ' + discLine) +
      '</mask>' +
      circle +
      round2(g.r) +
      '" fill="' +
      escapeXml(colors.badge || ink) +
      '" mask="url(#' +
      id +
      '-d)"/>';
  } else if (g.kind === 'dot') {
    const circle =
      '<circle cx="' + round2(g.cx) + '" cy="' + round2(g.cy) + '" r="';
    knock = circle + round2(g.knockoutR) + '" fill="black"/>' + rectsSVG(extra);
    mark =
      circle +
      round2(g.r) +
      '" fill="' +
      escapeXml(colors.badge || ink) +
      '"/>';
  } else {
    const lineAttrs = 'stroke-linecap="' + g.cap + '" stroke-linejoin="round"';
    knock =
      lineSVG(g.strokes, g.knockoutWidth, 'stroke="black" ' + lineAttrs) +
      rectsSVG(extra);
    mark = lineSVG(
      g.strokes,
      g.width,
      'stroke="' + escapeXml(ink) + '" ' + lineAttrs,
    );
  }
  out.svg =
    ctx.open +
    ctx.title +
    '<defs><mask id="' +
    id +
    '" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">' +
    '<rect width="24" height="24" fill="white"/>' +
    knock +
    '</mask></defs>' +
    '<g mask="url(#' +
    id +
    ')">' +
    ctx.baseInner +
    '</g>' +
    mark +
    '</svg>';
  return out;
}

/**
 * Applies a mark modifier to a drawn SVG. `inner` is its ink markup and
 * `loops` its outlines, for flags and slivers.
 */
export function composeOnSVG(o: ComposeOnSvgOptions): ModifierResult {
  const size = o.size || GRID;
  const out: ModifierResult = {
    modifier: o.modifier,
    stroke: o.markStroke || DEFAULT_STROKE,
    baseStroke: o.baseStroke || DEFAULT_STROKE,
    size,
    flags: [],
    geometry: null,
    loops: o.loops,
    margin: o.margin === undefined ? DEFAULT_MARGIN : o.margin,
    svg: '',
  };
  const colors = o.colors ?? {};
  const open = svgOpen(size, {title: o.title});
  return composeMark({
    modifier: o.modifier,
    opts: o,
    loops: o.loops,
    stroke: out.stroke,
    baseStroke: out.baseStroke,
    size,
    open,
    title: '',
    baseInner: o.inner,
    colors,
    ink: colors.ink || 'currentColor',
    id: escapeXml(nextMaskId(o.idPrefix)),
    out,
  });
}
