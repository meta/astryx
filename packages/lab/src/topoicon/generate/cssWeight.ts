// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cssWeight.ts
 * @input A decoded glyph, a variant and a pixel size
 * @output Exports cssWeightDrawing and CssWeightDrawing
 * @position Internal to Lab; the drawing whose weight CSS sets with an
 *   outline, used by IconNext
 *
 * The drawing is the lightest weight of the standard set. An outline on its
 * ink adds the rest of the weight, up to the widest outline that keeps every
 * gap and counter open.
 */

import {emitInk, emitWash, outlinePaint} from './emit';
import {masterBounds} from './geometry';
import type {SetGlyph} from './glyphTypes';
import {isDot} from './offset';
import {
  drawGlyph,
  fitGlyph,
  fitMatrix,
  selectGlyph,
  type GlyphSource,
  type SourceIcon,
} from './renderer';

/** Offset from the drawn weight (500) to the lightest (300) and heaviest (700), in units. */
const LIGHTEST = -0.25;
const HEAVIEST = 0.25;

export interface CssWeightDrawing {
  /** Wash and dots, which keep their shape at every weight. */
  fixed: string;
  /** Ink that takes the outline. */
  weighted: string;
  /** Fits the drawing in the frame at the size, after the outline. */
  matrix: string | undefined;
  /** The widest outline, in units, before a gap or counter closes. */
  maxOutline: number;
}

/** Whether an outline can give the glyph every weight. */
function takesOutline(
  glyph: SetGlyph,
  {variant, master, coloring}: GlyphSource,
): boolean {
  const style = coloring?.base ?? variant;
  const isDrawnPerWeight =
    glyph.deltas !== undefined ||
    Object.keys(glyph.variants).some(
      name => name !== style && name.split(/[@/]/)[0] === style,
    );
  return (
    master.critical !== null &&
    !master.exact?.length &&
    !isDrawnPerWeight &&
    // Heavier filled glyphs open their knockouts; an outline closes them.
    !/filled/.test(style)
  );
}

/** The drawing for a glyph whose weight CSS can set, or null. */
export function cssWeightDrawing(
  glyph: SetGlyph,
  variant: string,
  size: number,
): CssWeightDrawing | null {
  const source = selectGlyph(glyph as SourceIcon, variant);
  if (!takesOutline(glyph, source)) {
    return null;
  }
  const lightest = drawGlyph(source, {size, weight: LIGHTEST});
  const heaviest = drawGlyph(source, {size, weight: HEAVIEST});
  const drawn = drawGlyph(source, {size});
  const matrix = fitMatrix(fitGlyph(masterBounds(drawn.master), size));
  const {surfaces} = lightest.master;
  // A glyph made only of dots changes weight.
  const isFixed = surfaces.every(isDot) ? () => false : isDot;
  return {
    fixed: emitWash(lightest.washLoops) + emitInk(surfaces.filter(isFixed)),
    weighted: emitInk(
      surfaces.filter(s => !isFixed(s)),
      {},
      outlinePaint,
    ),
    matrix:
      matrix === null
        ? undefined
        : `matrix(${matrix.map(n => Number(n.toFixed(4))).join(' ')})`,
    maxOutline: Math.max(0, 2 * (heaviest.delta - lightest.delta)),
  };
}
