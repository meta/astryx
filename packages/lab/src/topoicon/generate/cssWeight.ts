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

import type {SetGlyph} from './glyphTypes';
import {type RenderOptions, renderIcon, type SourceIcon} from './renderer';
import type {Coloring, Master} from '../format/types';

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

type Variant = Master | Coloring;

function isMaster(variant: Variant | undefined): variant is Master {
  return variant !== undefined && 'surfaces' in variant;
}

/** The master an outline can make heavier, or null when the glyph needs its own drawings. */
function outlinedMaster(glyph: SetGlyph, variant: string): Master | null {
  const variants = glyph.variants as Readonly<Record<string, Variant>>;
  const requested = variants[variant];
  const style = isMaster(requested) ? variant : (requested?.base ?? variant);
  const master = variants[style];
  const isDrawnPerWeight =
    glyph.deltas !== undefined ||
    Object.keys(variants).some(
      name => name !== style && name.split(/[@/]/)[0] === style,
    );
  return isMaster(master) &&
    master.critical !== null &&
    !master.exact?.length &&
    !isDrawnPerWeight &&
    // Heavier filled glyphs open their knockouts; an outline closes them.
    !/filled/.test(style)
    ? master
    : null;
}

function multiply(a: readonly number[], b: readonly number[]): number[] {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

/** The drawing for a glyph whose weight CSS can set, or null. */
export function cssWeightDrawing(
  glyph: SetGlyph,
  variant: string,
  size: number,
): CssWeightDrawing | null {
  if (outlinedMaster(glyph, variant) === null) {
    return null;
  }
  const base = {icon: glyph as SourceIcon, variant, size};
  const unfitted: RenderOptions = {
    ...base,
    liveArea: false,
    containment: false,
  };
  const lightest = renderIcon({
    ...unfitted,
    weight: LIGHTEST,
    output: 'weightParts',
  });
  if (lightest.parts === undefined) {
    return null;
  }
  const heaviest = renderIcon({
    ...unfitted,
    weight: HEAVIEST,
    output: 'none',
  });
  const drawn = renderIcon({...base, output: 'none'});
  const fit = [drawn.containment?.matrix, drawn.liveArea?.matrix]
    .filter(matrix => matrix != null)
    .reduce<number[] | null>((a, b) => (a === null ? b : multiply(a, b)), null);
  return {
    ...lightest.parts,
    matrix:
      fit === null
        ? undefined
        : `matrix(${fit.map(n => Number(n.toFixed(4))).join(' ')})`,
    maxOutline: Math.max(0, 2 * (heaviest.delta - lightest.delta)),
  };
}
