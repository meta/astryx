// Copyright (c) Meta Platforms, Inc. and affiliates.

// Token styles (rn-library.md section 4; proposal B §2.2). Colours: `default` = `color.neutral` with primary words
// (core `colorStyles.default`); each hue = `color.background<Hue>` with `color.text<Hue>` words (`gray` included).
// Disabled is drawn with `color.textDisabled` words on the muted fill — never opacity (rn-library.md section 6),
// although core dims it. Core `styles.base` + `sizeStyles`: supporting type at `font.weight.medium` at every size,
// `space.s2` inline padding, `space.s1` between the label and the remove button (which sits `space.s1` into the end
// padding), `radius.inner`; heights are the field heights less TOKEN_HEIGHT_INSET (sm/md/lg pills fill a field box
// of the same size), grown with the text size through `a.scaled`.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {TokenCoreProps} from './Token.contract';

export type TokenColor = NonNullable<TokenCoreProps['color']>;
export type TokenSize = NonNullable<TokenCoreProps['size']>;

/** Core Token `sizeStyles`: `height: calc(<field element height> - 8px)`; the 8 dp is a core literal, not a token. */
export const TOKEN_HEIGHT_INSET = 8;

export const useTokenStyles = createStyles(a => {
  const c = a.tokens.color;
  const pair = (fill: ColorValue, words: ColorValue) => ({
    fill: {backgroundColor: fill} as ViewStyle,
    words: {color: words} as TextStyle & {color: ColorValue},
  });
  const colors: Record<TokenColor, ReturnType<typeof pair>> = {
    default: pair(c.neutral, c.textPrimary),
    red: pair(c.backgroundRed, c.textRed),
    orange: pair(c.backgroundOrange, c.textOrange),
    yellow: pair(c.backgroundYellow, c.textYellow),
    green: pair(c.backgroundGreen, c.textGreen),
    teal: pair(c.backgroundTeal, c.textTeal),
    cyan: pair(c.backgroundCyan, c.textCyan),
    blue: pair(c.backgroundBlue, c.textBlue),
    purple: pair(c.backgroundPurple, c.textPurple),
    pink: pair(c.backgroundPink, c.textPink),
    gray: pair(c.backgroundGray, c.textGray),
  };
  const pick = <K extends 'fill' | 'words'>(key: K) =>
    Object.fromEntries(
      Object.entries(colors).map(([name, value]) => [name, value[key]]),
    ) as Record<TokenColor, ReturnType<typeof pair>[K]>;
  const t = a.tokens;
  const label: TextStyle = {
    ...textStyle(a, 'supporting'),
    ...a.fonts.resolve(t.font.family.body, t.font.weight.medium),
  };
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      maxWidth: '100%',
      gap: t.space.s1,
      borderRadius: t.radius.inner,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s1,
      flexShrink: 1,
    },
    /**
     * A pressable token's press target is the whole token: it carries the token's inline padding (the root drops it),
     * its height and its corner, so the press fill and the Android ripple's clip cover it edge to edge with its own
     * corners (a remove button keeps the trailing padding on the root).
     */
    pressTarget: {
      borderRadius: t.radius.inner,
      alignSelf: 'stretch',
      paddingStart: t.space.s2,
      paddingEnd: t.space.s2,
    },
    /** Before a remove button the target's trailing corners are square: its fill meets the remove target, mid-token. */
    pressTargetRemovable: {
      paddingEnd: 0,
      borderTopEndRadius: 0,
      borderBottomEndRadius: 0,
    },
    rootPressable: {paddingStart: 0, paddingEnd: 0},
    rootPressableRemovable: {paddingStart: 0},
    size: {
      sm: {
        minHeight: a.scaled(t.size.elementSm - TOKEN_HEIGHT_INSET),
        paddingHorizontal: t.space.s2,
      },
      md: {
        minHeight: a.scaled(t.size.elementMd - TOKEN_HEIGHT_INSET),
        paddingHorizontal: t.space.s2,
      },
      lg: {
        minHeight: a.scaled(t.size.elementLg - TOKEN_HEIGHT_INSET),
        paddingHorizontal: t.space.s2,
      },
    } satisfies Record<TokenSize, ViewStyle>,
    label: {sm: label, md: label, lg: label} satisfies Record<
      TokenSize,
      TextStyle
    >,
    labelBox: {flexShrink: 1},
    fill: pick('fill'),
    words: pick('words'),
    disabledFill: {backgroundColor: c.backgroundMuted},
    disabledWords: {color: c.textDisabled},
    remove: {
      marginEnd: -t.space.s1,
      borderRadius: t.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
