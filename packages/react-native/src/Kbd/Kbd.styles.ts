// Copyright (c) Meta Platforms, Inc. and affiliates.

// Kbd styles (rn-library.md section 4; proposal B §2.2). The only Kbd file with visual values, after core Kbd's
// stylex: keys `space.s1` apart; each key is `space.s5` tall and at least as wide (grown with the text size), with
// `space.s1` inline padding, `radius.inner`, a `color.neutral` fill and a KEY_EDGE_WIDTH bottom edge in
// `color.borderEmphasized`, holding supporting-size words in medium weight and `color.textPrimary`.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** The key's bottom edge in dp: core Kbd `styles.kbd` borderBottomWidth `2px` (a literal, not a token). */
export const KEY_EDGE_WIDTH = 2;

export const useKbdStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: space.s1,
    },
    key: {
      minWidth: a.scaled(space.s5),
      minHeight: a.scaled(space.s5),
      paddingHorizontal: space.s1,
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: KEY_EDGE_WIDTH,
      borderBottomColor: color.borderEmphasized,
      borderRadius: a.tokens.radius.inner,
      backgroundColor: color.neutral,
    },
    words: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.medium,
      color: color.textPrimary,
      textAlign: 'center',
    },
  };
});
