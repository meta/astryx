// Copyright (c) Meta Platforms, Inc. and affiliates.

// Anchored Badge styles (Badge's anchored mode) (rn-library.md section 4; proposal B §2.2). Colours are core Badge's semantic pairs (`color.error`
// with `color.onError` words, and so on). A count badge is a `radius.full` pill at least one supporting line tall
// (`a.scaled(space.s4)`, growing with the text size) with semibold `font.size.xs` words; a dot is a `space.s2` circle; a
// glyph badge is the count pill's size. Each badge has a `color.backgroundSurface` ring (2 × `size.borderWidth`) that
// separates it from the anchor. Corners: offset `space.s1` outside the anchor (a dot `space.s0_5`), logical edges.
// The count's words are `font.size.xs` semibold on a line box the pill's height (`boxedLine`, audit G1): a one-digit
// count is a circle with the digit centred (the supporting 20 pt line made it a 16 × 19 oval), as Step's digit dot.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../../styles/createStyles';
import {fontWeights} from '../../Text/Text.styles';
import type {ColorValue} from '../../theme/generated/Tokens';
import {boxedLine, textStyle, typeSize} from '../../theme/typography';
import type {BadgeAnchoredCoreProps} from '../Badge';

type BadgeVariant = NonNullable<BadgeAnchoredCoreProps['variant']>;
type Placement = NonNullable<BadgeAnchoredCoreProps['placement']>;

export const useAnchoredBadgeStyles = createStyles(a => {
  const {color: c, space, radius, size} = a.tokens;
  const pair = (fill: ColorValue, words: ColorValue) => ({
    fill: {backgroundColor: fill} as ViewStyle,
    words: {color: words} as TextStyle & {color: ColorValue},
  });
  const variants: Record<BadgeVariant, ReturnType<typeof pair>> = {
    neutral: pair(c.neutral, c.textPrimary),
    info: pair(c.info, c.onInfo),
    success: pair(c.success, c.onSuccess),
    warning: pair(c.warning, c.onWarning),
    error: pair(c.error, c.onError),
  };
  const pill = a.scaled(space.s4);
  const corner = (offset: number): Record<Placement, ViewStyle> => ({
    'top-end': {top: -offset, end: -offset},
    'top-start': {top: -offset, start: -offset},
    'bottom-end': {bottom: -offset, end: -offset},
    'bottom-start': {bottom: -offset, start: -offset},
  });
  const ring = size.borderWidth * 2;
  return {
    root: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressable: {borderRadius: radius.full},
    badge: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: ring,
      borderColor: c.backgroundSurface,
      borderRadius: radius.full,
    },
    count: {
      minWidth: pill + ring * 2,
      minHeight: pill + ring * 2,
      paddingHorizontal: space.s1,
    },
    glyph: {width: pill + ring * 2, height: pill + ring * 2},
    dot: {width: space.s2 + ring * 2, height: space.s2 + ring * 2},
    countWords: {
      ...textStyle(a, 'supporting'),
      fontSize: typeSize(a, a.tokens.font.size.xs),
      ...boxedLine(a, space.s4),
      ...fontWeights(a).body.semibold,
      textAlign: 'center',
    } satisfies TextStyle,
    corner: corner(space.s1),
    dotCorner: corner(space.s0_5),
    fill: Object.fromEntries(
      Object.entries(variants).map(([name, value]) => [name, value.fill]),
    ) as Record<BadgeVariant, ViewStyle>,
    words: Object.fromEntries(
      Object.entries(variants).map(([name, value]) => [name, value.words]),
    ) as Record<BadgeVariant, TextStyle & {color: ColorValue}>,
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
