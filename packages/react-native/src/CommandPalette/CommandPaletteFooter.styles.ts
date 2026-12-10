// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteFooter styles (rn-library.md section 4; proposal B §2.2). Core `styles.footer`: `space.s2` block /
// `space.s4` inline padding, supporting words in `color.textSecondary`, hints `space.s4` apart (a wrapping row here),
// each key badge `space.s1` from its words (`styles.hint`). The `size.borderWidth` top border in `a.border()` is core's
// LayoutFooter divider, drawn on the footer itself.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useCommandPaletteFooterStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    root: {
      alignSelf: 'stretch',
      borderTopWidth: size.borderWidth,
      borderTopColor: a.border(),
      paddingVertical: space.s2,
      paddingHorizontal: space.s4,
    },
    hints: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s4,
    },
    hint: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    words: {...textStyle(a, 'supporting'), color: color.textSecondary},
  };
});
