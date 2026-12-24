// Copyright (c) Meta Platforms, Inc. and affiliates.

// RadioListItem styles (rn-library.md section 4; proposal B §2.2). The row is B06's Item (label and description type,
// align, disabled words, balanced density) inside a press target; the circle is B06's RadioIndicator at the list's
// size. Caller start content sits before the circle with the Item's own slot gap.
import {createStyles} from '../styles/createStyles';

export const useRadioListItemStyles = createStyles(a => ({
  row: {borderRadius: a.tokens.radius.element},
  start: {flexDirection: 'row', alignItems: 'center', gap: a.tokens.space.s2},
}));
