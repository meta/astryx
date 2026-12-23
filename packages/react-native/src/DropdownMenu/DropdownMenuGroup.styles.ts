// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenuGroup styles (rn-library.md section 4; proposal B §2.2). Section heading (core DropdownMenuGroup
// `heading`): supporting text in `color.textSecondary`, `space.s1` block and `space.s2` inline padding (inset like the rows).
// `layout="row"` (library addition): the cells share the width equally, `space.s1` apart, inset `space.s2` like the rows.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useDropdownMenuGroupStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  return {
    root: {alignSelf: 'stretch'},
    // Wraps: each cell keeps its minimum (a square), so at large text sizes a long row continues on the next line instead
    // of running off the menu's capped width.
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: space.s1,
      paddingHorizontal: space.s2,
      paddingVertical: space.s1,
    },
    title: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      paddingHorizontal: space.s2,
      paddingVertical: space.s1,
    },
  };
});
