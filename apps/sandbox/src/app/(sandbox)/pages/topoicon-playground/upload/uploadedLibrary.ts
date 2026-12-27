// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file uploadedLibrary.ts
 * @input Packed drawings of uploaded icons and their shape data
 * @output Exports `emptyLibrary`, `addDrawing`, `addIcon`, `finishLibrary`
 *   and the form of a converted icon
 * @position TopoIcon playground upload; makes the library that engine.ts draws
 *
 * While icons arrive, the library grows in memory. `finishLibrary` writes the
 * model file and opens it, so the page shows what a person can download.
 */

import {parse} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {
  resolveRoundnessParams,
  type RoundnessData,
} from '../../../../../../../../packages/lab/src/topoicon/generate/roundness';
import {signedArea} from '../../../../../../../../packages/lab/src/topoicon/generate/geometry';
import {flattenSegment} from '../../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import type {LoopRecord} from '../../../../../../../../packages/lab/src/topoicon/format/types';
import {
  openLibrary,
  type DrawnStyle,
  type FillMatch,
  type IconLibrary,
} from '../engine';
import {encodeModel, QUANT, type PackedDrawing} from './encodeModel';

export interface ConvertedIcon {
  name: string;
  drawings: Partial<Record<DrawnStyle, PackedDrawing>>;
  strokes: Partial<Record<DrawnStyle, RoundnessData>>;
  fill: FillMatch | null;
  /** Null for a solid icon, which has no stroke of its own. */
  strokeWidth: number | null;
}

/** A smaller contour is a leftover of joining shapes, not a drawing. */
const LEAST_AREA = 0.002;
const USUAL_STROKE = 2;

/** An uploaded library can get more icons while the page shows it. */
export interface UploadedLibrary extends IconLibrary {
  names: string[];
  strokeWidths: Record<string, number>;
  icons: ConvertedIcon[];
  /** The model file, when all icons are there. */
  bytes: Uint8Array<ArrayBuffer> | null;
}

// A file can have any name, such as "constructor".
const record = <T>(): Record<string, T> => Object.create(null);

export function emptyLibrary(strokeWidth = USUAL_STROKE): UploadedLibrary {
  return {
    strokeWidth,
    strokeWidths: record(),
    names: [],
    icons: [],
    bytes: null,
    shapes: {strokes: record(), fills: record()},
    model: {
      format: 'topo-icon-model',
      version: 0,
      grid: 24,
      quant: QUANT,
      sources: {},
      loops: [],
      icons: record(),
      _decodedLoops: [],
    },
    params: resolveRoundnessParams({solidStrokeWidth: strokeWidth}),
    drawings: new Map(),
    areas: new Map(),
  };
}

function areaOf(contour: string): number {
  return Math.abs(
    signedArea(
      parse(contour).flatMap(s =>
        s.kind === 'M' || s.kind === 'Z' ? [s.end] : flattenSegment(s),
      ),
    ),
  );
}

/** Path data without the leftovers of joining shapes. */
export const withoutSpecks = (d: string): string =>
  (d.match(/M[^M]*/g) ?? [])
    .filter(contour => areaOf(contour) >= LEAST_AREA)
    .join('');

/** Adds one drawing to the model of a library. */
export function addDrawing(
  {model}: IconLibrary,
  name: string,
  style: DrawnStyle,
  {surfaces}: PackedDrawing,
): void {
  const add = (loop: LoopRecord): number => model.loops.push(loop) - 1;
  model.icons[name] ??= {variants: {}};
  model.icons[name].variants[style] = {
    surfaces: surfaces.map(({outer, holes, depth}) => ({
      outer: add(outer),
      holes: holes.map(add),
      depth,
    })),
    critical: null,
  };
}

/** Adds a converted icon. The names are not sorted until `snapshot`. */
export function addIcon(library: UploadedLibrary, icon: ConvertedIcon): void {
  const {name, drawings, strokes, fill, strokeWidth} = icon;
  for (const style of ['outline', 'filled'] as const) {
    const drawing = drawings[style];
    if (drawing) {
      addDrawing(library, name, style, drawing);
    }
  }
  library.shapes.strokes[name] = strokes;
  if (fill) {
    library.shapes.fills[name] = fill;
  }
  if (strokeWidth !== null) {
    library.strokeWidths[name] = strokeWidth;
  }
  library.icons.push(icon);
  library.names.push(name);
}

/** A copy for the page to show. It shares the icons, which do not change. */
export function snapshot(library: UploadedLibrary): UploadedLibrary {
  return {
    ...library,
    names: [...library.names].sort((a, b) =>
      a.localeCompare(b, 'en', {numeric: true}),
    ),
  };
}

/**
 * Writes the model file and opens it. Solid icons get the usual stroke width of
 * the others.
 */
export function finishLibrary(library: UploadedLibrary): UploadedLibrary {
  const widths = Object.values(library.strokeWidths).sort((a, b) => a - b);
  const strokeWidth = widths[widths.length >> 1] ?? library.strokeWidth;
  const strokes = record<Partial<Record<DrawnStyle, RoundnessData>>>();
  for (const [name, drawn] of Object.entries(library.shapes.strokes)) {
    strokes[name] =
      name in library.strokeWidths
        ? drawn
        : Object.fromEntries(
            Object.entries(drawn).map(([style, data]) => [
              style,
              {...data, width: strokeWidth},
            ]),
          );
  }
  const bytes = encodeModel(
    [...library.icons]
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map(({name, drawings, strokeWidth: own}) => ({
        name,
        variants: Object.fromEntries(
          Object.entries(drawings).map(([style, drawing]) => [
            style,
            // A filled drawing has no stroke, so it stands for every weight.
            {drawing, strokeWidth: style === 'outline' ? own : null},
          ]),
        ),
      })),
  );
  return snapshot({
    ...library,
    ...openLibrary(bytes, strokeWidth, {...library.shapes, strokes}),
    names: library.names,
    bytes,
  });
}
