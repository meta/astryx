// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Text — themed words (core Text).
 * @input children (the words), type, size, color, weight, maxLines, justify, hasStrikethrough, hasTabularNumbers, maxFontSizeMultiplier; id/isHidden
 * @output one React Native `Text` styled from the theme's type scale
 * @position anywhere words appear; `type`/`color` `"inherit"` take the surrounding owner's text (Button, Badge …)
 * RN/system control: React Native `Text` — the platform text view, so Dynamic Type / font scale, selection
 * and screen-reader reading stay the platform's (no custom drawing).
 * Composition: none (a text slot). Reads SurroundingTextContext for `inherit` and for the app's maxFontSizeMultiplier.
 */
import React from 'react';
import {StyleSheet, Text as RNText} from 'react-native';
import type {TextStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useComponentOverrides} from '../theme/componentOverrides';
import {
  lineHeightForMaxFontScale,
  textRamp,
  typeStyleKey,
} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {useSurroundingText} from '../internal/surroundingText';
import type {TextCoreProps} from './Text.contract';
import {familyOf, useTextStyles} from './Text.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {shrinkToFitProps} from '../platform/shrinkToFit';
import {markWordContent} from '../internal/slots/wordContent';

export type TextProps = TextCoreProps & RNBaseProps;

export function Text({
  type = 'body',
  children,
  size,
  color,
  weight,
  maxLines = 0,
  justify = 'start',
  hasStrikethrough = false,
  hasTabularNumbers = false,
  hasShrinkToFit = false,
  minimumScale = 0.6,
  maxFontSizeMultiplier,
  ...base
}: TextProps): React.JSX.Element {
  useInspectable('Text', base, undefined, size);
  const s = useTextStyles();
  const surrounding = useSurroundingText();
  const inherited = type === 'inherit';
  // `inherit` takes size, weight and line height from the owner; with no owner it reads as body text.
  const visualType = inherited ? undefined : type;
  const typeStyle: TextStyle | undefined = visualType
    ? s.type[visualType]
    : (surrounding.textStyle ?? s.type.body);
  const sizeStyle =
    size === undefined
      ? undefined
      : visualType
        ? s.size[visualType][size]
        : s.inheritedSize[size];
  const weightStyle =
    weight === undefined
      ? undefined
      : s.weight[familyOf(visualType ?? 'body')][weight];
  const a = useAstryx();
  // Theme component overrides (DECISIONS I13): a theme's own family for a type (Gothic/Butter/Y2K display faces), resolved
  // through the font registry at the weight drawn. Before the colour: a colour prop beats a themed colour (core
  // generateColorOverrides).
  const colorName = color ?? (type === 'supporting' ? 'secondary' : 'primary');
  const o = useComponentOverrides(
    'Text',
    {type: visualType, size, color: colorName, weight},
    {
      family: familyOf(visualType ?? 'body'),
      fontWeight:
        weight !== undefined
          ? a.tokens.font.weight[weight]
          : a.tokens.font[typeStyleKey(visualType ?? 'body')].weight,
    },
  );
  const colorStyle =
    colorName === 'inherit'
      ? surrounding.color !== undefined
        ? {color: surrounding.color}
        : s.color.primary
      : s.color[colorName];
  const baseProps = baseTargetProps(base);
  // The app's own text-size limit (this Text's, else its owner's): passed on to React Native, and on Android the line
  // height follows the limited font, which React Native 0.88 does not do there (lineHeightForMaxFontScale).
  const maxScale = maxFontSizeMultiplier ?? surrounding.maxFontSizeMultiplier;
  const lineHeight =
    maxScale === undefined
      ? undefined
      : StyleSheet.flatten([typeStyle, sizeStyle, o.text])?.lineHeight;
  const limitedLineHeight =
    lineHeight === undefined
      ? undefined
      : lineHeightForMaxFontScale(lineHeight, maxScale);
  return (
    <RNText
      {...baseProps}
      {...(visualType ? textRamp(visualType) : null)}
      {...(maxScale !== undefined ? {maxFontSizeMultiplier: maxScale} : null)}
      {...(hasShrinkToFit
        ? shrinkToFitProps(maxLines, minimumScale, a.textScale)
        : maxLines > 0
          ? {numberOfLines: maxLines, ellipsizeMode: 'tail' as const}
          : null)}
      style={[
        s.root,
        typeStyle,
        sizeStyle,
        weightStyle,
        o.text,
        limitedLineHeight !== lineHeight && {lineHeight: limitedLineHeight},
        colorStyle,
        s.justify[justify],
        hasStrikethrough && s.strikethrough,
        hasTabularNumbers && s.tabularNumbers,
        baseProps.style,
      ]}>
      {children}
    </RNText>
  );
}
// Words in a row's end slot (Item stacks them under the label at large text).
markWordContent(Text);
