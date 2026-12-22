// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Text styles (rn-library.md section 3.3; proposal B §3). Every component's words use `textStyle()`.
 * - `fontSize` is not grown by the system setting here: React Native scales it (and `lineHeight`) with the text-size
 *   setting, so `allowFontScaling` stays on and the library sets no `maxFontSizeMultiplier` of its own (no caps).
 *   An app's own multiplier (Text's prop, or SurroundingText's) is passed on, with `lineHeightForMaxFontScale()`.
 * - The provider's `textScaleOverride` (tests, the doc site's Large text size) multiplies `fontSize` and `lineHeight`
 *   (`a.typeScale`), so it compounds with the system setting React Native applies on top; no caps. A size taken from a
 *   token outside `textStyle()` goes through `typeSize()`; a box one text line tall uses `scaledLineHeight()`.
 * - Family: code → `font.family.code`; headings and display → `font.family.heading`; else `font.family.body`,
 *   walked by the provider's font registry. Under iOS Bold Text a registered face steps one weight heavier;
 *   the system face follows the setting itself.
 * - Script faces: a face whose letters reach far above its cap line gets a line-height floor
 *   (`SCRIPT_FACE_MIN_LEADING`), so the ink stays inside the line box; see that table.
 * - Colour: `color.textPrimary`; components replace it from their styles table.
 * - iOS growth curve: `dynamicTypeRamp` is a Text prop in React Native 0.88, not a style, so it comes from
 *   `textRamp()` and is spread on the Text element.
 */
import {PixelRatio, Platform} from 'react-native';
import type {TextProps, TextStyle} from 'react-native';
import {heavierWeight} from './fonts';
import type {FontFace} from './fonts';
import type {FontTokens, FontWeightValue} from './generated/Tokens';
import type {Astryx} from './internal/state';

export type TextType =
  | 'body'
  | 'large'
  | 'label'
  | 'supporting'
  | 'code'
  | 'display-1'
  | 'display-2'
  | 'display-3';
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type TextStyleType = TextType | {heading: HeadingLevel};
type TypeStyleKey =
  | 'body'
  | 'large'
  | 'label'
  | 'supporting'
  | 'code'
  | 'display1'
  | 'display2'
  | 'display3'
  | `heading${HeadingLevel}`;
type Ramp = NonNullable<TextProps['dynamicTypeRamp']>;

/** Text type → iOS Dynamic Type ramp (proposal B §3.2). */
export const DYNAMIC_TYPE_RAMP: Readonly<Record<TypeStyleKey, Ramp>> = {
  display1: 'largeTitle',
  display2: 'largeTitle',
  display3: 'largeTitle',
  heading1: 'title1',
  heading2: 'title2',
  heading3: 'title3',
  heading4: 'headline',
  heading5: 'subheadline',
  heading6: 'subheadline',
  body: 'body',
  label: 'body',
  code: 'body',
  large: 'callout',
  supporting: 'footnote',
};

export function typeStyleKey(type: TextStyleType): TypeStyleKey {
  if (typeof type === 'object') {
    return `heading${type.heading}`;
  }
  return type.replace('-', '') as TypeStyleKey;
}

function familyOf(font: FontTokens, key: TypeStyleKey): readonly string[] {
  if (key === 'code') {
    return font.family.code;
  }
  if (key.startsWith('heading') || key.startsWith('display')) {
    return font.family.heading;
  }
  return font.family.body;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Minimum leading (line height ÷ font size) for registered script faces, by family name.
 *
 * iOS (React Native 0.88): when `lineHeight` is less than the face's own line height (ascent + descent), React Native
 * adds no baseline offset and TextKit keeps the descent inside the line, so the baseline sits at `lineHeight − descent`
 * and any ink taller than that is drawn above the Text's frame. A clipping ancestor (a card, a tile) then cuts it:
 * Matcha's display-3 (leading 1.23) drew "Aa" as "Ua" and its monograms as "///". The web does not clip there, so core
 * keeps its leading. The floor is the face's tallest Latin letter or digit plus its descent, measured from the font
 * file and rounded up; every other face keeps its token leading.
 */
export const SCRIPT_FACE_MIN_LEADING: Readonly<Record<string, number>> = {
  // Letters and digits reach 1.087 em above the baseline ("S"); the descent is 0.504 em. 1.087 + 0.504 = 1.591.
  'Playwrite US Trad': 1.6,
};

/** The leading `type` is drawn with: its token, raised to a registered script face's floor. */
function leadingOf(
  a: Astryx,
  key: TypeStyleKey,
  face: {fontFamily?: string},
): number {
  const leading = a.tokens.font[key].leading;
  if (face.fontFamily === undefined) {
    return leading;
  }
  const weight = a.tokens.font[key].weight;
  for (const [family, floor] of Object.entries(SCRIPT_FACE_MIN_LEADING)) {
    if (leading >= floor) {
      continue;
    }
    if (
      a.fonts.resolve([family], weight).fontFamily === face.fontFamily ||
      a.fonts.resolve([family], heavierWeight(weight)).fontFamily ===
        face.fontFamily
    ) {
      return floor;
    }
  }
  return leading;
}

function faceOf(a: Astryx, key: TypeStyleKey) {
  const style = a.tokens.font[key];
  const stack = familyOf(a.tokens.font, key);
  const base = a.fonts.resolve(stack, style.weight);
  // Bold Text steps only a registered face: resolve again one weight heavier when the first walk found one.
  const bold =
    a.isBoldText &&
    base.fontFamily !== undefined &&
    !isPlatformFamily(base.fontFamily);
  return bold ? a.fonts.resolve(stack, heavierWeight(style.weight)) : base;
}

/**
 * `type`'s family at least `minimum` heavy: the registered face of that family nearest the heavier of the type's own
 * weight and `minimum` (Bold Text one step more), for chrome the system draws heavier than body text (the navigation
 * bar's titles: UIKit's large title is bold, its inline title semibold). The type's size and Dynamic Type are the
 * caller's.
 */
export function textFaceAtLeast(
  a: Astryx,
  type: TextStyleType,
  minimum: FontWeightValue,
): FontFace {
  const key = typeStyleKey(type);
  const weight = Math.max(
    a.tokens.font[key].weight,
    minimum,
  ) as FontWeightValue;
  const stack = familyOf(a.tokens.font, key);
  const base = a.fonts.resolve(stack, weight);
  const bold =
    a.isBoldText &&
    base.fontFamily !== undefined &&
    !isPlatformFamily(base.fontFamily);
  return bold ? a.fonts.resolve(stack, heavierWeight(weight)) : base;
}

/** A type size (dp) from a token, multiplied by the provider's override like `textStyle()` (`a.typeScale`). */
export function typeSize(a: Astryx, px: number): number {
  return round2(px * a.typeScale);
}

/**
 * A metric one line of `type` tall, grown with the text size (`a.scaled()` of the type's line height). Use it instead of
 * `a.scaled(textStyle(a, type).lineHeight)`, which would apply an override twice.
 */
export function scaledLineHeight(a: Astryx, type: TextStyleType): number {
  return a.scaled(baseLineHeight(a, type));
}

/**
 * A text style drawn at its default size at every text size (the navigation bar's title: UIKit keeps it and shows the
 * large content viewer): the provider's override undone and the window's font scale divided out, since React Native
 * multiplies `fontSize` by it (the library's source rules forbid maxFontSizeMultiplier). Spread it without `textRamp`
 * (a ramp scales by its own curve, not by the font scale).
 */
export function atDefaultTextSize(
  a: Astryx,
  style: TextStyle,
  fontScale: number,
): TextStyle {
  const divisor =
    (a.typeScale > 0 ? a.typeScale : 1) * (fontScale > 0 ? fontScale : 1);
  if (divisor === 1) {
    return {};
  }
  return {
    ...(typeof style.fontSize === 'number'
      ? {fontSize: round2(style.fontSize / divisor)}
      : null),
    ...(typeof style.lineHeight === 'number'
      ? {lineHeight: round2(style.lineHeight / divisor)}
      : null),
  };
}

/** One line of `type` at the default text size (the theme's token, not grown): with `scaledLineHeight`, how much a line grew. */
export function baseLineHeight(a: Astryx, type: TextStyleType): number {
  const key = typeStyleKey(type);
  return round2(a.tokens.font[key].size * leadingOf(a, key, faceOf(a, key)));
}

/**
 * The line box of words centred in a fixed box `px` tall (a token, grown like the box: give the box `a.scaled(px)` and
 * spread `textRamp('label')` — the body ramp, which is `fontScale` — on the Text so React Native grows this line with
 * the box). Visual audit G1: a type's own line height (supporting: 20 pt) spread into a 16 pt circle or pill made the
 * line box taller than the box, so iOS laid the digit low (Stepper, +2 pt) or a `minHeight` pill grew into an oval
 * (IconBadge, 16 × 19). With the line box equal to the box the centre offset is zero: React Native iOS centres the
 * glyphs in a line taller than the font's own (its baseline offset), and Android drops the font padding and centres.
 */
export function boxedLine(a: Astryx, px: number): TextStyle {
  return {
    lineHeight: typeSize(a, px),
    includeFontPadding: false,
    textAlignVertical: 'center',
  };
}

/**
 * A type style for a single-line text input. iOS: without the line height. React Native applies a TextInput's
 * lineHeight as the UITextField's paragraph minimum/maximum line height and never baseline-centres the input, so the
 * typed line draws at the bottom of a box taller than the font, and it jumps down on the first keystroke from where the
 * placeholder sat (2.3 pt at the default size, 6.3 pt at the largest, with descenders clipped). The face and size stay;
 * the field's own height centres the line, as UISearchTextField does. Android keeps the line height (its single-line
 * EditText centres with it). Multiline inputs (UITextView) keep theirs. Field.styles does the same for TextInput.
 */
export function singleLineInputText(style: TextStyle): TextStyle {
  if (Platform.OS !== 'ios') {
    return style;
  }
  const {lineHeight, ...rest} = style;
  void lineHeight;
  return rest;
}

export function textStyle(a: Astryx, type: TextStyleType): TextStyle {
  const key = typeStyleKey(type);
  const style = a.tokens.font[key];
  const face = faceOf(a, key);
  return {
    fontSize: typeSize(a, style.size),
    lineHeight: typeSize(a, style.size * leadingOf(a, key, face)),
    ...(face.fontFamily !== undefined ? {fontFamily: face.fontFamily} : null),
    fontWeight: face.fontWeight,
    color: a.tokens.color.textPrimary,
  };
}

function isPlatformFamily(family: string): boolean {
  return family === 'Menlo' || family === 'monospace';
}

/**
 * The line height to give React Native for a Text an app limits with `maxFontSizeMultiplier`, so its line box grows
 * with the limited font instead of past it.
 *
 * React Native 0.88 on Android limits the font size but not the line height: ReactAndroid
 * views/text/TextAttributeProps.kt converts `lineHeight` with `toPixelFromSP(value)` (line 43, the full font scale) and
 * `fontSize` with `toPixelFromSP(fontSize, maxFontSizeMultiplier)` (line 193), and a nested Text inherits the multiplier
 * through the same attributes. At a large text size a limited line then keeps a full-size line box (tall gaps, clipping
 * in a fixed-height row). iOS applies the one limited multiplier to both (RCTAttributedTextUtils.mm,
 * `RCTEffectiveFontSizeMultiplierFromTextAttributes`, used for the font and for `lineHeight`), so iOS is unchanged.
 *
 * On Android this returns `lineHeight × min(fontScale, max) ÷ fontScale`, which React Native's full-scale growth turns
 * into `lineHeight × min(fontScale, max)`, the growth the font gets. Unchanged when there is no multiplier, when it is
 * below 1 (React Native ignores those), or while the text size is within it. Not a limit of the library's: it only
 * follows the app's own multiplier. Approximation: Android 14 and later grow large sp sizes less than linearly; the
 * result is exact where that curve is linear (every size before Android 14; small sizes, up to about 12 sp at 200 %, on
 * 14 and later) and otherwise a little shorter than the limited font's growth.
 */
export function lineHeightForMaxFontScale(
  lineHeight: number | undefined,
  max: number | undefined,
  fontScale: number = PixelRatio.getFontScale(),
): number | undefined {
  if (
    Platform.OS !== 'android' ||
    lineHeight === undefined ||
    max === undefined ||
    !(max >= 1) ||
    !(fontScale > max)
  ) {
    return lineHeight;
  }
  return (lineHeight * max) / fontScale;
}

/** `{dynamicTypeRamp}` on iOS (spread on the Text element); empty on Android. */
export function textRamp(
  type: TextStyleType,
): Pick<TextProps, 'dynamicTypeRamp'> {
  return Platform.OS === 'ios'
    ? {dynamicTypeRamp: DYNAMIC_TYPE_RAMP[typeStyleKey(type)]}
    : {};
}
