// Copyright (c) Meta Platforms, Inc. and affiliates.

// RadioList styles (rn-library.md section 4; proposal B §2.2). The options stack in a column (vertical) or wrap in a
// row (horizontal). Core's rows are bare and spaced by the group's gap (vertical `space.s2`, horizontal `space.s5`);
// here each RadioListItem is a pressable Item row whose own padding (`space.s2` each side, for the touch row and its
// press fill) carries that spacing, so a column adds no gap and a row adds only `space.s1` (s2 + s1 + s2 = core's s5
// between one option's words and the next circle). The label block and status are B07's field family.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export const useRadioListStyles = createStyles(a => ({
  options: {
    vertical: {alignSelf: 'stretch'},
    horizontal: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      columnGap: a.tokens.space.s1,
    },
  } satisfies Record<'vertical' | 'horizontal', ViewStyle>,
}));
