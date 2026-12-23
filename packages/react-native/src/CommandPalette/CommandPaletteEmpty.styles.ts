// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteEmpty styles (rn-library.md section 4; proposal B §2.2). Core `styles.empty`: the message centred in
// supporting text, `color.textSecondary`, padded `space.s8` block and `space.s4` inline.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useCommandPaletteEmptyStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {
      alignSelf: 'stretch',
      alignItems: 'center',
      paddingVertical: space.s8,
      paddingHorizontal: space.s4,
    },
    words: {
      ...textStyle(a, 'supporting'),
      color: color.textSecondary,
      textAlign: 'center',
    },
  };
});
