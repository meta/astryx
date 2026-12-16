// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteList styles (rn-library.md section 4; proposal B §2.2). Core `styles.list`: the rows sit `space.s1` in
// from the panel edges with `space.s0_5` between them; the list grows to fill and shrinks inside a bounded panel, which
// is what lets FlatList window its rows.
import {createStyles} from '../styles/createStyles';

export const useCommandPaletteListStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {flexGrow: 1, flexShrink: 1, alignSelf: 'stretch'},
    content: {padding: space.s1, gap: space.s0_5},
  };
});
