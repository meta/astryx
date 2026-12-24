// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file shapeIcon.ts
 * @input The outlines of one icon as path data
 * @output Exports `shapeIcon`: packed drawings, stroke data and fill choice
 * @position TopoIcon playground upload; the slow Lab steps, run in a worker
 */

import {
  defaultFill,
  holes,
} from '../../../../../../../../packages/lab/src/topoicon/generate/fillMorph';
import {
  resolveRoundnessParams,
  type RoundnessData,
} from '../../../../../../../../packages/lab/src/topoicon/generate/roundness';
import {
  AS_DRAWN,
  buildIcon,
  drawingPaths,
  type DrawnStyle,
  type Settings,
} from '../engine';
import {fillFor, strokesFor} from '../precompute';
import {packDrawing, type PackedDrawing} from './encodeModel';
import {
  addDrawing,
  addIcon,
  withoutSpecks,
  emptyLibrary,
  type ConvertedIcon,
  type UploadedLibrary,
} from './uploadedLibrary';

/** One icon to prepare. An icon always has an outline drawing. */
export interface ShapeJob {
  name: string;
  /** Even-odd path data in the 24 unit frame. */
  drawings: Partial<Record<DrawnStyle, string>>;
  /** The stroke width where the file gives one. */
  strokeWidth: number | null;
  /** The usual stroke width of the files, for an icon without strokes. */
  usualWidth: number;
}

export interface IconResult {
  icon: ConvertedIcon | null;
  /** The drawings that could not be converted. */
  failed: DrawnStyle[];
}

/** Ink wider than the widest known stroke is a solid. */
const WIDEST_STROKE = 4;
/** Share of the outline that proves a wide stroke. A solid has wide parts too. */
const WIDE_SHARE = 0.4;
/** The width of a stroke may differ by this share of it, for thin strokes. */
const WIDTH_SPREAD = 0.3;

/**
 * Reads the strokes of a drawing. Without a known width, the graph measures it.
 * The graph throws for a few drawings. Their corners stay as drawn.
 */
function readStrokes(
  library: UploadedLibrary,
  name: string,
  style: DrawnStyle,
  knownWidth: number | null,
): {data: RoundnessData | undefined; width: number | null} {
  const read = (level: Record<string, number>): RoundnessData | undefined => {
    try {
      return strokesFor(library, name, style, resolveRoundnessParams(level));
    } catch {
      return undefined;
    }
  };
  const withWidth = (width: number): RoundnessData | undefined =>
    read({
      strokeWidth: width,
      widthTolerance: Math.min(0.45, width * WIDTH_SPREAD),
    });
  if (knownWidth) {
    return {data: withWidth(knownWidth), width: knownWidth};
  }
  const measured = read({});
  if (measured && measured.width !== null) {
    return {data: measured, width: measured.width};
  }
  const wide = read({
    maxStrokeWidth: WIDEST_STROKE,
    minStrokeShare: WIDE_SHARE,
  });
  return wide && wide.width !== null
    ? {data: wide, width: wide.width}
    : {data: read({solidStrokeWidth: library.strokeWidth}), width: null};
}

/** The fill of an icon without a filled drawing: its wide holes close. */
function usualFill(library: UploadedLibrary, name: string): number {
  return defaultFill(holes(drawingPaths(library, name, 'outline'))).reduce(
    (mask, id) => mask + 2 ** id,
    0,
  );
}

/** Settings far apart. An icon that one of them breaks would stop the page. */
const PROOFS: ReadonlyArray<Partial<Settings>> = [
  {sharpness: 1, squareEnds: 1, weight: 900},
  {sharpness: -1, weight: 100, style: 'duotone'},
  {style: 'filled', fillFrom: 'drawn', sharpness: 1, isPixel: true},
];

function canMorph(icon: ConvertedIcon, usualWidth: number): boolean {
  const library = emptyLibrary(usualWidth);
  addIcon(library, icon);
  try {
    return PROOFS.every(change => {
      const {ink} = buildIcon(library, icon.name, {...AS_DRAWN, ...change});
      return !/NaN|Infinity|undefined/.test(ink);
    });
  } catch {
    return false;
  }
}

/** Prepares one icon. */
export function shapeIcon(job: ShapeJob): IconResult {
  const {name, usualWidth} = job;
  const library = emptyLibrary(usualWidth);
  const drawings: ConvertedIcon['drawings'] = {};
  const failed: DrawnStyle[] = [];
  for (const style of ['outline', 'filled'] as const) {
    const d = job.drawings[style];
    if (d === undefined) {
      continue;
    }
    let packed: PackedDrawing | null;
    try {
      packed = packDrawing(withoutSpecks(d));
    } catch {
      packed = null;
    }
    if (packed) {
      drawings[style] = packed;
      addDrawing(library, name, style, packed);
    } else {
      failed.push(style);
    }
  }
  if (!drawings.outline) {
    return {icon: null, failed};
  }
  const {data, width} = readStrokes(library, name, 'outline', job.strokeWidth);
  const strokes: ConvertedIcon['strokes'] = {};
  if (data) {
    strokes.outline = data;
  }
  const solid = drawings.filled && readStrokes(library, name, 'filled', null);
  if (solid && solid.data) {
    strokes.filled = solid.data;
  }
  const icon: ConvertedIcon = {
    name,
    drawings,
    strokes,
    fill: drawings.filled
      ? fillFor(library, name)
      : width === null
        ? null
        : {mask: usualFill(library, name)},
    strokeWidth: width,
  };
  if (canMorph(icon, usualWidth)) {
    return {icon, failed};
  }
  const plain = {...icon, strokes: {}};
  return canMorph(plain, usualWidth)
    ? {icon: plain, failed}
    : {icon: null, failed: ['outline']};
}
