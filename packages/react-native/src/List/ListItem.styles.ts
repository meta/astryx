// Copyright (c) Meta Platforms, Inc. and affiliates.

// ListItem styles (rn-library.md section 4; proposal B §2.2). A ListItem draws B06's Item (Item.styles.ts holds the
// row's padding, fills, words and focus ring) and adds only its frame in the List: the divider above it (List's table),
// the inline offset its List's `edge` gives, applied as negative margins on both logical inline edges, and, in a List
// without dividers, core's `space.s0_5` row gap (core List `list` gap) as a top margin on every row after the first.
import {createStyles} from '../styles/createStyles';

export const useListItemStyles = createStyles(a => ({
  frame: {alignSelf: 'stretch'},
  rowGap: {marginTop: a.tokens.space.s0_5},
}));
