// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file renderer.ts
 * @input One icon of a decoded model, plus variant, weight, size,
 *   roundness, transform and colours
 * @output Exports renderIcon, resolveMaster, the point-loop decoders
 *   (decodeModel, decodeIcon, decodeMaster, ...) and the stage internals
 * @position Internal to Lab; the single render path of topoicon
 *
 * renderIcon treats weight and size as data transforms, in this order:
 * select the master, offset for weight, round, drop features that die at
 * the size, apply the matrix, grow the live area, contain, then emit SVG.
 */

import {
  decodeIcon as decodeV3Icon,
  decodeModel as decodeV3Model,
  isV3Bytes,
  parse,
} from './decoder';
import {
  DEFAULT_INK,
  DEFAULT_SECONDARY,
  DEFAULT_WASH,
  DEFAULT_WASH_OPACITY,
  type LoopSource,
  type WashGeometry,
  emitPaths,
  escAttr,
  normalizeWashGeometry,
  svgOpen,
} from './emit';
import {
  type Bounds,
  type MasterAxes,
  type RenderMaster,
  DET_EPS,
  GRID,
  applyMatrix,
  applyMatrixToLoop,
  checkMatrix,
  cloneLoop,
  copyPaint,
  inkArea,
  masterBounds,
} from './geometry';
import {type FilledRule, FILLED_RULE, offsetMaster} from './offset';
import {
  authoredRoundness,
  roundKeepFlags,
  roundMaster,
  sharpAnchorFor,
} from './roundness';
import type {
  Critical,
  Death,
  ExactPath,
  IconColors,
  Loop,
  Model,
  ModelIcon,
  PackedDeath,
  Surface,
} from './types';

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
export type {LoopSource, WashGeometry} from './emit';
export {FILLED_RULE, holeRole, isDot, offsetLoop, offsetMaster} from './offset';
export type {FilledRule, HoleRole, OffsetResult} from './offset';
export {
  cornerCurve,
  roundKeepFlags,
  roundMaster,
  roundnessFromCSS,
  sharpAnchorFor,
  sharpFeatures,
} from './roundness';

/** Stay 2% inside the topology cap. */
const CAP_MARGIN = 0.98;

/** The default colours of a render. */
export const defaults = {
  ink: DEFAULT_INK,
  wash: DEFAULT_WASH,
  washOpacity: DEFAULT_WASH_OPACITY,
};

// Input shapes. A surface stores its loops as points, or as indices into the
// loop table of an optimized (version 2) model; the decoders below turn
// both into points.

/** One surface as stored: loops as points or as loop-table indices. */
export interface SourceSurface {
  outer: LoopSource;
  holes: LoopSource[];
  depth?: number;
  opacity?: number;
  role?: string;
  [tag: string]: unknown;
}

/** Critical values with deaths as objects or in the packed form. */
export type SourceCritical = Critical<Death | PackedDeath>;

/** One master as stored in a model. */
export interface SourceMaster {
  surfaces: SourceSurface[];
  critical?: SourceCritical | null;
  exact?: ExactPath[];
  axes?: MasterAxes;
  anchors?: SourceMaster[];
  round?: boolean;
  role?: string;
}

/** A duotone variant: a base master plus the regions that get the wash. */
export interface SourceColoring {
  base?: string;
  holes?: boolean[];
  wash_geometry?: WashGeometry | null;
}

export type SourceVariant = SourceMaster | SourceColoring;

/** One icon: `{variants}` or a bare variants map. */
export type SourceIcon =
  {variants: Record<string, SourceVariant>} | Record<string, SourceVariant>;

/** An optimized model: loops are stored once, as delta-encoded integers. */
export interface V2Model {
  format?: string;
  version: 2;
  grid?: number;
  /** Divisor of the stored integers (10 means 0.1u). */
  quant?: number;
  /** Per loop: `[x0, y0, dx1, dy1, ...]` on the quant grid. */
  loops?: number[][];
  icons?: Record<string, SourceIcon>;
  sources?: Record<string, string>;
}

/** A model with point loops, as decodeModel returns it. */
export interface RenderModel {
  format?: string;
  version?: number;
  grid?: number;
  icons: Record<string, SourceIcon>;
  sources?: Record<string, string>;
}

export type ModelInput =
  Uint8Array | ArrayBuffer | Model | V2Model | RenderModel;

function isBytes(input: unknown): input is Uint8Array | ArrayBuffer {
  return input instanceof Uint8Array || input instanceof ArrayBuffer;
}

function isParsedV3(model: Model | V2Model | RenderModel): model is Model {
  return model.version === 3;
}

function isV2(model: Model | V2Model | RenderModel): model is V2Model {
  return model.version === 2;
}

function isMasterVariant(v: SourceVariant | undefined): v is SourceMaster {
  return !!v && Array.isArray((v as Partial<SourceMaster>).surfaces);
}

function variantsOf(icon: SourceIcon): Record<string, SourceVariant> {
  const wrapped = (icon as {variants?: Record<string, SourceVariant>}).variants;
  return wrapped || (icon as Record<string, SourceVariant>);
}

// Version 2 decoding. Detection is by shape, not by a version flag on the
// icon: point loops and object deaths pass through unchanged.

/** Flat delta integers to points in SVG units. */
export function decodeLoop(delta: number[], quant?: number): Loop {
  const q = quant || 10;
  const pts: Loop = [[delta[0] / q, delta[1] / q]];
  let x = delta[0];
  let y = delta[1];
  for (let i = 2; i + 1 < delta.length; i += 2) {
    x += delta[i];
    y += delta[i + 1];
    pts.push([x / q, y / q]);
  }
  return pts;
}

function resolveLoop(
  loopOrRef: LoopSource,
  loops: number[][] | null | undefined,
  quant?: number,
): Loop {
  if (typeof loopOrRef === 'number') {
    if (!loops) {
      throw new TypeError(
        'optimized (v2) icon data references loop table entry ' +
          loopOrRef +
          ' but no loop table was given: pass opts.model ' +
          '(the v2 model) or opts.loops to renderIcon, or decode the icon ' +
          'first with decodeIcon',
      );
    }
    const entry = loops[loopOrRef];
    if (!entry) {
      throw new RangeError(
        'loop table entry ' +
          loopOrRef +
          ' does not exist (table has ' +
          loops.length +
          ' entries)',
      );
    }
    return decodeLoop(entry, quant);
  }
  return cloneLoop(loopOrRef);
}

/** Packed deaths `[kind, surface, hole, size_px]` to objects. Other input passes through. */
export function decodeCritical(
  critical: SourceCritical | null | undefined,
): Critical | null {
  if (!critical) {
    return null;
  }
  const deaths = critical.deaths;
  if (!Array.isArray(deaths) || !deaths.length || !Array.isArray(deaths[0])) {
    return critical as Critical;
  }
  return {
    ...critical,
    deaths: (deaths as PackedDeath[]).map(d => {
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

/** Roundness tags: an authored roundness, an opt-out and a role. */
interface RoundTags {
  axes?: unknown;
  round?: unknown;
  role?: string;
}

function copyRoundTags(from: RoundTags, to: RoundTags): void {
  const axes = from.axes as {roundness?: unknown} | null | undefined;
  if (axes && typeof axes.roundness === 'number') {
    to.axes = {roundness: axes.roundness};
  }
  if (from.round === false) {
    to.round = false;
  }
  if (from.role !== undefined) {
    to.role = from.role;
  }
}

/**
 * A point-loop master for a stored master. It always returns a fresh object
 * that is safe to change.
 * @param loops the loop table of a version 2 model
 */
export function decodeMaster(
  master: SourceMaster,
  loops?: number[][] | null,
  quant?: number,
): RenderMaster {
  const out: RenderMaster = {
    surfaces: master.surfaces.map(s => {
      const c: Surface = {
        outer: resolveLoop(s.outer, loops, quant),
        holes: s.holes.map(h => resolveLoop(h, loops, quant)),
      };
      copyPaint(s, c);
      copyRoundTags(s, c);
      return c;
    }),
    critical: decodeCritical(master.critical || null),
  };
  copyRoundTags(master, out);
  if (Array.isArray(master.anchors)) {
    out.anchors = master.anchors.map(a => decodeMaster(a, loops, quant));
  }
  return out;
}

/** Resolves loop-table indices in the wash geometry of a coloring. */
export function decodeColoring<C extends SourceColoring | null | undefined>(
  coloring: C,
  loops?: number[][] | null,
  quant?: number,
): C {
  if (!coloring) {
    return coloring;
  }
  const wg = coloring.wash_geometry;
  if (!wg) {
    return coloring;
  }
  const raw = !Array.isArray(wg) && Array.isArray(wg.loops) ? wg.loops : wg;
  if (!Array.isArray(raw) || !raw.length || typeof raw[0] !== 'number') {
    return coloring;
  }
  return {
    ...coloring,
    wash_geometry: {
      loops: (raw as LoopSource[]).map(ref => resolveLoop(ref, loops, quant)),
    },
  };
}

/** One icon to point loops. `loops` and `quant` are the version 2 table and grid. */
export function decodeIcon(
  icon: SourceIcon,
  loops?: number[][] | null,
  quant?: number,
): SourceIcon {
  const variants = variantsOf(icon);
  const out: Record<string, SourceVariant> = {};
  for (const name of Object.keys(variants)) {
    const v = variants[name];
    out[name] = isMasterVariant(v)
      ? decodeMaster(v, loops, quant)
      : decodeColoring(v, loops, quant);
  }
  return (icon as {variants?: unknown}).variants ? {variants: out} : out;
}

/**
 * Decodes a whole model to point loops: version 3 bytes or a parsed
 * version 3 model, or a version 2 model. Other models return unchanged.
 * @throws {TypeError} for bytes that are not a version 3 model
 */
export function decodeModel(model: ModelInput): RenderModel {
  if (isBytes(model)) {
    if (isV3Bytes(model)) {
      return decodeV3Model(parse(model));
    }
    throw new TypeError('model bytes are not a v3 model');
  }
  if (isParsedV3(model)) {
    return decodeV3Model(model);
  }
  if (!isV2(model)) {
    return model as RenderModel;
  }
  const loops = model.loops || [];
  const quant = model.quant || 10;
  const icons: Record<string, SourceIcon> = {};
  for (const name of Object.keys(model.icons || {})) {
    icons[name] = decodeIcon((model.icons || {})[name], loops, quant);
  }
  const out: RenderModel = {
    format: model.format || 'topo-icon-model',
    version: 1,
    grid: model.grid || GRID,
    icons,
  };
  if (model.sources) {
    out.sources = model.sources;
  }
  return out;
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
  flag?: string;
}

function liveAreaMatrix(
  master: RenderMaster,
  size: number,
  mode: LiveAreaMode,
  margin: number,
): LiveArea {
  const f = liveAreaFactor(size);
  if (f <= 1) {
    return {matrix: null, factor: 1};
  }
  const b = masterBounds(master);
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
export function containMaster(
  master: RenderMaster,
  size: number,
  margin: number,
  pixelSnap?: boolean,
): Containment {
  const b = masterBounds(master);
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
  /** One icon of the model (`model.icons[name]`), or a bare variants map. */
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
  /**
   * From 0 (sharp) to 1 (round). The default is the authored roundness of
   * the master (0.5 when it has none), which changes nothing.
   */
  roundness?: number | null;
  colors?: IconColors;
  /** Accessible name. Without a title the svg is decorative. */
  title?: string;
  /** The model the icon came from: version 3 bytes, a parsed version 3 model or a version 2 model. */
  model?: ModelInput;
  /** A version 2 loop table, when `model` is not given. */
  loops?: number[][];
  quant?: number;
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

export type RoundMode = 'anchor' | 'blend' | 'snap' | 'none' | 'generated';

/** The result of {@link renderIcon}. */
export interface RenderResult {
  /** The full `<svg>` string. */
  svg: string;
  /** Set when an exact master rendered its stored paths. */
  exact?: boolean;
  bounds?: Bounds | null;
  containment?: Containment | null;
  liveArea?: LiveArea | null;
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
  roundness?: number;
  roundMode?: RoundMode | null;
  roundFlag?: string | null;
  roundChanged?: number;
  roundHeld?: number;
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
  const colors = opts.colors || {};
  const ink = colors.ink || DEFAULT_INK;
  const secondary = colors.secondary || DEFAULT_SECONDARY;
  let paths = master.exact
    .map(p => {
      const fill = p.role === 'secondary' ? secondary : ink;
      return (
        '<path d="' +
        escAttr(p.d) +
        '" fill="' +
        escAttr(fill) +
        '"' +
        (p.rule === 'evenodd' ? ' fill-rule="evenodd"' : '') +
        '/>'
      );
    })
    .join('');
  const m = opts.transform;
  if (m) {
    if (Math.abs(m[0] * m[3] - m[1] * m[2]) < DET_EPS) {
      throw new RangeError('degenerate transform matrix (|det| < 1e-6)');
    }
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
    holes: master.surfaces.reduce((n, s) => n + s.holes.length, 0),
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
 * @throws {TypeError} for an invalid size, weight, roundness or icon
 * @throws {RangeError} for a degenerate transform matrix
 * @throws {Error} when the icon has no usable master
 */
export function renderIcon(opts: RenderOptions): RenderResult {
  const warnings: string[] = [];
  let variant = opts.variant || 'outline';
  const size: unknown = opts.size === undefined ? GRID : opts.size;
  const weight: unknown = opts.weight === undefined ? 0 : opts.weight;
  if (typeof size !== 'number' || !isFinite(size) || size <= 0) {
    throw new TypeError('size must be a positive finite number of px');
  }
  if (typeof weight !== 'number' || !isFinite(weight)) {
    throw new TypeError('weight must be a finite number (SVG units)');
  }
  const colors = opts.colors || {};
  const ink = colors.ink || DEFAULT_INK;
  const wash = colors.wash || DEFAULT_WASH;
  const washOpacity =
    colors.washOpacity === undefined
      ? DEFAULT_WASH_OPACITY
      : colors.washOpacity;

  let icon: unknown = opts.icon;
  if (!icon || typeof icon !== 'object') {
    throw new TypeError("icon is required: one icon's data from the model");
  }
  let variants: unknown = variantsOf(icon as SourceIcon);
  if (!variants || typeof variants !== 'object') {
    throw new TypeError('icon has no variants map');
  }
  // A version 3 icon decodes to point loops first. Bytes parse again on
  // every call, so pass a parsed model for repeated renders.
  const model = opts.model;
  if (model && (isBytes(model) ? isV3Bytes(model) : isParsedV3(model))) {
    const parsed = isBytes(model) ? parse(model) : (model as Model);
    icon = decodeV3Icon(parsed, icon as ModelIcon);
    variants = variantsOf(icon as SourceIcon);
  }
  const variantMap = variants as Record<string, SourceVariant>;

  // (a) Select the master or coloring.
  const requestedVariant = variant;
  let coloring: SourceColoring | null = null;
  let source: SourceVariant | undefined = variantMap[variant];
  if (variant === 'duotone') {
    const duotone = variantMap.duotone;
    if (!duotone) {
      warnings.push('icon has no duotone variant; fell back to outline');
      variant = 'outline';
      source = variantMap.outline;
    } else {
      coloring = isMasterVariant(duotone) ? {} : duotone;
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
          'duotone base "' +
            baseName +
            '" missing; fell back to outline master',
        );
      }
    }
  } else if (!source) {
    warnings.push('icon has no ' + variant + ' variant; fell back to outline');
    variant = 'outline';
    source = variantMap.outline;
  }
  if (!isMasterVariant(source)) {
    throw new Error('icon has no usable outline master to render');
  }

  // (a') A master stored exactly renders its source paths unchanged at its
  // own coordinate: no weight change, its own size.
  if (!coloring && source.exact && source.exact.length) {
    const exactSource = source as SourceMaster & {exact: ExactPath[]};
    const ownSize =
      !source.axes || !source.axes.size || source.axes.size === size;
    const canGenerate = source.surfaces.length > 0;
    if ((weight === 0 && ownSize) || !canGenerate) {
      if (!canGenerate && (weight !== 0 || !ownSize)) {
        warnings.push(
          'master has exact data but no topology; rendered ' +
            'unchanged (resolve the request to an anchor master to generate)',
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
  // The loop table of a version 2 icon: opts.model wins, else opts.loops.
  let loops: number[][] | null = null;
  let quant = 10;
  if (model && !isBytes(model) && isV2(model)) {
    loops = model.loops || null;
    quant = model.quant || 10;
  } else if (opts.loops) {
    loops = opts.loops;
    quant = opts.quant || 10;
  }
  let master = decodeMaster(source, loops, quant);
  if (coloring) {
    coloring = decodeColoring(coloring, loops, quant);
  }
  const drawnRoundness = authoredRoundness(master);
  let roundness: unknown =
    opts.roundness === undefined || opts.roundness === null
      ? drawnRoundness
      : opts.roundness;
  if (typeof roundness !== 'number' || !isFinite(roundness)) {
    throw new TypeError(
      'roundness must be a finite number from 0 (sharp) to 1 (round)',
    );
  }
  if (roundness < 0 || roundness > 1) {
    warnings.push('roundness ' + roundness + ' clamped to 0..1');
    roundness = Math.min(1, Math.max(0, roundness));
  }
  const round = roundness as number;
  // (a2) Sharper than drawn: an authored anchor, a blend of two, or the
  // as-drawn master with a flag.
  let roundMode: RoundMode | null = null;
  let roundFlag: string | null = null;
  if (round < drawnRoundness && master.round !== false) {
    const pick = sharpAnchorFor(master, round);
    master = pick.master;
    roundMode = pick.mode;
    roundFlag = pick.flag || null;
    if (roundFlag) {
      warnings.push('roundness ' + round + ': ' + roundFlag);
    }
  }
  const critical = master.critical || null;
  const roundKeep = roundKeepFlags(master, opts.protectDots);
  const roundOptOut = master.round === false;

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

  // (b2) Rounder than drawn. It runs after the weight, so a heavier weight
  // is rounded at its own corners, and before the wash selection, so the
  // wash uses the rounded holes.
  let roundChanged = 0;
  let roundHeld = 0;
  if (round > drawnRoundness && !roundOptOut) {
    roundMode = 'generated';
    const rr = roundMaster(master, round, drawnRoundness, roundKeep, delta);
    master = rr.master;
    roundChanged = rr.changed;
    roundHeld = rr.held;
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

  // (d1) Small-size live area: below 24px drawn small masters remove padding
  // and grow the drawing. The aspect stays; containment then clamps the long axis.
  let liveArea: LiveArea | null = null;
  if (size < GRID && opts.liveArea !== false && master.surfaces.length) {
    const live = liveAreaMatrix(
      master,
      size,
      opts.liveArea || 'uniform',
      opts.safeMargin || 0,
    );
    liveArea = live;
    const m = live.matrix;
    if (m) {
      master = applyMatrix(master, m);
      washLoops = washLoops.map(l => applyMatrixToLoop(l, m));
    }
    if (live.flag) {
      warnings.push(live.flag);
    }
  }

  // (d2) Containment and pixel precision: always the last geometric stage.
  let contained: Containment | null = null;
  if (opts.containment !== false && master.surfaces.length) {
    const c = containMaster(master, size, opts.safeMargin || 0, opts.pixelSnap);
    contained = c;
    const m = c.matrix;
    if (m) {
      master = applyMatrix(master, m);
      washLoops = washLoops.map(l => applyMatrixToLoop(l, m));
    }
    if (c.flag) {
      warnings.push(c.flag);
    }
  }

  // (e) Emit.
  if (!master.surfaces.length) {
    warnings.push(
      'no surfaces left after opsz at size ' +
        size +
        'px; emitting an empty icon',
    );
  }
  const secondary = colors.secondary || DEFAULT_SECONDARY;
  const inner = emitPaths(
    master,
    ink,
    wash,
    washOpacity,
    variant === 'duotone' ? washLoops : [],
    secondary,
  );
  const svg = svgOpen(size, opts) + inner + '</svg>';

  return {
    svg,
    bounds: master.surfaces.length ? masterBounds(master) : null,
    containment: contained,
    liveArea,
    warnings,
    variant,
    requestedVariant,
    size,
    weight,
    delta,
    deltaRequested,
    deltaCapped,
    capReason,
    deadFeatures,
    keptParts,
    surfaces: master.surfaces.length,
    holes: holeCount(master),
    roundness: round,
    roundMode,
    roundFlag,
    roundChanged,
    roundHeld,
  };
}
