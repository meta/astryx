// Copyright (c) Meta Platforms, Inc. and affiliates.

// Blockquote styles (rn-library.md section 4; proposal B §2.2), after core Blockquote's stylex. The rule is
// `space.s0_5` wide on the inline-start edge (logical `borderStartWidth`, so it moves right under RTL) in
// `color.borderEmphasized`, `space.s4` before the words; the quotation is body text in `color.textSecondary`; the
// attribution is supporting text `space.s2` below it (core's cite margin, drawn here as the column gap).
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useBlockquoteStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    root: {
      borderStartWidth: a.tokens.space.s0_5,
      borderStartColor: c.borderEmphasized,
      paddingStart: a.tokens.space.s4,
      gap: a.tokens.space.s2,
      alignSelf: 'stretch',
    },
    quotation: {...textStyle(a, 'body'), color: c.textSecondary},
    cite: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      fontStyle: 'normal',
    },
  };
});
