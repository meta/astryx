// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChipGroup styles (rn-library.md section 4; proposal B §2.2). Members sit `space.s2` apart, wrapping onto more lines
// or in one horizontally scrolling row; the group paints nothing of its own.
import {createStyles} from '../../styles/createStyles';

export const useTokenGroupStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: a.tokens.space.s2},
  row: {flexDirection: 'row', alignItems: 'center', gap: a.tokens.space.s2},
}));
