// Copyright (c) Meta Platforms, Inc. and affiliates.

// AvatarGroupOverflow styles (rn-library.md section 4; proposal B §2.2). The chip is the avatar's size and shape: a
// circle for short counts that grows into a pill for wider ones (core: "the number always fits"). Its count words
// use core's type (label family, `font-weight-medium`, 35 % of the avatar size: core OVERFLOW_FONT_RATIO) and core's
// `space.s2` inline padding. Its fill, words and ring are the Avatar
// fallback's (Avatar.styles.ts: `backgroundGray`, `textGray`, a `borderEmphasized` ring), so "+N" reads on any surface.
import type {TextStyle, ViewStyle} from 'react-native';
import {
  AVATAR_GROUP_RING_DP,
  AVATAR_SIZE_DP,
  groupOverlap,
} from '../Avatar/Avatar.styles';
import {AVATAR_SIZES, type AvatarSize} from '../Avatar/internal/context';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** Core AvatarGroupOverflow `OVERFLOW_FONT_RATIO`: the count's font size as a share of the avatar size. */
export const OVERFLOW_FONT_RATIO = 0.35;

const SIZES = AVATAR_SIZES;
const bySize = <T>(make: (size: AvatarSize) => T) =>
  Object.fromEntries(SIZES.map(size => [size, make(size)])) as Record<
    AvatarSize,
    T
  >;

export const useAvatarGroupOverflowStyles = createStyles(a => {
  const c = a.tokens.color;
  const label = textStyle(a, 'label');
  const ring = AVATAR_GROUP_RING_DP;
  const medium = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.medium,
  );
  return {
    root: {
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      backgroundColor: c.backgroundGray,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: c.borderEmphasized,
    },
    size: bySize<ViewStyle>(size => ({
      minWidth: AVATAR_SIZE_DP[size],
      height: AVATAR_SIZE_DP[size],
      paddingHorizontal: a.tokens.space.s2,
    })),
    radius: {
      circle: {borderRadius: a.tokens.radius.full},
      rounded: {borderRadius: a.tokens.radius.element},
      square: {borderRadius: a.tokens.radius.none},
    },
    words: bySize<TextStyle>(size => {
      const fontSize = Math.round(AVATAR_SIZE_DP[size] * OVERFLOW_FONT_RATIO);
      return {
        ...label,
        ...medium,
        fontSize,
        lineHeight: Math.round(fontSize * 1.25),
        color: c.textGray,
        textAlign: 'center',
      };
    }),
    // In a group the chip's border is the round-5 review's ring (contrastReview), so core's 2 px `backgroundSurface` group
    // ring is drawn as an outline around it.
    grouped: bySize<ViewStyle>(size => ({
      marginStart: -groupOverlap(size),
      outlineWidth: ring,
      outlineColor: c.backgroundSurface,
      outlineStyle: 'solid',
    })),
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
