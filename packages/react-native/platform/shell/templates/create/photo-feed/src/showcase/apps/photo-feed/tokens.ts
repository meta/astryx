// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token helpers shared by the app's pieces: the "liked" colour, the photo grid's gutter and a weighted type style.
 */
import type {ColorValue, TextStyle} from 'react-native';
import type {Astryx} from '@astryxdesign/react-native';
import {textStyle} from '@astryxdesign/react-native/theme';
import type {TextStyleType} from '@astryxdesign/react-native/theme';

/**
 * The filled heart's colour. No Astryx token means "liked" or "favourite"; the categorical red data colour is the one
 * saturated red every theme carries in both modes (gap ledger: token).
 */
export function likeColor(a: Astryx): ColorValue {
  return a.tokens.color.dataCategoricalRed;
}

/** The hairline between photo grid cells: the border width token. */
export function gridGutter(a: Astryx): number {
  return a.tokens.size.borderWidth;
}

/**
 * A type style at a given weight: the library's `textStyle` with the body family resolved at that weight through the
 * app's font registry (for an inline bold name inside a caption, which the library's `Text` cannot nest).
 */
export function weightedText(
  a: Astryx,
  type: TextStyleType,
  weight: 'normal' | 'medium' | 'semibold' | 'bold',
): TextStyle {
  const face = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight[weight],
  );
  return {
    ...textStyle(a, type),
    ...(face.fontFamily !== undefined ? {fontFamily: face.fontFamily} : null),
    fontWeight: face.fontWeight,
  };
}

/** The library Icon's `md` side (20 dp; `ICON_SIZE_DP` is not exported), the glyph a large IconButton draws. */
export const ICON_MD_DP = 20;
