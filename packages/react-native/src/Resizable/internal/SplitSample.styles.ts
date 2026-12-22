// Copyright (c) Meta Platforms, Inc. and affiliates.

// Example frame styles for ResizeHandle (not exported). A bordered frame of `space.s12`·4 so both panes show; the
// theme border in `a.border()` and `radius.container`.
import {createStyles} from '../../styles/createStyles';

export const useSplitSampleStyles = createStyles(a => ({
  frame: {
    height: a.tokens.space.s12 * 4,
    borderWidth: a.tokens.size.borderWidth,
    borderColor: a.border(),
    borderRadius: a.tokens.radius.container,
    overflow: 'hidden',
  },
  row: {flexDirection: 'row'},
  column: {flexDirection: 'column'},
  rest: {flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 0},
}));
