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
import {
  packDrawing,
  strokeOfWeight,
  weightOfStroke,
  type PackedDrawing,
} from './encodeModel';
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
}

export interface IconResult {
  icon: ConvertedIcon | null;
  /** The drawings that could not be converted. */
  failed: DrawnStyle[];
}

/** Corners of a solid are cut as if it had a stroke this wide. */
const SOLID_STROKE = 2;
/** Ink wider than the widest known stroke is a solid. */
const WIDEST_STROKE = 4;
/** Share of the outline that proves a wide stroke. A solid has wide parts too. */
const WIDE_SHARE = 0.4;
/** The width of a stroke may differ by this share of it, for thin strokes. */
const WIDTH_SPREAD = 0.3;

/**
 * The width that a TopoIcon file keeps. An opened file must give the same
 * shapes as the first upload, so both use this width.
 */
function storedWidth(width: number): number {
  const weight = weightOfStroke(width);
  return weight > 1 ? strokeOfWeight(weight) : width;
}

/**
 * Reads the strokes of a drawing. Without a known width, the graph measures it.
 * The graph throws for a few drawings. Their corners stay as drawn.
 */
function readStrokes(
  library: UploadedLibrary,
  name: string,
  style: DrawnStyle,
  knownWidth: number | null,
  solidWidth = SOLID_STROKE,
): {data: RoundnessData | undefined; width: number | null} {
  const read = (level: Record<string, number>): RoundnessData | undefined => {
    try {
      return strokesFor(library, name, style, resolveRoundnessParams(level));
    } catch {
      return undefined;
    }
  };
  const width =
    knownWidth ??
    read({})?.width ??
    read({maxStrokeWidth: WIDEST_STROKE, minStrokeShare: WIDE_SHARE})?.width;
  if (!width) {
    return {data: read({solidStrokeWidth: solidWidth}), width: null};
  }
  const strokeWidth = storedWidth(width);
  return {
    data: read({
      strokeWidth,
      widthTolerance: Math.min(0.45, strokeWidth * WIDTH_SPREAD),
    }),
    width: strokeWidth,
  };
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

function canMorph(icon: ConvertedIcon): boolean {
  const library = emptyLibrary();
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
  const {name} = job;
  const library = emptyLibrary();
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
  const solid =
    drawings.filled &&
    readStrokes(library, name, 'filled', null, width ?? SOLID_STROKE);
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
  if (canMorph(icon)) {
    return {icon, failed};
  }
  const plain = {...icon, strokes: {}};
  if (canMorph(plain)) {
    return {icon: plain, failed};
  }
  if (drawings.filled) {
    // The filled drawing can be what breaks it.
    const {outline} = job.drawings;
    const alone = shapeIcon({...job, drawings: {outline}});
    if (alone.icon) {
      return {icon: alone.icon, failed: ['filled']};
    }
  }
  return {icon: null, failed: [...failed, 'outline']};
}
