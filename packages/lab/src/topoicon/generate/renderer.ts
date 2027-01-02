// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file renderer.ts
 * @input One icon of a decoded model, plus variant, weight, size,
 *   transform and colours
 * @output Exports renderIcon, its stages and resolveMaster
 * @position Internal to Lab; the single render path of topoicon
 *
 * renderIcon runs its stages in order. selectGlyph picks the master. drawGlyph
 * offsets for weight, drops features that die at the size and applies the
 * matrix. fitGlyph grows the live area and contains. emit.ts writes the SVG.
 */

import {
  DEFAULT_INK,
  DEFAULT_WASH,
  DEFAULT_WASH_OPACITY,
  type WashGeometry,
  emitInk,
  emitWash,
  normalizeWashGeometry,
  svgOpen,
} from './emit';
import {exactPaths} from '../format/core';
import {
  type Bounds,
  type RenderMaster,
  GRID,
  applyMatrix,
  applyMatrixToLoop,
  checkMatrix,
  copyPaint,
  inkArea,
  masterBounds,
} from './geometry';
import {type FilledRule, FILLED_RULE, offsetMaster} from './offset';
import type {
  Death,
  ExactPath,
  IconColors,
  Loop,
  Surface,
} from '../format/types';

export {
  applyMatrix,
  centroid,
  cleanLoop,
  cloneMaster,
  firstCrossing,
  inkArea,
  loopArea,
  loopSelfIntersects,
  masterBounds,
  signedArea,
} from './geometry';
export type {Bounds, MasterAxes, RenderMaster} from './geometry';
export {loopsToD, normalizeWashGeometry} from './emit';
export type {WashGeometry} from './emit';
export {FILLED_RULE, holeRole, isDot, offsetLoop, offsetMaster} from './offset';
export type {FilledRule, HoleRole, OffsetResult} from './offset';

/** Stay 2% inside the topology cap. */
const CAP_MARGIN = 0.98;

/** The default colours of a render. */
export const defaults = {
  ink: DEFAULT_INK,
  wash: DEFAULT_WASH,
  washOpacity: DEFAULT_WASH_OPACITY,
};

/** One master as the renderer reads it: point loops and deaths as objects. */
export type SourceMaster = RenderMaster;

/** A duotone variant: a base master plus the regions that get the wash. */
export interface SourceColoring {
  base?: string;
  holes?: boolean[];
  wash_geometry?: WashGeometry | null;
}

export type SourceVariant = SourceMaster | SourceColoring;

/** One decoded icon: `{variants}` or a bare variants map. */
export type SourceIcon =
  | {variants: Readonly<Record<string, SourceVariant>>}
  | Readonly<Record<string, SourceVariant>>;

function isMasterVariant(v: SourceVariant | undefined): v is SourceMaster {
  return !!v && Array.isArray((v as Partial<SourceMaster>).surfaces);
}

function variantsOf(icon: SourceIcon): Readonly<Record<string, SourceVariant>> {
  const wrapped = (icon as {variants?: Record<string, SourceVariant>}).variants;
  return wrapped || (icon as Record<string, SourceVariant>);
}

// Size (optical size): the death schedule in critical.deaths. A feature is
// dead when its death size_px is above the requested size.

interface SizeParams {
  /** Keep the parts of the 24px drawing (default), or drop the ones under minFeaturePx. */
  keep: boolean;
  minFeaturePx: number;
}

function sizeParams(
  opts?: Pick<RenderOptions, 'smallSizeTopology' | 'minFeaturePx'>,
): SizeParams {
  const keep =
    !opts ||
    opts.smallSizeTopology === undefined ||
    opts.smallSizeTopology === 'keep';
  if (!keep && opts.smallSizeTopology !== 'drop') {
    throw new TypeError('smallSizeTopology must be keep or drop');
  }
  const m: unknown =
    opts && opts.minFeaturePx !== undefined ? opts.minFeaturePx : 1;
  if (typeof m !== 'number' || !isFinite(m)) {
    throw new TypeError('minFeaturePx must be a finite number');
  }
  return {keep, minFeaturePx: Math.max(0, m)};
}

export interface OpszResult {
  master: RenderMaster;
  dead: Death[];
  kept?: Death[];
  /** The hole loops that survive, by identity. */
  survivingHoles?: Loop[];
}

/**
 * Applies the death schedule. Dead holes and dead island surfaces are
 * omitted. Gap and notch deaths need a boolean merge, so they are reported
 * in warnings and not applied.
 */
export function applyOpsz(
  master: RenderMaster,
  size: number,
  warnings: string[],
  params?: SizeParams,
): OpszResult {
  const critical = master.critical;
  const P = params || sizeParams();
  if (!critical || !critical.deaths || !critical.deaths.length) {
    return {master, dead: [], kept: []};
  }
  if (P.keep) {
    const kept = critical.deaths.filter(
      d => size < GRID && d.size_px * P.minFeaturePx > size,
    );
    if (kept.length) {
      warnings.push(
        'small-size: kept ' +
          kept.length +
          ' part(s) under ' +
          P.minFeaturePx +
          'px',
      );
    }
    return {master, dead: [], kept};
  }
  const deadHoles = new Map<number, Set<number>>();
  const deadSurfaces = new Set<number>();
  const dead: Death[] = [];
  const skipped: Death[] = [];
  for (const d of critical.deaths) {
    if (!(d.size_px * P.minFeaturePx > size)) {
      continue;
    }
    // A feature drawn in the 24px master survives at 24px and above,
    // whatever the death estimate says.
    if (size >= GRID) {
      continue;
    }
    if (
      d.kind === 'hole' &&
      typeof d.surface === 'number' &&
      typeof d.hole === 'number'
    ) {
      let holes = deadHoles.get(d.surface);
      if (!holes) {
        holes = new Set();
        deadHoles.set(d.surface, holes);
      }
      holes.add(d.hole);
      dead.push(d);
    } else if (d.kind === 'island' && typeof d.surface === 'number') {
      deadSurfaces.add(d.surface);
      dead.push(d);
    } else {
      skipped.push(d);
    }
  }
  for (const d of skipped) {
    warnings.push(
      'opsz: ' +
        d.kind +
        ' death at ' +
        d.size_px +
        'px not applied (needs a boolean merge/closure)',
    );
  }
  if (!dead.length) {
    const allHoles: Loop[] = [];
    for (const s of master.surfaces) {
      allHoles.push(...s.holes);
    }
    return {master, dead: [], survivingHoles: allHoles};
  }
  const surfaces: Surface[] = [];
  const survivingHoles: Loop[] = [];
  master.surfaces.forEach((s, si) => {
    if (deadSurfaces.has(si)) {
      return;
    }
    const gone = deadHoles.get(si);
    const holes = gone ? s.holes.filter((_h, hi) => !gone.has(hi)) : s.holes;
    survivingHoles.push(...holes);
    const c: Surface = {outer: s.outer, holes};
    copyPaint(s, c);
    surfaces.push(c);
  });
  return {master: {surfaces, critical}, dead, survivingHoles};
}

export interface MasterRequest {
  style?: string;
  weight?: number;
  size?: number;
}

export interface ResolvedMaster {
  variant: string;
  /** Weight offset, in units, from the chosen master to the request. */
  weight: number;
  exact: boolean;
}

/**
 * Picks the variant for a request: the exact master at that coordinate when
 * one exists, else the nearest master in weight of the same style that has
 * topology, with the weight offset that reaches the requested weight.
 * @param strokeForWeight stroke in 24u units for a weight (default: 2u at 500, 0.25u per 100)
 */
export function resolveMaster(
  icon: SourceIcon,
  request: MasterRequest,
  strokeForWeight?: (weight: number) => number,
): ResolvedMaster {
  const style = request.style || 'outline';
  const weight = request.weight || 500;
  const size = request.size || GRID;
  const stroke = strokeForWeight || ((w: number) => 2 + (w - 500) * 0.0025);
  const variants = variantsOf(icon);
  let best: (ResolvedMaster & {d: number}) | null = null;
  for (const key of Object.keys(variants)) {
    const v = variants[key];
    if (!isMasterVariant(v)) {
      continue;
    }
    if (key !== style && key.split(/[@/]/)[0] !== style) {
      continue;
    }
    const ax = v.axes || {};
    const w = ax.weight || 500;
    const s = ax.size || GRID;
    if (w === weight && s === size) {
      best = {variant: key, weight: 0, exact: !!v.exact, d: -1};
      continue;
    }
    // A master with exact data only cannot generate.
    if (!v.surfaces.length) {
      continue;
    }
    const dist = Math.abs(w - weight) + Math.abs(s - size) * 10;
    if (!best || (best.d >= 0 && dist < best.d)) {
      best = {
        variant: key,
        weight: (stroke(weight) - stroke(w)) / 2,
        exact: false,
        d: dist,
      };
    }
  }
  if (!best) {
    return {variant: 'outline', weight: 0, exact: false};
  }
  return {variant: best.variant, weight: best.weight, exact: best.exact};
}

// Containment and pixel precision: the last geometric stage.

/** A shrink below this scale flags the variant for its drawn master. */
const CONTAIN_MIN_SCALE = 0.92;

/**
 * Places [lo, hi] inside [m, 24 - m] on one axis. With snapOn, the edge
 * nearer the frame moves onto the pixel grid (at most half a pixel), and the
 * far edge is trimmed or grown by at most a quarter pixel so that it does
 * not end in a faint sliver.
 * @param px one pixel at the target size, in units
 */
function containAxis(
  lo: number,
  hi: number,
  m: number,
  px: number,
  snapOn: boolean,
): [number, number] {
  if (lo < m) {
    hi += m - lo;
    lo = m;
  }
  if (hi > 24 - m) {
    lo -= hi - (24 - m);
    hi = 24 - m;
  }
  if (!snapOn) {
    return [lo, hi];
  }
  const nearLo = lo - m <= 24 - m - hi;
  const edge = nearLo ? lo : hi;
  const snap = Math.round(edge / px) * px - edge;
  if (
    Math.abs(snap) <= px / 2 + 1e-9 &&
    lo + snap >= m - 1e-9 &&
    hi + snap <= 24 - m + 1e-9
  ) {
    lo += snap;
    hi += snap;
  }
  const far = nearLo ? hi : lo;
  const f = far / px - Math.floor(far / px + 1e-9);
  let trim = 0;
  if (nearLo) {
    if (f > 1e-6 && f < 0.25) {
      trim = -f * px;
    } else if (f > 0.75 && hi + (1 - f) * px <= 24 - m + 1e-9) {
      trim = (1 - f) * px;
    }
    hi += trim;
  } else {
    if (f > 0.75) {
      trim = (1 - f) * px;
    } else if (f > 1e-6 && f < 0.25 && lo - f * px >= m - 1e-9) {
      trim = -f * px;
    }
    lo += trim;
  }
  return [lo, hi];
}

/** Maps [a0, a1] onto [b0, b1]: `[scale, shift]`. */
function axisMap(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
): [number, number] {
  const k = a1 - a0 > 1e-9 ? (b1 - b0) / (a1 - a0) : 1;
  return [k, b0 - a0 * k];
}

/** Live-area growth by size (px), measured on drawn small masters. */
const LIVE_AREA: Array<[number, number]> = [
  [12, 1.2],
  [16, 1.143],
  [20, 1.111],
  [24, 1],
];

/** Growth of the live area at a size: linear between the measured sizes, 1 at 24px and above. */
export function liveAreaFactor(size: number): number {
  if (size <= LIVE_AREA[0][0]) {
    return LIVE_AREA[0][1];
  }
  for (let i = 1; i < LIVE_AREA.length; i++) {
    const a = LIVE_AREA[i - 1];
    const b = LIVE_AREA[i];
    if (size <= b[0]) {
      return a[1] + ((b[1] - a[1]) * (size - a[0])) / (b[0] - a[0]);
    }
  }
  return 1;
}

export type LiveAreaMode = 'uniform' | 'short-axis';

export interface LiveArea {
  matrix: number[] | null;
  factor: number;
  scale?: [number, number];
}

function liveAreaMatrix(
  b: Bounds,
  size: number,
  mode: LiveAreaMode,
  margin: number,
): LiveArea {
  const f = liveAreaFactor(size);
  if (f <= 1) {
    return {matrix: null, factor: 1};
  }
  const room = 24 - 2 * margin;
  const w = Math.max(b[2] - b[0], 1e-9);
  const h = Math.max(b[3] - b[1], 1e-9);
  let kx = Math.min(f, room / w);
  let ky = Math.min(f, room / h);
  if (mode !== 'short-axis') {
    kx = ky = Math.min(kx, ky);
  }
  const cx = (b[0] + b[2]) / 2;
  const cy = (b[1] + b[3]) / 2;
  // Grow about the centre of the glyph. Containment then moves it inside.
  return {
    matrix: [kx, 0, 0, ky, cx * (1 - kx), cy * (1 - ky)],
    factor: f,
    scale: [kx, ky],
  };
}

export interface Containment {
  matrix: number[] | null;
  scale: number;
  axisScale: [number, number];
  shift: [number, number];
  flag: string | null;
}

/**
 * The matrix that keeps the ink inside the frame minus `margin`: move it in
 * when it fits, else scale it about its centre. Below 24px, or with
 * `pixelSnap`, it also aligns the outer edges with the pixel grid.
 */
export function containBounds(
  b: Bounds,
  size: number,
  margin: number,
  pixelSnap?: boolean,
): Containment {
  const px = 24 / size;
  // At 24px the grid is the drawn masters' own grid: snap only on request.
  const snapOn = pixelSnap === undefined ? size < 24 : !!pixelSnap;
  const room = 24 - 2 * margin;
  const w = b[2] - b[0];
  const h = b[3] - b[1];
  const k = Math.min(1, room / Math.max(w, 1e-9), room / Math.max(h, 1e-9));
  const cx = (b[0] + b[2]) / 2;
  const cy = (b[1] + b[3]) / 2;
  const x = containAxis(cx - (w * k) / 2, cx + (w * k) / 2, margin, px, snapOn);
  const y = containAxis(cy - (h * k) / 2, cy + (h * k) / 2, margin, px, snapOn);
  const mx = axisMap(b[0], b[2], x[0], x[1]);
  const my = axisMap(b[1], b[3], y[0], y[1]);
  const moved =
    Math.abs(mx[0] - 1) > 1e-9 ||
    Math.abs(my[0] - 1) > 1e-9 ||
    Math.abs(mx[1]) > 1e-9 ||
    Math.abs(my[1]) > 1e-9;
  return {
    matrix: moved ? [mx[0], 0, 0, my[0], mx[1], my[1]] : null,
    scale: k,
    axisScale: [mx[0], my[0]],
    shift: [mx[1], my[1]],
    flag:
      k < CONTAIN_MIN_SCALE
        ? 'containment: shrunk to ' +
          k.toFixed(3) +
          ' to fit the safe area; ship the drawn master'
        : null,
  };
}

/** Options of {@link renderIcon}. */
export interface RenderOptions {
  /**
   * `outline`, `filled`, `duotone` or any other variant the icon ships.
   * Other variants render as plain masters. A variant that the icon does
   * not ship falls back to outline, with a warning.
   */
  variant?: string;
  /** One decoded icon (from the decoder's `decodeIcon`), or a bare variants map. */
  icon: SourceIcon;
  /** Weight change in SVG units (offset delta; positive is bolder), capped by the critical values. */
  weight?: number;
  /** Size in px. It drives the death schedule and the size compensation below 24px. */
  size?: number;
  /** `keep` (default) keeps the parts of the 24px drawing; `drop` deletes the parts under minFeaturePx. */
  smallSizeTopology?: 'keep' | 'drop';
  /** The readable floor, in px. Default 1. */
  minFeaturePx?: number;
  /** Affine matrix `[a, b, c, d, e, f]` applied after weight and size. */
  transform?: readonly number[] | null;
  /** Keep dots the same size when the weight changes. Default true. */
  protectDots?: boolean;
  colors?: IconColors;
  /** Accessible name. Without a title the svg is decorative. */
  title?: string;
  /** How a filled glyph changes weight. Default: FILLED_RULE for `filled` variants. */
  filledRule?: Readonly<FilledRule> | null;
  /** Small-size live-area growth: `uniform` (default), `short-axis`, or false. */
  liveArea?: LiveAreaMode | false;
  /** Margin of the safe area, in units. Default 0. */
  safeMargin?: number;
  /** False turns containment off (for tooling). */
  containment?: boolean;
  /** Snap the outer edges to the pixel grid. Default: below 24px. */
  pixelSnap?: boolean;
}

/** The result of {@link renderIcon}. */
export interface RenderResult {
  /** The full `<svg>` string. */
  svg: string;
  /** Set when an exact master rendered its stored paths. */
  exact?: boolean;
  bounds?: Bounds | null;
  liveArea?: LiveArea | null;
  containment?: Containment | null;
  /** Every fallback, clamp and death that was not applied. */
  warnings: string[];
  variant: string;
  requestedVariant: string;
  size: number;
  weight: number;
  /** The offset delta that was applied, in units. */
  delta: number;
  deltaRequested: number;
  deltaCapped: boolean;
  capReason: string | null;
  deadFeatures: Death[];
  keptParts?: Death[];
  surfaces: number;
  holes: number;
}

/** The artwork a variant draws, before any stage. */
export interface GlyphSource {
  /** The variant that draws. An unknown variant draws the outline. */
  variant: string;
  master: SourceMaster;
  /** The wash of a duotone variant. */
  coloring: SourceColoring | null;
  warnings: string[];
}

/**
 * Picks the master, and for duotone the coloring, that a variant draws.
 * @throws {TypeError} for an invalid icon
 * @throws {Error} when the icon has no usable master
 */
export function selectGlyph(
  icon: SourceIcon,
  requestedVariant: string,
): GlyphSource {
  if (!icon || typeof icon !== 'object') {
    throw new TypeError("icon is required: one icon's data from the model");
  }
  const variants: unknown = variantsOf(icon);
  if (!variants || typeof variants !== 'object') {
    throw new TypeError('icon has no variants map');
  }
  const variantMap = variants as Readonly<Record<string, SourceVariant>>;
  const warnings: string[] = [];
  let variant = requestedVariant;
  let coloring: SourceColoring | null = null;
  let source: SourceVariant | undefined = variantMap[variant];
  if (!source) {
    warnings.push('icon has no ' + variant + ' variant; fell back to outline');
    variant = 'outline';
    source = variantMap.outline;
  } else if (variant === 'duotone') {
    coloring = isMasterVariant(source) ? {} : source;
    const baseName = coloring.base || 'outline';
    source = variantMap[baseName] || variantMap.outline;
    if (!source) {
      throw new Error(
        'duotone base "' +
          baseName +
          '" not found and no outline master to fall back to',
      );
    }
    if (!variantMap[baseName]) {
      warnings.push(
        'duotone base "' + baseName + '" missing; fell back to outline master',
      );
    }
  }
  if (!isMasterVariant(source)) {
    throw new Error('icon has no usable outline master to render');
  }
  return {variant, master: source, coloring, warnings};
}

/** How {@link drawGlyph} draws a source. */
export type DrawOptions = Pick<
  RenderOptions,
  | 'weight'
  | 'size'
  | 'smallSizeTopology'
  | 'minFeaturePx'
  | 'transform'
  | 'protectDots'
  | 'filledRule'
>;

/** A glyph drawn at a weight and size, before it is fitted in the frame. */
export interface GlyphDrawing {
  master: RenderMaster;
  washLoops: Loop[];
  /** The offset delta that was applied, in units. */
  delta: number;
  deltaRequested: number;
  deltaCapped: boolean;
  capReason: string | null;
  deadFeatures: Death[];
  keptParts: Death[];
  warnings: string[];
}

/**
 * Applies the weight, the small-size topology and the caller's matrix to a
 * source. A master without critical values keeps its weight and its parts.
 * @throws {TypeError} for an invalid size or weight
 * @throws {RangeError} for a degenerate transform matrix
 */
export function drawGlyph(
  {variant, master: source, coloring}: GlyphSource,
  opts: DrawOptions,
): GlyphDrawing {
  const {size, weight} = checkRequest(opts);
  const warnings: string[] = [];
  // No stage changes a loop in place, so the master can share the glyph's loops.
  let master: RenderMaster = {
    surfaces: source.surfaces,
    critical: source.critical || null,
  };
  const critical = master.critical;

  // (b) Weight: total delta = weight + size compensation, capped by the
  // critical values.
  let deltaRequested = 0;
  let delta = 0;
  let deltaCapped = false;
  let capReason: string | null = null;
  if (critical) {
    let comp = 0;
    if (size < GRID && typeof critical.delta_predicted_u === 'number') {
      comp = critical.delta_predicted_u;
    }
    deltaRequested = weight + comp;
    delta = deltaRequested;
    if (typeof critical.delta_max_u === 'number' && delta > 0) {
      const hard = critical.delta_max_u * CAP_MARGIN;
      if (delta > hard) {
        delta = hard;
        deltaCapped = true;
        capReason =
          'delta_max_u (' +
          critical.delta_max_u +
          'u, ' +
          (critical.delta_binding || 'topology') +
          '-bound)';
      }
    }
    // The visibility cap is the 16px value; it applies at 16px and below.
    if (typeof critical.delta_vis_u === 'number' && delta > 0 && size <= 16) {
      if (delta > critical.delta_vis_u) {
        delta = critical.delta_vis_u;
        deltaCapped = true;
        capReason =
          'delta_vis_u (' + critical.delta_vis_u + 'u, 16px visibility)';
      }
    }
    // There is no stored erosion bound. Past -1u thin bands vanish, and the
    // collapse fallback takes over anyway.
    if (delta < -1) {
      delta = -1;
      deltaCapped = true;
      capReason = 'negative-weight floor (-1u; no stored erosion bound)';
    }
    const filledRule =
      opts.filledRule !== undefined
        ? opts.filledRule
        : /filled/.test(variant)
          ? FILLED_RULE
          : null;
    if (delta !== 0) {
      let attempt = delta;
      let applied: RenderMaster | null = null;
      let lastReason: string | null = null;
      const baseArea = inkArea(master);
      for (let tries = 0; tries < 7 && applied === null; tries++) {
        const res = offsetMaster(master, attempt, opts.protectDots, filledRule);
        if (res.master) {
          // An erosion that removes most of the ink is a collapse, not a
          // lighter weight: back off.
          if (
            attempt < 0 &&
            baseArea > 0 &&
            inkArea(res.master) < 0.2 * baseArea
          ) {
            lastReason =
              'erosion to delta ' + attempt + ' would remove >80% of the ink';
            attempt /= 2;
            continue;
          }
          applied = res.master;
        } else {
          lastReason = res.reason;
          attempt /= 2;
        }
      }
      if (applied) {
        if (attempt !== delta) {
          warnings.push(
            'weight offset fell back from ' +
              delta.toFixed(3) +
              'u to ' +
              attempt.toFixed(3) +
              'u (' +
              lastReason +
              ')',
          );
          delta = attempt;
          deltaCapped = true;
          capReason = capReason || 'offset validity (' + lastReason + ')';
        }
        master = applied;
      } else {
        warnings.push(
          'weight offset failed even at small delta (' +
            lastReason +
            '); rendered unweighted',
        );
        delta = 0;
        deltaCapped = true;
        capReason = 'offset failed; rendered unweighted';
      }
    }
    if (deltaCapped && delta !== deltaRequested) {
      warnings.push(
        'weight delta clamped: requested ' +
          deltaRequested.toFixed(3) +
          'u, applied ' +
          delta.toFixed(3) +
          'u (' +
          capReason +
          ')',
      );
    }
  } else if (weight !== 0 || size < GRID) {
    warnings.push(
      'no critical data for this variant: weight/size transforms skipped, full master rendered',
    );
  }

  // The wash bits index the original holes, so the wash is selected after
  // the weight and before the size stage. It uses the offset hole loops.
  let washLoops: Loop[] = [];
  if (variant === 'duotone' && coloring) {
    const washBits = Array.isArray(coloring.holes) ? coloring.holes : [];
    const holes = holeCount(master);
    if (washBits.length && washBits.length !== holes) {
      warnings.push(
        'duotone wash bits (' +
          washBits.length +
          ') do not match hole count (' +
          holes +
          '); extra bits ignored, missing bits treated as unwashed',
      );
    }
    let flatIndex = 0;
    for (const s of master.surfaces) {
      for (const h of s.holes) {
        if (washBits[flatIndex]) {
          washLoops.push(h);
        }
        flatIndex++;
      }
    }
  }

  // (c) Size: omit dead holes and dead island surfaces. A washed hole that
  // dies leaves the wash.
  let deadFeatures: Death[] = [];
  let keptParts: Death[] = [];
  let washSurvivors: Loop[] | undefined;
  if (critical) {
    const opsz = applyOpsz(master, size, warnings, sizeParams(opts));
    master = opsz.master;
    deadFeatures = opsz.dead;
    keptParts = opsz.kept || [];
    washSurvivors = opsz.survivingHoles;
  }
  if (washLoops.length && washSurvivors) {
    const survivors = washSurvivors;
    washLoops = washLoops.filter(h => survivors.indexOf(h) !== -1);
  }

  // (d) Matrix, after weight and size.
  const transform = opts.transform;
  if (transform !== undefined && transform !== null) {
    checkMatrix(transform);
    master = applyMatrix(master, transform);
    washLoops = washLoops.map(l => applyMatrixToLoop(l, transform));
  }

  // Extra wash geometry is drawn wash, not ink: the weight and the death
  // schedule do not apply to it, only the matrix.
  if (variant === 'duotone' && coloring) {
    let extra = normalizeWashGeometry(coloring.wash_geometry);
    if (extra.length) {
      if (transform !== undefined && transform !== null) {
        extra = extra.map(l => applyMatrixToLoop(l, transform));
      }
      washLoops.push(...extra);
    }
  }

  return {
    master,
    washLoops: coloring ? washLoops : [],
    delta,
    deltaRequested,
    deltaCapped,
    capReason,
    deadFeatures,
    keptParts,
    warnings,
  };
}

function checkRequest(opts: Pick<RenderOptions, 'size' | 'weight'>): {
  size: number;
  weight: number;
} {
  const {size = GRID, weight = 0} = opts;
  if (typeof size !== 'number' || !isFinite(size) || size <= 0) {
    throw new TypeError('size must be a positive finite number of px');
  }
  if (typeof weight !== 'number' || !isFinite(weight)) {
    throw new TypeError('weight must be a finite number (SVG units)');
  }
  return {size, weight};
}

/**
 * Where a drawing goes in the frame: the live area applies first. The two
 * matrices stay apart, because one product rounds some points differently.
 */
export interface GlyphFit {
  liveArea: LiveArea | null;
  containment: Containment | null;
}

/**
 * Fits drawn ink in the frame: below 24px it grows into the padding, and it
 * then moves or shrinks to stay inside.
 */
export function fitGlyph(
  bounds: Bounds,
  size: number,
  opts: Pick<
    RenderOptions,
    'liveArea' | 'containment' | 'safeMargin' | 'pixelSnap'
  > = {},
): GlyphFit {
  const margin = opts.safeMargin || 0;
  const liveArea =
    size < GRID && opts.liveArea !== false
      ? liveAreaMatrix(bounds, size, opts.liveArea || 'uniform', margin)
      : null;
  const grown = liveArea?.matrix ?? null;
  const containment =
    opts.containment === false
      ? null
      : containBounds(
          grown ? moveBounds(bounds, grown) : bounds,
          size,
          margin,
          opts.pixelSnap,
        );
  return {liveArea, containment};
}

/** The bounds after a matrix that only scales and moves. */
function moveBounds(b: Bounds, m: readonly number[]): Bounds {
  return [
    m[0] * b[0] + m[4],
    m[3] * b[1] + m[5],
    m[0] * b[2] + m[4],
    m[3] * b[3] + m[5],
  ];
}

/** The whole move of a fit as one matrix, or null when nothing moves. */
export function fitMatrix({liveArea, containment}: GlyphFit): number[] | null {
  const grow = liveArea?.matrix ?? null;
  const contain = containment?.matrix ?? null;
  return grow && contain ? composeMatrix(contain, grow) : (contain ?? grow);
}

/** The matrix that applies `b`, then `a`; both only scale and move. */
function composeMatrix(a: readonly number[], b: readonly number[]): number[] {
  return [
    a[0] * b[0],
    0,
    0,
    a[3] * b[3],
    a[0] * b[4] + a[4],
    a[3] * b[5] + a[5],
  ];
}

function exactResult(
  master: SourceMaster & {exact: ExactPath[]},
  size: number,
  opts: RenderOptions,
  warnings: string[],
  variant: string,
  requestedVariant: string,
  weight: number,
): RenderResult {
  let paths = exactPaths(master.exact, opts.colors);
  const m = opts.transform;
  if (m) {
    checkMatrix(m);
    paths = '<g transform="matrix(' + m.join(' ') + ')">' + paths + '</g>';
  }
  return {
    svg:
      svgOpen(size, opts, (master.axes && master.axes.size) || GRID) +
      paths +
      '</svg>',
    exact: true,
    warnings,
    variant,
    requestedVariant,
    size,
    weight,
    delta: 0,
    deltaRequested: 0,
    deltaCapped: false,
    capReason: null,
    deadFeatures: [],
    surfaces: master.surfaces.length,
    holes: holeCount(master),
  };
}

function holeCount(master: Pick<RenderMaster, 'surfaces'>): number {
  let n = 0;
  for (const s of master.surfaces) {
    n += s.holes.length;
  }
  return n;
}

/**
 * Renders one icon to an SVG string.
 *
 * A master without critical values gets no weight or size transform: the
 * full master renders, and the matrix still applies.
 * @throws {TypeError} for an invalid size, weight or icon
 * @throws {RangeError} for a degenerate transform matrix
 * @throws {Error} when the icon has no usable master
 */
export function renderIcon(opts: RenderOptions): RenderResult {
  const {size, weight} = checkRequest(opts);
  const requestedVariant = opts.variant || 'outline';
  const glyph = selectGlyph(opts.icon, requestedVariant);
  const {variant, master: source, coloring} = glyph;
  const warnings = [...glyph.warnings];

  // A master stored exactly renders its source paths unchanged at its
  // own coordinate: no weight change, its own size.
  if (!coloring && source.exact && source.exact.length) {
    const exactSource = source as SourceMaster & {exact: ExactPath[]};
    const ownSize =
      !source.axes || !source.axes.size || source.axes.size === size;
    const canGenerate = source.surfaces.length > 0;
    if ((weight === 0 && ownSize) || !canGenerate) {
      if (!canGenerate && (weight !== 0 || !ownSize)) {
        warnings.push(
          'master has exact data but no topology; rendered unchanged (resolve the request to an anchor master to generate)',
        );
      }
      return exactResult(
        exactSource,
        size,
        opts,
        warnings,
        variant,
        requestedVariant,
        weight,
      );
    }
  }

  const {
    master: drawn,
    washLoops: drawnWash,
    warnings: drawWarnings,
    ...drawing
  } = drawGlyph(glyph, opts);
  warnings.push(...drawWarnings);

  let master = drawn;
  let washLoops = drawnWash;
  const fit = drawn.surfaces.length
    ? fitGlyph(masterBounds(drawn), size, opts)
    : {liveArea: null, containment: null};
  for (const stage of [fit.liveArea, fit.containment]) {
    const matrix = stage?.matrix;
    if (matrix) {
      master = applyMatrix(master, matrix);
      washLoops = washLoops.map(l => applyMatrixToLoop(l, matrix));
    }
  }
  if (fit.containment?.flag) {
    warnings.push(fit.containment.flag);
  }
  if (!master.surfaces.length) {
    warnings.push(
      'no surfaces left after opsz at size ' +
        size +
        'px; emitting an empty icon',
    );
  }

  return {
    svg:
      svgOpen(size, opts) +
      emitWash(washLoops, opts.colors) +
      emitInk(master.surfaces, opts.colors) +
      '</svg>',
    bounds: master.surfaces.length ? masterBounds(master) : null,
    ...fit,
    warnings,
    variant,
    requestedVariant,
    size,
    weight,
    ...drawing,
    surfaces: master.surfaces.length,
    holes: holeCount(master),
  };
}
