// Copyright (c) Meta Platforms, Inc. and affiliates.

// Text styles (rn-library.md section 4; proposal B §2.2, §3). The only Text file with token-bound values. The
// colour and weight tables are exported as functions so Heading builds the same tables from the same tokens.
import type {TextStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {FontTokens} from '../theme/generated/Tokens';
import {textStyle, typeSize, type TextType} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';
import type {TextCoreProps} from './Text.contract';

export type TextColorName = Exclude<
  NonNullable<TextCoreProps['color']>,
  'inherit'
>;
export type TextWeightName = NonNullable<TextCoreProps['weight']>;
export type TextSizeName = NonNullable<TextCoreProps['size']>;
export type FontFamilyRole = keyof FontTokens['family'];

export const TEXT_TYPES: readonly TextType[] = [
  'body',
  'large',
  'label',
  'supporting',
  'code',
  'display-1',
  'display-2',
  'display-3',
];

/** Core `size` names → font size tokens. Core's `xsm` is the theme's `--font-size-xs`. */
const SIZE_TOKENS: Readonly<Record<TextSizeName, keyof FontTokens['size']>> = {
  '4xs': 's4xs',
  '3xs': 's3xs',
  '2xs': 's2xs',
  xsm: 'xs',
  sm: 'sm',
  base: 'base',
  lg: 'lg',
  xl: 'xl',
  '2xl': 's2xl',
  '3xl': 's3xl',
  '4xl': 's4xl',
};

/** The family a type reads: code → code, display → heading, the rest → body (as `textStyle()` does). */
export function familyOf(type: TextType): FontFamilyRole {
  if (type === 'code') {
    return 'code';
  }
  return type.startsWith('display') ? 'heading' : 'body';
}

/**
 * Core colour names → tokens. `placeholder` is core's `--color-text-secondary` (core Text's placeholder class and
 * every core input's `::placeholder`), which round 2 of the doc-site review found legible where `textDisabled` was not.
 */
export function textColors(a: Astryx): Record<TextColorName, TextStyle> {
  const c = a.tokens.color;
  return {
    primary: {color: c.textPrimary},
    secondary: {color: c.textSecondary},
    disabled: {color: c.textDisabled},
    placeholder: {color: c.textSecondary},
    accent: {color: c.textAccent},
    // LIBRARY ADDITION: status roles (Text.additions.ts libraryValues).
    success: {color: c.textSuccess},
    warning: {color: c.textWarning},
    error: {color: c.textError},
    info: {color: c.textInfo},
  };
}

/** Weight overrides per family, resolved through the provider's font registry (a registered face or the system weight). */
export function fontWeights(
  a: Astryx,
): Record<FontFamilyRole, Record<TextWeightName, TextStyle>> {
  const {family, weight} = a.tokens.font;
  const faces = (stack: readonly string[]) => ({
    normal: {...a.fonts.resolve(stack, weight.normal)},
    medium: {...a.fonts.resolve(stack, weight.medium)},
    semibold: {...a.fonts.resolve(stack, weight.semibold)},
    bold: {...a.fonts.resolve(stack, weight.bold)},
  });
  return {
    body: faces(family.body),
    heading: faces(family.heading),
    code: faces(family.code),
  };
}

/** Size overrides keep the type's line-height ratio (core: "preserves other type properties"). */
function sizesFor(a: Astryx, type: TextType): Record<TextSizeName, TextStyle> {
  const base = textStyle(a, type);
  const ratio = (base.lineHeight ?? 0) / (base.fontSize ?? 1);
  const entries = (Object.keys(SIZE_TOKENS) as TextSizeName[]).map(name => {
    const size = typeSize(a, a.tokens.font.size[SIZE_TOKENS[name]]);
    return [
      name,
      {fontSize: size, lineHeight: Math.round(size * ratio * 100) / 100},
    ] as const;
  });
  return Object.fromEntries(entries) as Record<TextSizeName, TextStyle>;
}

export const useTextStyles = createStyles(a => ({
  root: {flexShrink: 1},
  type: Object.fromEntries(
    TEXT_TYPES.map(type => [type, textStyle(a, type)]),
  ) as Record<TextType, TextStyle>,
  size: Object.fromEntries(
    TEXT_TYPES.map(type => [type, sizesFor(a, type)]),
  ) as Record<TextType, Record<TextSizeName, TextStyle>>,
  /** Size override under `type="inherit"`: the font size only; the owner's line height stays. */
  inheritedSize: Object.fromEntries(
    (Object.keys(SIZE_TOKENS) as TextSizeName[]).map(name => [
      name,
      {fontSize: typeSize(a, a.tokens.font.size[SIZE_TOKENS[name]])},
    ]),
  ) as Record<TextSizeName, TextStyle>,
  color: textColors(a),
  weight: fontWeights(a),
  justify: {
    start: {},
    center: {textAlign: 'center'},
    end: {alignSelf: 'flex-end'},
  },
  strikethrough: {textDecorationLine: 'line-through'},
  tabularNumbers: {fontVariant: ['tabular-nums']},
}));
