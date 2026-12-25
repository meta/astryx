// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file precompute.ts
 * @input A packed TopoIcon model and its stroke width
 * @output Exports `precompute`: the shape data that is too slow for the page,
 *   and its steps for one icon
 * @position TopoIcon playground; run by generate-shapes.mjs at build time, and
 *   by the upload worker for icons that a person adds
 */

import type {ExactPath} from '../../../../../../../packages/lab/src/topoicon/format/types';
import {holes} from '../../../../../../../packages/lab/src/topoicon/generate/fillMorph';
import {parse} from '../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {
  strokesOf,
  type RoundnessData,
} from '../../../../../../../packages/lab/src/topoicon/generate/roundness';
import {flattenSegment} from '../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import {
  closeHoles,
  drawingPaths,
  hasStyle,
  openLibrary,
  type DrawnStyle,
  type FillMatch,
  type IconLibrary,
  type LibraryShapes,
} from './engine';

const DRAWN_STYLES: readonly DrawnStyle[] = ['outline', 'filled'];
/** Cells across the frame when two drawings are compared. */
export const RASTER = 192;
/** Only this many holes are tried in every combination. */
const MAX_HOLES = 8;

const round3 = (v: number): number => Math.round(v * 1000) / 1000;

/** The ink of a drawing, sampled at the middle of each cell. */
export function rasterize(paths: readonly ExactPath[]): Uint8Array {
  const cells = new Uint8Array(RASTER * RASTER);
  for (const path of paths) {
    addInk(cells, path);
  }
  return cells;
}

function addInk(cells: Uint8Array, {d, rule}: ExactPath): void {
  const cell = 24 / RASTER;
  const edges = parse(d).flatMap(segment => {
    if (segment.kind === 'M') {
      return [];
    }
    const points =
      segment.kind === 'Z' ? [segment.end] : flattenSegment(segment);
    return points.map((end, i) => [i ? points[i - 1] : segment.p0, end]);
  });
  const rows: Array<Array<{x: number; way: number}>> = Array.from(
    {length: RASTER},
    () => [],
  );
  for (const [a, b] of edges) {
    const [top, bottom] = a[1] < b[1] ? [a[1], b[1]] : [b[1], a[1]];
    // One row more on each side: the test below decides.
    const first = Math.max(0, Math.floor(top / cell - 0.5) - 1);
    const last = Math.min(RASTER - 1, Math.ceil(bottom / cell - 0.5) + 1);
    for (let row = first; row <= last; row++) {
      const y = (row + 0.5) * cell;
      if (a[1] > y !== b[1] > y) {
        rows[row].push({
          x: a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]),
          way: b[1] > a[1] ? 1 : -1,
        });
      }
    }
  }
  for (const [row, crossings] of rows.entries()) {
    crossings.sort((a, b) => a.x - b.x);
    let winding = 0;
    for (let i = 0; i + 1 < crossings.length; i++) {
      winding += rule === 'evenodd' ? 1 : crossings[i].way;
      if (rule === 'evenodd' ? winding % 2 === 0 : winding === 0) {
        continue;
      }
      const from = Math.max(0, Math.ceil(crossings[i].x / cell - 0.5));
      const to = Math.min(RASTER, crossings[i + 1].x / cell - 0.5);
      for (let column = from; column < to; column++) {
        cells[row * RASTER + column] = 1;
      }
    }
  }
}

function overlapOf(a: Uint8Array, b: Uint8Array): number {
  let both = 0;
  let either = 0;
  a.forEach((v, i) => {
    both += v & b[i];
    either += v | b[i];
  });
  return either ? both / either : 0;
}

/** Tries every set of holes and keeps the one nearest to the drawn filled icon. */
function bestFill(
  outline: readonly ExactPath[],
  filled: readonly ExactPath[],
): FillMatch {
  const target = rasterize(filled);
  const bits = holes(outline)
    .slice(0, MAX_HOLES)
    .map(hole => 2 ** hole.id);
  let best = {mask: 0, overlap: 0};
  for (let choice = 0; choice < 2 ** bits.length; choice++) {
    const mask = bits.reduce(
      (sum, bit, i) => (choice & (1 << i) ? sum + bit : sum),
      0,
    );
    const overlap = overlapOf(rasterize(closeHoles(outline, mask)), target);
    if (overlap > best.overlap) {
      best = {mask, overlap};
    }
  }
  return {...best, overlap: round3(best.overlap)};
}

/** The stroke data of one drawing, rounded for storage. */
export function strokesFor(
  library: IconLibrary,
  name: string,
  style: DrawnStyle,
  params = library.params,
): RoundnessData {
  const data = strokesOf(drawingPaths(library, name, style), params);
  return {
    width: data.width === null ? null : round3(data.width),
    contours: data.contours.map(contour => ({
      ends: contour.ends.map(([from, to]) => [round3(from), round3(to)]),
      strokeShare: round3(contour.strokeShare),
    })),
    sharpLimit: data.sharpLimit,
  };
}

/** The best fill of an icon that has both drawings. */
export function fillFor(library: IconLibrary, name: string): FillMatch {
  return bestFill(
    drawingPaths(library, name, 'outline'),
    drawingPaths(library, name, 'filled'),
  );
}

/** Computes the shape data of `names`, or of every icon. */
export function precompute(
  bytes: Uint8Array,
  strokeWidth: number,
  names?: readonly string[],
): LibraryShapes {
  const library = openLibrary(bytes, strokeWidth, {strokes: {}, fills: {}});
  const shapes: LibraryShapes = {strokes: {}, fills: {}};
  for (const name of names ?? library.names) {
    shapes.strokes[name] = {};
    for (const style of DRAWN_STYLES) {
      if (hasStyle(library, name, style)) {
        shapes.strokes[name][style] = strokesFor(library, name, style);
      }
    }
    if (hasStyle(library, name, 'filled')) {
      shapes.fills[name] = fillFor(library, name);
    }
  }
  return shapes;
}
