// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file uploadedLibrary.ts
 * @input Outlines of uploaded icons and their shape data
 * @output Exports `emptyLibrary`, `addDrawing`, `addIcon`, `finishLibrary`
 *   and the form of a converted icon
 * @position TopoIcon playground upload; makes the library that engine.ts draws
 *
 * The library lives in memory only. It has the form of an open model, but it
 * is not a model file: Lab has no public encoder.
 */

import {parse} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {
  resolveRoundnessParams,
  type RoundnessData,
} from '../../../../../../../../packages/lab/src/topoicon/generate/roundness';
import {signedArea} from '../../../../../../../../packages/lab/src/topoicon/generate/geometry';
import {flattenSegment} from '../../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import type {Point} from '../../../../../../../../packages/lab/src/topoicon/format/types';
import {
  partsByNesting,
  type DrawnStyle,
  type FillMatch,
  type IconLibrary,
} from '../engine';

export interface ConvertedIcon {
  name: string;
  /** Even-odd path data in the 24 unit frame. */
  drawings: Partial<Record<DrawnStyle, string>>;
  strokes: Partial<Record<DrawnStyle, RoundnessData>>;
  fill: FillMatch | null;
  /** Null for a solid icon, which has no stroke of its own. */
  strokeWidth: number | null;
}

/** Stored coordinates are whole numbers: this many per unit. */
const QUANT = 1000;
/** A smaller contour is a leftover of joining shapes, not a drawing. */
const LEAST_AREA = 0.002;
const USUAL_STROKE = 2;

/** An uploaded library can get more icons while the page shows it. */
export interface UploadedLibrary extends IconLibrary {
  names: string[];
  strokeWidths: Record<string, number>;
}

// A file can have any name, such as "constructor".
const record = <T>(): Record<string, T> => Object.create(null);

export function emptyLibrary(strokeWidth = USUAL_STROKE): UploadedLibrary {
  return {
    strokeWidth,
    strokeWidths: record(),
    names: [],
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

const stored = ([x, y]: Point): Point => [
  Math.round(x * QUANT),
  Math.round(y * QUANT),
];

function areaOf(contour: string): number {
  return Math.abs(
    signedArea(
      parse(contour).flatMap(s =>
        s.kind === 'M' || s.kind === 'Z' ? [s.end] : flattenSegment(s),
      ),
    ),
  );
}

/** Adds one drawing to the model of a library. Returns false when it has no ink. */
export function addDrawing(
  {model}: IconLibrary,
  name: string,
  style: DrawnStyle,
  d: string,
): boolean {
  const addLoop = (contour: string): number => {
    const [start, ...rest] = parse(contour);
    const segments = rest.flatMap(s => {
      if (s.kind === 'Z' || s.kind === 'A' || s.kind === 'M') {
        return [];
      }
      const points =
        s.kind === 'C'
          ? [s.c1, s.c2, s.end]
          : s.kind === 'Q'
            ? [s.c1, s.end]
            : [s.end];
      return [[points.length - 1, points.map(stored)] as [0 | 1 | 2, Point[]]];
    });
    return (
      model.loops.push({
        n: segments.length,
        start: stored(start.end),
        segments,
      }) - 1
    );
  };
  const contours = (d.match(/M[^M]*/g) ?? []).filter(
    contour => areaOf(contour) >= LEAST_AREA,
  );
  const surfaces = partsByNesting(contours.join('')).map(part => ({
    outer: addLoop(part.outer),
    holes: part.holes.map(addLoop),
  }));
  if (!surfaces.length) {
    return false;
  }
  model.icons[name] ??= {variants: {}};
  model.icons[name].variants[style] = {surfaces, critical: null};
  return true;
}

/** Adds a converted icon. The names are not sorted until `snapshot`. */
export function addIcon(library: UploadedLibrary, icon: ConvertedIcon): void {
  const {name, drawings, strokes, fill, strokeWidth} = icon;
  for (const style of ['outline', 'filled'] as const) {
    const d = drawings[style];
    if (d) {
      addDrawing(library, name, style, d);
    }
  }
  library.shapes.strokes[name] = strokes;
  if (fill) {
    library.shapes.fills[name] = fill;
  }
  if (strokeWidth !== null) {
    library.strokeWidths[name] = strokeWidth;
  }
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

/** Gives the solid icons the usual stroke width of the others. */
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
  return snapshot({
    ...library,
    strokeWidth,
    shapes: {...library.shapes, strokes},
    // A new model tells the page to draw every icon again.
    model: {...library.model},
    drawings: new Map(),
    areas: new Map(),
  });
}
