// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pixel.ts
 * @input A decoded master (surfaces on the 24-unit frame) and grid options
 * @output Exports pixelate, cellsToPath, cellCounters and coverage
 * @position Internal to Lab; the pixel-grid style of the topoicon renderer
 *
 * Draws a glyph on a coarse grid of square cells. It keeps every part, keeps
 * parts connected, keeps counters open and keeps mirror symmetry. Emit the
 * path with shape-rendering="crispEdges" for hard pixel edges.
 */

import type {Loop, Surface} from '../format/types';

/** Coverage samples per cell side. */
const SAMPLES = 6;

/** Options for {@link pixelate}. */
export interface PixelateOptions {
  /** Cells across the 24-unit frame. Default 12. */
  grid?: number;
  /** Coverage that makes a cell ink. Default scales with the stroke. */
  threshold?: number;
  /** Stroke width in units. Default 2. */
  stroke?: number;
  /** Mirror symmetry: `'auto'` (default) detects it. */
  symmetric?: 'auto' | boolean;
}

/** The result of {@link pixelate}. */
export interface PixelResult {
  grid: number;
  /** One flag per cell, row-major. */
  cells: Uint8Array;
  /** An SVG path in the 24-unit frame. */
  d: string;
  flags: string[];
  symmetric: boolean;
}

type Bounds = [number, number, number, number];
type CellSource = Pick<Surface, 'outer' | 'holes'>;

function inside(x: number, y: number, poly: Loop): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a[1] > y !== b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

function bounds(poly: Loop): Bounds {
  const b: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of poly) {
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

function mirrorIndex(k: number, grid: number): number {
  return Math.floor(k / grid) * grid + (grid - 1 - (k % grid));
}

/**
 * Coverage of each cell by the regions (outer minus holes), in [0, 1].
 */
export function coverage(
  regions: readonly CellSource[],
  grid: number,
): Float32Array {
  const cov = new Float32Array(grid * grid);
  const size = 24 / grid;
  const step = size / SAMPLES;
  for (const rg of regions) {
    const b = bounds(rg.outer);
    const c0 = Math.max(0, Math.floor(b[0] / size));
    const c1 = Math.min(grid - 1, Math.floor(b[2] / size));
    const r0 = Math.max(0, Math.floor(b[1] / size));
    const r1 = Math.min(grid - 1, Math.floor(b[3] / size));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        let hit = 0;
        for (let sy = 0; sy < SAMPLES; sy++) {
          for (let sx = 0; sx < SAMPLES; sx++) {
            const x = c * size + (sx + 0.5) * step;
            const y = r * size + (sy + 0.5) * step;
            if (!inside(x, y, rg.outer)) {
              continue;
            }
            let inHole = false;
            for (let h = 0; h < rg.holes.length && !inHole; h++) {
              inHole = inside(x, y, rg.holes[h]);
            }
            if (!inHole) {
              hit++;
            }
          }
        }
        if (hit) {
          cov[r * grid + c] = Math.min(
            1,
            cov[r * grid + c] + hit / (SAMPLES * SAMPLES),
          );
        }
      }
    }
  }
  return cov;
}

function mirrorScore(cov: Float32Array, grid: number): number {
  let num = 0,
    den = 0;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const a = cov[r * grid + c],
        b = cov[r * grid + (grid - 1 - c)];
      num += Math.min(a, b);
      den += Math.max(a, b);
    }
  }
  return den ? num / den : 1;
}

/**
 * Draws a master on a grid of square cells.
 *
 * A cell is ink when its coverage reaches the threshold. A stroke thinner
 * than a cell lowers the threshold, so thin stems still reach the grid.
 */
export function pixelate(
  master: {surfaces?: readonly CellSource[]},
  options?: PixelateOptions,
): PixelResult {
  const o = options ?? {};
  const grid = o.grid || 12;
  const cellU = 24 / grid;
  // A stroke thinner than a cell cannot reach half coverage.
  const strokeCells = (o.stroke || 2) / cellU;
  const threshold =
    o.threshold === undefined
      ? Math.max(0.2, 0.45 * Math.min(1, strokeCells))
      : o.threshold;
  const surfaces = master.surfaces ?? [];
  const cov = coverage(surfaces, grid);
  const flags: string[] = [];
  const symmetric =
    o.symmetric === 'auto' || o.symmetric === undefined
      ? mirrorScore(cov, grid) > 0.92
      : !!o.symmetric;
  const dec = new Float32Array(cov.length);
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const v = cov[r * grid + c];
      dec[r * grid + c] = symmetric
        ? (v + cov[r * grid + (grid - 1 - c)]) / 2
        : v;
    }
  }
  const cells = new Uint8Array(cov.length);
  for (let i = 0; i < cov.length; i++) {
    cells[i] = dec[i] >= threshold ? 1 : 0;
  }

  // Thin to one cell across: drop low-coverage cells that do not change the
  // topology, weakest first.
  const order: number[] = [];
  for (let q = 0; q < cells.length; q++) {
    if (cells[q] && dec[q] < 0.5) {
      order.push(q);
    }
  }
  order.sort((a, b) => dec[a] - dec[b]);
  for (const k of order) {
    const mk = mirrorIndex(k, grid);
    if (!cells[k] || !simplePoint(cells, grid, k)) {
      continue;
    }
    cells[k] = 0;
    if (symmetric && mk !== k && cells[mk]) {
      if (simplePoint(cells, grid, mk)) {
        cells[mk] = 0;
      } else {
        cells[k] = 1;
      }
    }
  }

  // Every part keeps at least one cell: its best covered one.
  surfaces.forEach((s, si) => {
    const pc = coverage([s], grid);
    let best = -1,
      bv = 0,
      any = false;
    for (let k = 0; k < pc.length; k++) {
      if (pc[k] > 0 && cells[k]) {
        any = true;
      }
      if (pc[k] > bv) {
        bv = pc[k];
        best = k;
      }
    }
    if (!any && best >= 0) {
      cells[best] = 1;
      if (symmetric) {
        cells[mirrorIndex(best, grid)] = 1;
      }
      flags.push('part ' + si + ' kept with one cell');
    }
  });

  // Every part stays connected: bridge its pieces with the shortest path over
  // cells the part covers.
  surfaces.forEach((s, si) => {
    const pc = coverage([s], grid);
    for (let guard = 0; guard < grid * 2; guard++) {
      const comp = components(cells, grid, pc);
      if (comp.count <= 1) {
        break;
      }
      const prev = new Int32Array(cells.length).fill(-2);
      const queue: number[] = [];
      let head = 0,
        hit = -1;
      for (let k = 0; k < cells.length; k++) {
        if (comp.label[k] === 1) {
          prev[k] = -1;
          queue.push(k);
        }
      }
      while (head < queue.length && hit < 0) {
        const cur = queue[head++];
        const r = Math.floor(cur / grid),
          c = cur % grid;
        for (let dr = -1; dr <= 1 && hit < 0; dr++) {
          for (let dc = -1; dc <= 1 && hit < 0; dc++) {
            const rr = r + dr,
              cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= grid || cc >= grid) {
              continue;
            }
            const j2 = rr * grid + cc;
            if (prev[j2] !== -2 || pc[j2] <= 0) {
              continue;
            }
            prev[j2] = cur;
            if (comp.label[j2] > 1) {
              hit = j2;
            } else {
              queue.push(j2);
            }
          }
        }
      }
      if (hit < 0) {
        break;
      }
      for (let at = prev[hit]; at >= 0 && comp.label[at] !== 1; at = prev[at]) {
        cells[at] = 1;
        if (symmetric) {
          cells[mirrorIndex(at, grid)] = 1;
        }
      }
      flags.push('part ' + si + ' bridged');
    }
  });

  // Every counter of at least one cell keeps an empty cell: its least covered.
  const cellArea = (24 / grid) * (24 / grid);
  for (const s of surfaces) {
    s.holes.forEach((h, hi) => {
      let a = 0;
      for (let k = 0; k < h.length; k++) {
        const p = h[k],
          q = h[(k + 1) % h.length];
        a += p[0] * q[1] - q[0] * p[1];
      }
      if (Math.abs(a / 2) < cellArea) {
        return;
      }
      const hb = bounds(h);
      const size = 24 / grid;
      let open = false,
        best = -1,
        bv = 2;
      const rEnd = Math.min(grid - 1, Math.floor(hb[3] / size));
      const cEnd = Math.min(grid - 1, Math.floor(hb[2] / size));
      for (let r2 = Math.max(0, Math.floor(hb[1] / size)); r2 <= rEnd; r2++) {
        for (let c2 = Math.max(0, Math.floor(hb[0] / size)); c2 <= cEnd; c2++) {
          const cx = (c2 + 0.5) * size,
            cy = (r2 + 0.5) * size;
          if (!inside(cx, cy, h)) {
            continue;
          }
          const k2 = r2 * grid + c2;
          if (!cells[k2]) {
            open = true;
          }
          if (dec[k2] < bv) {
            bv = dec[k2];
            best = k2;
          }
        }
      }
      if (!open && best >= 0) {
        cells[best] = 0;
        if (symmetric) {
          cells[mirrorIndex(best, grid)] = 0;
        }
        flags.push('counter ' + hi + ' kept open');
      }
    });
  }
  return {grid, cells, d: cellsToPath(cells, grid), flags, symmetric};
}

/**
 * A cell is a simple point when its removal keeps the topology: it touches
 * paper on a side, and its ink neighbours form one connected run.
 */
function simplePoint(cells: Uint8Array, grid: number, k: number): boolean {
  const r = Math.floor(k / grid),
    c = k % grid;
  const at = (dr: number, dc: number): number => {
    const rr = r + dr,
      cc = c + dc;
    return rr >= 0 && cc >= 0 && rr < grid && cc < grid && cells[rr * grid + cc]
      ? 1
      : 0;
  };
  if (at(-1, 0) && at(1, 0) && at(0, -1) && at(0, 1)) {
    return false;
  }
  const ring = [
    at(-1, -1),
    at(-1, 0),
    at(-1, 1),
    at(0, 1),
    at(1, 1),
    at(1, 0),
    at(1, -1),
    at(0, -1),
  ];
  const inkCount = ring.reduce((a, b) => a + b, 0);
  // An end or an island stays.
  if (inkCount < 2) {
    return false;
  }
  let runs = 0;
  for (let i = 0; i < 8; i++) {
    if (!ring[i] && ring[(i + 1) % 8]) {
      runs++;
    }
  }
  return runs === 1;
}

/** 8-connected components of the ink cells that a part covers. */
function components(
  cells: Uint8Array,
  grid: number,
  pc: Float32Array,
): {count: number; label: Int32Array} {
  const label = new Int32Array(cells.length);
  let count = 0;
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i] || pc[i] <= 0 || label[i]) {
      continue;
    }
    count++;
    const stack = [i];
    label[i] = count;
    let k = stack.pop();
    while (k !== undefined) {
      const r = Math.floor(k / grid),
        c = k % grid;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr,
            cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= grid || cc >= grid) {
            continue;
          }
          const j = rr * grid + cc;
          if (cells[j] && pc[j] > 0 && !label[j]) {
            label[j] = count;
            stack.push(j);
          }
        }
      }
      k = stack.pop();
    }
  }
  return {count, label};
}

/**
 * Converts cells to an SVG path, one rectangle per horizontal run of ink.
 */
export function cellsToPath(cells: ArrayLike<number>, grid: number): string {
  const size = 24 / grid;
  const out: string[] = [];
  const f = (v: number): number => +(v * size).toFixed(3);
  for (let r = 0; r < grid; r++) {
    let c = 0;
    while (c < grid) {
      if (!cells[r * grid + c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < grid && cells[r * grid + c]) {
        c++;
      }
      out.push(
        'M' +
          f(start) +
          ' ' +
          f(r) +
          'H' +
          f(c) +
          'V' +
          f(r + 1) +
          'H' +
          f(start) +
          'Z',
      );
    }
  }
  return out.join('');
}

/**
 * Counts the counters of a cell image: 4-connected empty regions that do not
 * touch the border.
 */
export function cellCounters(cells: ArrayLike<number>, grid: number): number {
  const seen = new Uint8Array(cells.length);
  let count = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] || seen[i]) {
      continue;
    }
    const stack = [i];
    let border = false;
    seen[i] = 1;
    let k = stack.pop();
    while (k !== undefined) {
      const r = Math.floor(k / grid),
        c = k % grid;
      if (r === 0 || c === 0 || r === grid - 1 || c === grid - 1) {
        border = true;
      }
      const near: Array<[number, number]> = [
        [r - 1, c],
        [r + 1, c],
        [r, c - 1],
        [r, c + 1],
      ];
      for (const [nr, nc] of near) {
        if (nr < 0 || nc < 0 || nr >= grid || nc >= grid) {
          continue;
        }
        const j = nr * grid + nc;
        if (!cells[j] && !seen[j]) {
          seen[j] = 1;
          stack.push(j);
        }
      }
      k = stack.pop();
    }
    if (!border) {
      count++;
    }
  }
  return count;
}
