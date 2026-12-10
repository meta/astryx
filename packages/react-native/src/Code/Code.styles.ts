// Copyright (c) Meta Platforms, Inc. and affiliates.

// Code styles (rn-library.md section 4; proposal B §2.2). Inline code: the theme's code type (family, size, leading)
// on a `color.backgroundMuted` fill with `radius.inner` corners, `space.s1` inline and `space.s0` block padding (core Code
// `styles.base`).
import type {TextStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useCodeStyles = createStyles(a => {
  const c = a.tokens.color;
  const code = textStyle(a, 'code');
  // The code face without its size and leading, for `size="inherit"`.
  const face = Object.fromEntries(
    Object.entries(code).filter(
      ([key]) => key !== 'fontSize' && key !== 'lineHeight' && key !== 'color',
    ),
  ) as TextStyle;
  return {
    root: {
      ...code,
      backgroundColor: c.backgroundMuted,
      borderRadius: a.tokens.radius.inner,
      paddingHorizontal: a.tokens.space.s1,
      paddingVertical: a.tokens.space.s0,
      flexShrink: 1,
      alignSelf: 'flex-start',
    },
    /** `size="inherit"` keeps the code family but takes the surrounding size and line height. */
    family: face,
    color: {
      primary: {color: c.textPrimary},
      secondary: {color: c.textSecondary},
    },
  };
});
