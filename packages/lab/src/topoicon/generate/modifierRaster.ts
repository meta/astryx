// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modifierRaster.ts
 * @input Base ink loops, a modifier knockout and a target pixel size
 * @output Exports slivers, cellsToRects, knockedInk, roundCutCells and SAMPLES_PER_PX
 * @position Internal to Lab; the raster checks behind modifiers.ts
 *
 * Rasterizes the base ink (even-odd) and a knockout at the target size,
 * 4 x 4 samples per device pixel, in a window around the knockout. It finds
 * slivers (ink next to the knockout thinner than 0.5 px) and small leftover
 * fragments, and measures how much ink a knockout removes.
 */

import type {Loop, Point} from '../format/types';

const GRID = 24;
/** Samples per device pixel on each axis. */
export const SAMPLES_PER_PX = 4;

/** An axis-aligned rectangle `[x0, y0, x1, y1]` in units. */
export type Rect = [number, number, number, number];

/** A sample cell `[ix, iy]` in sample coordinates. */
export type Cell = [number, number];

/** A knockout along polylines, with a round or square cap. */
export interface StrokeKnock {
  kind: 'strokes';
  strokes: Point[][];
  knockoutWidth: number;
  cap?: string;
  /** Rectangles that are also knocked out. */
  extra?: Rect[];
}

/** A circular knockout. */
export interface DiscKnock {
  kind: 'dot' | 'disc';
  cx: number;
  cy: number;
  knockoutR: number;
  extra?: Rect[];
}

export type Knock = StrokeKnock | DiscKnock;

/** A piece of ink left next to a knockout. */
export interface Sliver {
  cells: Cell[];
  reason: 'sliver' | 'fragment';
}

/** Sample values: 0 is empty, 1 is remaining ink, 2 is knocked out. */
interface SampleWindow {
  n: number;
  pitch: number;
  ix0: number;
  iy0: number;
  w: number;
  h: number;
  grid: Uint8Array;
  inkKnocked: number;
}

function distToSegment(x: number, y: number, a: Point, b: Point): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((x - a[0]) * dx + (y - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const ex = a[0] + t * dx - x,
    ey = a[1] + t * dy - y;
  return Math.sqrt(ex * ex + ey * ey);
}

/** A square cap extends the first and last segment by half the width. */
function inSquareCap(
  x: number,
  y: number,
  a: Point,
  b: Point,
  hw: number,
): boolean {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / len,
    uy = dy / len;
  const along = (x - a[0]) * ux + (y - a[1]) * uy;
  const across = Math.abs(-(x - a[0]) * uy + (y - a[1]) * ux);
  return across <= hw && along >= -hw && along <= len + hw;
}

function knockTest(knock: Knock): (x: number, y: number) => boolean {
  const extra = knock.extra ?? [];
  const inExtra = (x: number, y: number): boolean => {
    for (const r of extra) {
      if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) {
        return true;
      }
    }
    return false;
  };
  if (knock.kind !== 'strokes') {
    const r2 = knock.knockoutR * knock.knockoutR;
    return (x, y) => {
      const dx = x - knock.cx,
        dy = y - knock.cy;
      return dx * dx + dy * dy <= r2 || inExtra(x, y);
    };
  }
  const hw = knock.knockoutWidth / 2;
  const lines = knock.strokes;
  return (x, y) => {
    for (const l of lines) {
      for (let j = 0; j + 1 < l.length; j++) {
        if (distToSegment(x, y, l[j], l[j + 1]) <= hw) {
          return true;
        }
      }
      if (knock.cap === 'square') {
        if (inSquareCap(x, y, l[0], l[1], hw)) {
          return true;
        }
        const n = l.length;
        if (inSquareCap(x, y, l[n - 2], l[n - 1], hw)) {
          return true;
        }
      }
    }
    return inExtra(x, y);
  };
}

function knockBounds(knock: Knock): Rect {
  let b: Rect;
  if (knock.kind !== 'strokes') {
    b = [
      knock.cx - knock.knockoutR,
      knock.cy - knock.knockoutR,
      knock.cx + knock.knockoutR,
      knock.cy + knock.knockoutR,
    ];
  } else {
    const reach =
      (knock.knockoutWidth / 2) * (knock.cap === 'square' ? Math.SQRT2 : 1);
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const l of knock.strokes) {
      for (const p of l) {
        b[0] = Math.min(b[0], p[0] - reach);
        b[1] = Math.min(b[1], p[1] - reach);
        b[2] = Math.max(b[2], p[0] + reach);
        b[3] = Math.max(b[3], p[1] + reach);
      }
    }
  }
  for (const r of knock.extra ?? []) {
    b[0] = Math.min(b[0], r[0]);
    b[1] = Math.min(b[1], r[1]);
    b[2] = Math.max(b[2], r[2]);
    b[3] = Math.max(b[3], r[3]);
  }
  return b;
}

/** Samples a window around the knockout, `pad` samples wider on each side. */
function sampleWindow(
  loops: readonly Loop[],
  knock: Knock,
  size: number,
  pad: number,
): SampleWindow {
  const n = Math.round(size * SAMPLES_PER_PX);
  const pitch = GRID / n;
  const kb = knockBounds(knock);
  const ix0 = Math.max(0, Math.floor(kb[0] / pitch) - pad);
  const iy0 = Math.max(0, Math.floor(kb[1] / pitch) - pad);
  const ix1 = Math.min(n - 1, Math.ceil(kb[2] / pitch) + pad);
  const iy1 = Math.min(n - 1, Math.ceil(kb[3] / pitch) + pad);
  const w = ix1 - ix0 + 1,
    h = iy1 - iy0 + 1;
  const inKnock = knockTest(knock);
  const edges: Array<[number, number, number, number]> = [];
  for (const l of loops) {
    for (let i = 0; i < l.length; i++) {
      const a = l[i],
        b = l[(i + 1) % l.length];
      if (a[1] !== b[1]) {
        edges.push([a[0], a[1], b[0], b[1]]);
      }
    }
  }
  const grid = new Uint8Array(Math.max(0, w * h));
  let inkKnocked = 0;
  for (let gy = 0; gy < h; gy++) {
    const y = (iy0 + gy + 0.5) * pitch;
    const xs: number[] = [];
    for (const E of edges) {
      if (E[1] <= y !== E[3] <= y) {
        xs.push(E[0] + ((y - E[1]) * (E[2] - E[0])) / (E[3] - E[1]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let gx = 0; gx < w; gx++) {
      const x = (ix0 + gx + 0.5) * pitch;
      let c = 0;
      for (let k = 0; k < xs.length && xs[k] < x; k++) {
        c++;
      }
      const ink = c % 2 === 1;
      if (inKnock(x, y)) {
        grid[gy * w + gx] = 2;
        if (ink) {
          inkKnocked++;
        }
        continue;
      }
      if (ink) {
        grid[gy * w + gx] = 1;
      }
    }
  }
  return {
    n,
    pitch,
    ix0,
    iy0,
    w,
    h,
    grid,
    inkKnocked: inkKnocked * pitch * pitch,
  };
}

/** Returns the ink area (square units) that the knockout removes. */
export function knockedInk(
  loops: readonly Loop[],
  knock: Knock,
  size: number,
): number {
  return sampleWindow(loops, knock, size, 0).inkKnocked;
}

/**
 * Finds the remaining ink near the knockout that a disc of radius r (units)
 * cannot reach from inside the ink (a morphological opening). Knocking out
 * these cells gives the convex cut corners radius r.
 */
export function roundCutCells(
  loops: readonly Loop[],
  knock: Knock,
  size: number,
  r: number,
): {cells: Cell[]; pitch: number} {
  const S = sampleWindow(
    loops,
    knock,
    size,
    Math.ceil(((r * size) / GRID) * SAMPLES_PER_PX) * 3 + 3,
  );
  const {w, h, grid} = S;
  const rs = r / S.pitch;
  const R = Math.ceil(rs);
  const offs: Cell[] = [];
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy <= rs * rs) {
        offs.push([dx, dy]);
      }
    }
  }
  const inkAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) {
      // Outside the window but inside the frame: treat as ink.
      const gx = S.ix0 + x,
        gy = S.iy0 + y;
      return gx >= 0 && gy >= 0 && gx < S.n && gy < S.n;
    }
    return grid[y * w + x] === 1;
  };
  const centre = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] !== 1) {
        continue;
      }
      let ok = true;
      for (let i = 0; i < offs.length && ok; i++) {
        ok = inkAt(x + offs[i][0], y + offs[i][1]);
      }
      if (ok) {
        centre[y * w + x] = 1;
      }
    }
  }
  const near = (x: number, y: number): boolean => {
    for (const o of offs) {
      const xx = x + 2 * o[0],
        yy = y + 2 * o[1];
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && grid[yy * w + xx] === 2) {
        return true;
      }
    }
    return false;
  };
  const cells: Cell[] = [];
  for (let y2 = 0; y2 < h; y2++) {
    for (let x2 = 0; x2 < w; x2++) {
      if (grid[y2 * w + x2] !== 1) {
        continue;
      }
      let covered = false;
      for (let j = 0; j < offs.length && !covered; j++) {
        const cx = x2 + offs[j][0],
          cy = y2 + offs[j][1];
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) {
          covered = true;
          break;
        }
        if (centre[cy * w + cx]) {
          covered = true;
        }
      }
      if (!covered && near(x2, y2)) {
        cells.push([S.ix0 + x2, S.iy0 + y2]);
      }
    }
  }
  return {cells, pitch: S.pitch};
}

/**
 * Finds the slivers next to a knockout: connected pieces of ink that one
 * 4-neighbour erosion removes entirely. With `minArea` (square units), a
 * piece next to the knockout with less area is a fragment and is reported too.
 */
export function slivers(
  loops: readonly Loop[],
  knock: Knock,
  size: number,
  minArea?: number,
): {slivers: Sliver[]; pitch: number} {
  const S = sampleWindow(loops, knock, size, 3);
  const {n, pitch, ix0, iy0, w, h, grid} = S;
  if (w <= 0 || h <= 0) {
    return {slivers: [], pitch};
  }
  const seen = new Uint8Array(w * h);
  const out: Sliver[] = [];
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) {
      return -1;
    }
    return grid[y * w + x];
  };
  for (let s = 0; s < w * h; s++) {
    if (grid[s] !== 1 || seen[s]) {
      continue;
    }
    const stack = [s];
    const cells: Cell[] = [];
    let touchesKnock = false,
      core = false,
      touchesWindow = false;
    seen[s] = 1;
    let cur = stack.pop();
    while (cur !== undefined) {
      const cx = cur % w,
        cy = (cur - cx) / w;
      cells.push([ix0 + cx, iy0 + cy]);
      let allInk = true;
      const nb: Cell[] = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of nb) {
        const v = at(nx, ny);
        if (v === 2) {
          touchesKnock = true;
        }
        if (v === -1) {
          // The window edge inside the frame: unknown ink lies beyond it.
          const gxw = ix0 + nx,
            gyw = iy0 + ny;
          if (gxw >= 0 && gyw >= 0 && gxw < n && gyw < n) {
            touchesWindow = true;
          } else {
            allInk = false;
          }
        } else if (v !== 1) {
          allInk = false;
        }
        if (v === 1) {
          const ni = ny * w + nx;
          if (!seen[ni]) {
            seen[ni] = 1;
            stack.push(ni);
          }
        }
      }
      if (allInk) {
        core = true;
      }
      cur = stack.pop();
    }
    if (!touchesKnock || touchesWindow) {
      continue;
    }
    if (!core) {
      out.push({cells, reason: 'sliver'});
    } else if (minArea && cells.length * pitch * pitch < minArea) {
      out.push({cells, reason: 'fragment'});
    }
  }
  return {slivers: out, pitch};
}

/** Converts sample cells to rectangles in units, one per run of cells in a row. */
export function cellsToRects(cells: readonly Cell[], pitch: number): Rect[] {
  const rows = new Map<number, number[]>();
  for (const c of cells) {
    const row = rows.get(c[1]);
    if (row) {
      row.push(c[0]);
    } else {
      rows.set(c[1], [c[0]]);
    }
  }
  // Rows go in ascending order, as integer object keys did in the source.
  const ys = [...rows.keys()].sort((a, b) => a - b);
  const rects: Rect[] = [];
  for (const y of ys) {
    const xs = (rows.get(y) ?? []).sort((a, b) => a - b);
    let start = xs[0],
      prev = xs[0];
    for (let i = 1; i <= xs.length; i++) {
      if (i < xs.length && xs[i] === prev + 1) {
        prev = xs[i];
        continue;
      }
      rects.push([
        start * pitch,
        y * pitch,
        (prev + 1) * pitch,
        (y + 1) * pitch,
      ]);
      if (i < xs.length) {
        start = xs[i];
        prev = xs[i];
      }
    }
  }
  return rects;
}
