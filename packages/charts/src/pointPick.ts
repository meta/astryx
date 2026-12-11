// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointPick.ts
 * @input Series definitions, resolved layout points, chart data, the x scale
 *   and the plot size
 * @output Dot geometry registration for the built-in dot marks, point-mode
 *   classification, dot eligibility, and an exact index that finds the
 *   nearest eligible dot within reach
 * @position Package-private. Dot factories register their geometry; the
 *   tooltip classifies the chart and queries the index. Package copies share
 *   the registry through a versioned key.
 */

import {chartsSlot} from './sharedSlot';
import type {ChartScale, ResolvedPoint, SeriesDef} from './types';
import {isUtilityMarkType} from './types';
import {isBandScale, xPixel} from './utils';

/** Where a dot mark paints: inside the chart's SVG, or on the WebGL overlay. */
export type DotSurface = 'svg' | 'webgl-overlay';

export interface DotGeometry {
  /** Painted radius in CSS px. */
  readonly radius: number;
  readonly surface: DotSurface;
}

interface DotRecord {
  readonly geometry: DotGeometry;
  /** The overlay canvas a WebGL-overlay mark paints into while it is mounted. */
  canvas: Element | null;
}

/** Distance in CSS px past a dot's painted radius that still picks it. */
export const POINT_REACH_PADDING = 8;

interface PickRegistry {
  readonly records: WeakMap<object, DotRecord>;
  /** Changes whenever an overlay canvas attaches or detaches. */
  overlayVersion: number;
}

// Copies of Charts share one registry per realm.
// Resolve the slot once. If it holds a value of another shape, this copy
// keeps one registry of its own.
const pickRegistry: PickRegistry = chartsSlot(
  'point-pick/registry',
  1,
  (): PickRegistry => ({records: new WeakMap(), overlayVersion: 0}),
  (value): value is PickRegistry =>
    typeof value === 'object' &&
    value !== null &&
    (value as PickRegistry).records instanceof WeakMap &&
    typeof (value as PickRegistry).overlayVersion === 'number',
);

function registry(): WeakMap<object, DotRecord> {
  return pickRegistry.records;
}

/** Records the dot geometry of the exact series definition a factory returns. */
export function registerDotGeometry(
  def: SeriesDef,
  geometry: DotGeometry,
): void {
  registry().set(def, {geometry, canvas: null});
}

/** The dot geometry a built-in dot factory registered for `def`, if any. */
export function readDotGeometry(def: SeriesDef): DotGeometry | undefined {
  return registry().get(def)?.geometry;
}

/**
 * Records the overlay canvas a WebGL-overlay dot series paints into, so ties
 * follow the canvases' actual stacking. Returns the cleanup for unmount.
 */
export function attachOverlayCanvas(
  def: SeriesDef,
  canvas: Element,
): () => void {
  const record = registry().get(def);
  if (!record) {
    return () => {};
  }
  record.canvas = canvas;
  pickRegistry.overlayVersion++;
  return () => {
    if (record.canvas === canvas) {
      record.canvas = null;
    }
    pickRegistry.overlayVersion++;
  };
}

/**
 * A number that changes whenever an overlay canvas attaches or detaches, so an
 * index built under one canvas stacking is rebuilt under the next.
 */
export function overlayStackVersion(): number {
  return pickRegistry.overlayVersion;
}

/** The overlay canvas a WebGL-overlay series paints into, while it is mounted. */
export function readOverlayCanvas(def: SeriesDef): Element | null {
  const canvas = registry().get(def)?.canvas ?? null;
  return canvas?.isConnected ? canvas : null;
}

/**
 * Whether the chart describes one dot: it has at least one primary series,
 * and every primary series came from a built-in dot factory. Utility
 * annotations never count.
 */
export function isPointModeChart(series: readonly SeriesDef[]): boolean {
  let primary = 0;
  for (const s of series) {
    if (isUtilityMarkType(s.type)) {
      continue;
    }
    if (readDotGeometry(s) == null) {
      return false;
    }
    primary++;
  }
  return primary > 0;
}

/** One dot that the pointer can pick. */
export interface PointCandidate {
  readonly series: SeriesDef;
  readonly dataIndex: number;
  readonly px: number;
  readonly py: number;
  readonly radius: number;
  /** Larger is drawn later, on top. */
  readonly rank: number;
}

export interface EligibilityContext {
  readonly data: readonly Record<string, unknown>[];
  readonly xKey: string;
  readonly xScale: ChartScale;
  /** Plot width and height in CSS px; the plot clip is [0, width] x [0, height]. */
  readonly width: number;
  readonly height: number;
}

/**
 * A null, undefined, boolean or blank x is missing. A mark can still draw it,
 * at 0 or 1 on a continuous scale or as its own category on a band scale.
 */
function isMissingX(x: unknown): boolean {
  return (
    x == null ||
    typeof x === 'boolean' ||
    (typeof x === 'string' && x.trim() === '')
  );
}

/**
 * Whether one resolved point of a dot series can be picked: Chart places its x
 * on the plot (a number, a `Date` or a numeric string through a continuous
 * scale, or a category on a band scale), its raw y is a finite number, its
 * center is finite, its radius is finite and positive, and its painted disc
 * overlaps the plot clip by more than an edge. A dot a mark paints for a
 * missing value is never eligible; how the mark paints it does not change.
 */
export function isEligibleDot(
  def: SeriesDef,
  point: ResolvedPoint,
  radius: number,
  ctx: EligibilityContext,
): boolean {
  const datum = ctx.data[point.dataIndex];
  if (!datum) {
    return false;
  }
  const raw = datum[def.dataKeys[0]];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return false;
  }
  if (!Number.isFinite(point.px) || !Number.isFinite(point.py)) {
    return false;
  }
  const x = datum[ctx.xKey];
  if (isMissingX(x)) {
    return false;
  }
  if (isBandScale(ctx.xScale)) {
    if (ctx.xScale(String(x)) == null) {
      return false;
    }
  } else if (!Number.isFinite(xPixel(datum, ctx.xKey, ctx.xScale))) {
    return false;
  }
  if (!Number.isFinite(radius) || radius <= 0) {
    return false;
  }
  // A zero-area clip shows no dot. A disc that only touches the clip edge
  // shows no area.
  if (!(ctx.width > 0) || !(ctx.height > 0)) {
    return false;
  }
  const nearestX = Math.min(Math.max(point.px, 0), ctx.width);
  const nearestY = Math.min(Math.max(point.py, 0), ctx.height);
  const dx = point.px - nearestX;
  const dy = point.py - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Orders dot series as they are drawn: SVG series in series order, then
 * WebGL-overlay series above them in the order their canvases stack.
 */
function paintOrder(series: readonly SeriesDef[]): SeriesDef[] {
  const svg: SeriesDef[] = [];
  const overlay: SeriesDef[] = [];
  for (const s of series) {
    const geometry = readDotGeometry(s);
    if (!geometry || isUtilityMarkType(s.type)) {
      continue;
    }
    (geometry.surface === 'svg' ? svg : overlay).push(s);
  }
  const stacked: {series: SeriesDef; canvas: Element}[] = [];
  for (const s of overlay) {
    const canvas = registry().get(s)?.canvas;
    if (canvas?.isConnected) {
      stacked.push({series: s, canvas});
    }
  }
  // Overlay canvases paint in document order. Without every canvas mounted,
  // series order stands in for it.
  if (overlay.length > 1 && stacked.length === overlay.length) {
    stacked.sort((a, b) =>
      a.canvas.compareDocumentPosition(b.canvas) &
      Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    );
    return [...svg, ...stacked.map(entry => entry.series)];
  }
  return [...svg, ...overlay];
}

/** Every eligible dot of the chart's dot series, with its paint rank. */
export function collectEligibleDots(
  series: readonly SeriesDef[],
  resolved: ReadonlyMap<string, ResolvedPoint[]>,
  ctx: EligibilityContext,
): PointCandidate[] {
  const out: PointCandidate[] = [];
  const ordered = paintOrder(series);
  const stride = ctx.data.length + 1;
  ordered.forEach((s, seriesRank) => {
    const geometry = readDotGeometry(s);
    const points = s._uid ? resolved.get(s._uid) : undefined;
    if (!geometry || !points) {
      return;
    }
    for (const p of points) {
      if (isEligibleDot(s, p, geometry.radius, ctx)) {
        out.push({
          series: s,
          dataIndex: p.dataIndex,
          px: p.px,
          py: p.py,
          radius: geometry.radius,
          rank: seriesRank * stride + p.dataIndex,
        });
      }
    }
  });
  return out;
}

export interface PointIndex {
  readonly size: number;
  /** The nearest candidate whose reach contains (x, y), or null. */
  nearest(x: number, y: number): PointCandidate | null;
}

/**
 * A uniform grid over the candidates. The cell edge is the largest reach, so
 * every candidate that can contain a point lies in the 3 x 3 cells around it,
 * and the query compares exact squared distances.
 */
export function buildPointIndex(
  candidates: readonly PointCandidate[],
): PointIndex {
  let maxReach = 0;
  for (const c of candidates) {
    maxReach = Math.max(maxReach, c.radius + POINT_REACH_PADDING);
  }
  const cell = maxReach > 0 ? maxReach : 1;
  const grid = new Map<string, number[]>();
  candidates.forEach((c, i) => {
    const key = `${Math.floor(c.px / cell)},${Math.floor(c.py / cell)}`;
    const bucket = grid.get(key);
    if (bucket) {
      bucket.push(i);
    } else {
      grid.set(key, [i]);
    }
  });

  return {
    size: candidates.length,
    nearest(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return null;
      }
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      let best: PointCandidate | null = null;
      let bestDistance = Infinity;
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const bucket = grid.get(`${gx},${gy}`);
          if (!bucket) {
            continue;
          }
          for (const i of bucket) {
            const c = candidates[i];
            const dx = c.px - x;
            const dy = c.py - y;
            const distance = dx * dx + dy * dy;
            const reach = c.radius + POINT_REACH_PADDING;
            if (distance > reach * reach) {
              continue;
            }
            if (
              distance < bestDistance ||
              (distance === bestDistance && best != null && c.rank > best.rank)
            ) {
              best = c;
              bestDistance = distance;
            }
          }
        }
      }
      return best;
    },
  };
}
