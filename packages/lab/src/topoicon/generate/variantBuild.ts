// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file variantBuild.ts
 * @input A glyph-model icon (variant records of exact paths, morphs, deltas)
 * @output Exports `materialize`, the morph registry `MORPHS` and `keyOf`
 * @position Internal to Lab; builds one variant from the glyph model
 *
 * A variant is its drawn path, or morphs on its source variant plus an
 * optional point delta. A variant without a record uses the set's default
 * morphs, so a glyph stores only overrides, deltas and rare drawn paths.
 */

import {fill, PARAMS as FILL_PARAMS} from './fillMorph';
import {
  PARAMS as MODULATE_PARAMS,
  deltaForWeight,
  resolveParams,
  scalePaths,
  sizeBoost,
  weight,
} from './modulate';
import {decode} from './pointDelta';
import {
  PARAMS as ROUNDNESS_PARAMS,
  resolveRoundnessParams,
  roundness,
  strokesOf,
} from './roundness';
import type {StrokeData} from './strokeGraph';
import type {ExactPath, Morph} from '../format/types';

/** Set-level parameters: one flat table; each morph reads its own names. */
export type SetParams = Readonly<Record<string, number>>;

/**
 * A morph: (paths, its own parameters, the set's parameters, the stored
 * stroke data of these paths) -> paths.
 */
export type MorphFn = (
  paths: readonly ExactPath[],
  params: Readonly<Record<string, number>>,
  setParams?: SetParams,
  strokes?: StrokeData,
) => ExactPath[];

/** How one variant is stored. */
export interface VariantRecord {
  exact?: ExactPath[];
  /** Stroke data of `exact`, from `strokesOf`. */
  strokes?: StrokeData;
  morphs?: Morph[];
  delta?: Uint8Array;
}

export type VariantRecords = Record<string, VariantRecord | undefined>;

/** A decoded model icon, or its variants map. */
export type BuildIcon = {variants: VariantRecords} | VariantRecords;

export interface VariantRequest {
  style?: string;
  weight?: number;
  size?: number;
}

export interface MaterializeOptions {
  /** Set-level parameters (weight modulation, fill and roundness). */
  params?: SetParams;
  /** The style whose anchor every other style's anchor starts from. Default 'outline'. */
  baseStyle?: string;
}

export interface MaterializedVariant {
  paths: ExactPath[];
  source: 'drawn' | 'delta' | 'generated' | 'generated-default';
  size: number;
}

function own(
  table: object,
  setParams: SetParams | undefined,
): Record<string, number> {
  const out: Record<string, number> = {};
  Object.keys(setParams ?? {}).forEach(k => {
    if (setParams && Object.prototype.hasOwnProperty.call(table, k)) {
      out[k] = setParams[k];
    }
  });
  return out;
}

function without(
  params: Readonly<Record<string, number>>,
  ...names: string[]
): Record<string, number> {
  const out: Record<string, number> = {};
  Object.keys(params).forEach(k => {
    if (names.indexOf(k) < 0) {
      out[k] = params[k];
    }
  });
  return out;
}

/** The morph registry by name. */
export const MORPHS: Readonly<Record<string, MorphFn>> = {
  weight: (paths, params, setParams) =>
    weight(
      paths,
      params.delta || 0,
      resolveParams(own(MODULATE_PARAMS, setParams), without(params, 'delta')),
    ),
  // Fills the base drawing's holes (params.mask, else the set's default rule).
  fill: (paths, params, setParams) =>
    fill(
      paths,
      params.mask === undefined ? null : {mask: params.mask},
      own(FILL_PARAMS, setParams),
    ),
  // Restyles the corners and line ends. Apply it to a drawing before size.
  // Without stored stroke data it computes them, which is slow.
  roundness: (paths, params, setParams, strokes) => {
    const P = resolveRoundnessParams(own(ROUNDNESS_PARAMS, setParams), params);
    return roundness(paths, strokes ?? strokesOf(paths, P), P);
  },
  // Scales the 24px drawing to px, then modulates by delta (px per side at
  // the target size) inside a px frame. The output is in px coordinates.
  size: (paths, params, setParams) => {
    const px = params.px || 24;
    const mine = {frameMax: px, ...without(params, 'delta', 'px')};
    return weight(
      scalePaths(paths, px / 24),
      params.delta || 0,
      resolveParams(own(MODULATE_PARAMS, setParams), mine),
    );
  },
};

/** The variant key of a request: `outline`, `outline@700`, `filled@600/16`. */
export function keyOf(
  style: string,
  weightValue: number,
  size: number,
  anchorWeight: number,
): string {
  let k = style;
  if (weightValue !== anchorWeight) {
    k += '@' + weightValue;
  }
  if (size && size !== 24) {
    k += '/' + size;
  }
  return k;
}

function variantsOf(icon: BuildIcon): VariantRecords {
  const v: unknown = icon.variants;
  return v ? (v as VariantRecords) : (icon as VariantRecords);
}

/**
 * Builds one variant. The source of a variant is its style's anchor; the
 * anchor of a style other than the base style comes from the base anchor.
 */
export function materialize(
  icon: BuildIcon,
  request: VariantRequest,
  opts?: MaterializeOptions,
): MaterializedVariant {
  const o = opts ?? {};
  const P = resolveParams(own(MODULATE_PARAMS, o.params));
  const style = request.style || 'outline';
  const weightValue = request.weight || P.anchorWeight;
  const size = request.size || 24;
  const baseStyle = o.baseStyle || 'outline';
  const variants = variantsOf(icon);
  const key = keyOf(style, weightValue, size, P.anchorWeight);
  const v = variants[key];
  if (v && v.exact && !v.morphs && !v.delta) {
    return {paths: v.exact, source: 'drawn', size};
  }
  const anchorKey = style;
  const sourceKey =
    key === anchorKey ? (style === baseStyle ? null : baseStyle) : anchorKey;
  if (!sourceKey) {
    throw new Error('the base anchor ' + key + ' has no exact path');
  }
  const src = materialize(
    icon,
    {
      style: sourceKey === baseStyle ? baseStyle : style,
      weight: P.anchorWeight,
      size: 24,
    },
    o,
  ).paths;
  const dflt: Morph[] =
    size !== 24
      ? [
          [
            'size',
            {
              px: size,
              delta:
                sizeBoost(size, P) +
                (deltaForWeight(weightValue, P) * size) / 24,
            },
          ],
        ]
      : [['weight', {delta: deltaForWeight(weightValue, P)}]];
  const morphs = v ? (v.morphs ?? []) : key === anchorKey ? [] : dflt;
  const drawn = variants[sourceKey];
  let out: ExactPath[] = src;
  morphs.forEach(([name, params]) => {
    const fn = Object.prototype.hasOwnProperty.call(MORPHS, name)
      ? MORPHS[name]
      : undefined;
    if (!fn) {
      throw new Error('unknown morph: ' + name);
    }
    // The stored stroke data describe the drawn source, not a morphed one.
    const strokes = out === drawn?.exact ? drawn.strokes : undefined;
    out = fn(out, params ?? {}, o.params, strokes);
  });
  if (v && v.delta) {
    return {paths: decode(v.delta, out, src), source: 'delta', size};
  }
  return {paths: out, source: v ? 'generated' : 'generated-default', size};
}
