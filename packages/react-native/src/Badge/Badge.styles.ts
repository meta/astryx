// Copyright (c) Meta Platforms, Inc. and affiliates.

// Badge styles (rn-library.md section 4; proposal B §2.2). Semantic variants are solid fills with their on-colour;
// colour variants are tinted backgrounds with coloured words (core Badge `variant`). The leading icon takes the
// word colour. Metrics follow core Badge `styles.base`: a `space.s5` pill, `space.s2` inline padding, medium supporting words.
// appearance="outline" (library addition): no fill, a 1-point stroke in the variant's border token and words in its text
// token. Neutral is the muted tag (the emphasized border, secondary words, as the Swift reference BetaBadge.swift); each
// semantic colour pairs with the category tint its tokens already share (info blue, success green, warning yellow, error red).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {BadgeCoreProps} from './Badge.contract';

export type BadgeVariant = NonNullable<BadgeCoreProps['variant']>;

/** The outline's stroke: 1 point, as the Swift reference's capsule stroke (a hairline would vanish at 3x). */
export const OUTLINE_WIDTH = 1;

const pair = (
  background: ColorValue,
  foreground: ColorValue,
): {fill: ViewStyle; words: TextStyle} => ({
  fill: {backgroundColor: background},
  words: {color: foreground},
});

export const useBadgeStyles = createStyles(a => {
  const c = a.tokens.color;
  const variants: Record<BadgeVariant, {fill: ViewStyle; words: TextStyle}> = {
    neutral: pair(c.neutral, c.textPrimary),
    info: pair(c.info, c.onInfo),
    success: pair(c.success, c.onSuccess),
    warning: pair(c.warning, c.onWarning),
    error: pair(c.error, c.onError),
    blue: pair(c.backgroundBlue, c.textBlue),
    cyan: pair(c.backgroundCyan, c.textCyan),
    green: pair(c.backgroundGreen, c.textGreen),
    orange: pair(c.backgroundOrange, c.textOrange),
    pink: pair(c.backgroundPink, c.textPink),
    purple: pair(c.backgroundPurple, c.textPurple),
    red: pair(c.backgroundRed, c.textRed),
    teal: pair(c.backgroundTeal, c.textTeal),
    yellow: pair(c.backgroundYellow, c.textYellow),
  };
  const line = (
    border: ColorValue,
    foreground: ColorValue,
  ): {frame: ViewStyle; words: TextStyle} => ({
    frame: {
      backgroundColor: 'transparent',
      borderWidth: OUTLINE_WIDTH,
      borderStyle: 'solid',
      borderColor: border,
    },
    words: {color: foreground},
  });
  const outlines: Record<BadgeVariant, {frame: ViewStyle; words: TextStyle}> = {
    neutral: line(c.borderEmphasized, c.textSecondary),
    info: line(c.borderInfo, c.textBlue),
    success: line(c.borderSuccess, c.textGreen),
    warning: line(c.borderWarning, c.textYellow),
    error: line(c.borderError, c.textRed),
    blue: line(c.borderBlue, c.textBlue),
    cyan: line(c.borderCyan, c.textCyan),
    green: line(c.borderGreen, c.textGreen),
    orange: line(c.borderOrange, c.textOrange),
    pink: line(c.borderPink, c.textPink),
    purple: line(c.borderPurple, c.textPurple),
    red: line(c.borderRed, c.textRed),
    teal: line(c.borderTeal, c.textTeal),
    yellow: line(c.borderYellow, c.textYellow),
  };
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      maxWidth: '100%',
      gap: a.tokens.space.s1,
      // Core Badge base: `space.s5` tall (grown with the text size here), no block padding, `space.s2` inline, pill.
      minHeight: a.scaled(a.tokens.space.s5),
      paddingHorizontal: a.tokens.space.s2,
      borderRadius: a.tokens.radius.full,
    },
    label: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.medium,
      flexShrink: 1,
    },
    fill: Object.fromEntries(
      Object.entries(variants).map(([name, value]) => [name, value.fill]),
    ) as Record<BadgeVariant, ViewStyle>,
    words: Object.fromEntries(
      Object.entries(variants).map(([name, value]) => [name, value.words]),
    ) as Record<BadgeVariant, TextStyle & {color: ColorValue}>,
    outline: Object.fromEntries(
      Object.entries(outlines).map(([name, value]) => [name, value.frame]),
    ) as Record<BadgeVariant, ViewStyle>,
    outlineWords: Object.fromEntries(
      Object.entries(outlines).map(([name, value]) => [name, value.words]),
    ) as Record<BadgeVariant, TextStyle & {color: ColorValue}>,
  };
});
