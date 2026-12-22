// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenuDivider styles (rn-library.md section 4; proposal B §2.2). A hairline of the theme border width in
// `a.border()` (emphasized under Increase Contrast), with `space.s1` above and below (core's menu spacing).
import {createStyles} from '../styles/createStyles';

export const useDropdownMenuDividerStyles = createStyles(a => ({
  rule: {
    alignSelf: 'stretch',
    height: a.tokens.size.borderWidth,
    backgroundColor: a.border(),
    marginVertical: a.tokens.space.s1,
  },
}));
