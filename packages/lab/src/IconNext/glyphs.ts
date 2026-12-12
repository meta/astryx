// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file glyphs.ts
 * @input A packed topoicon model (bytes)
 * @output Exports TopoiconGlyph, topoiconGlyphs and isTopoiconGlyph
 * @position Lab; turns a model into glyph data that IconNext takes as `icon`
 *
 * A glyph is one icon's decoded variants. Decoding is lazy: a glyph decodes
 * the first time code reads it, and only the loops it uses.
 */

import {decodeModel, parse} from '../topoicon/format/decoder';
import type {SetGlyph} from '../topoicon/generate/glyphTypes';

const GLYPH = Symbol.for('astryx.topoicon.glyph');

/** One icon of a topoicon model, ready to pass to IconNext as `icon`. */
export interface TopoiconGlyph extends SetGlyph {
  readonly name: string;
  readonly [GLYPH]: true;
}

/**
 * Glyphs by icon name from a packed topoicon model. Each glyph decodes on
 * first read. The same model bytes give the same glyph objects only within
 * one call; keep the result instead of calling again per render.
 *
 * @example
 * ```
 * const glyphs = topoiconGlyphs(modelBytes);
 * <IconNext icon={glyphs.bell} />
 * ```
 */
export function topoiconGlyphs(
  model: Uint8Array,
): Readonly<Record<string, TopoiconGlyph>> {
  // The lazy decode attaches each icon's own value axes from the model.
  const decoded = decodeModel(parse(model), {lazy: true});
  const glyphs: Record<string, TopoiconGlyph> = {};
  for (const name of Object.keys(decoded.icons)) {
    let glyph: TopoiconGlyph | undefined;
    Object.defineProperty(glyphs, name, {
      enumerable: true,
      get() {
        glyph ??= Object.freeze({
          ...decoded.icons[name],
          name,
          [GLYPH]: true as const,
        });
        return glyph;
      },
    });
  }
  return Object.freeze(glyphs);
}

/** Whether a value is glyph data from `topoiconGlyphs`. */
export function isTopoiconGlyph(value: unknown): value is TopoiconGlyph {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as {[GLYPH]?: unknown})[GLYPH] === true
  );
}
