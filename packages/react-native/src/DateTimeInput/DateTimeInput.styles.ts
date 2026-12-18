// Copyright (c) Meta Platforms, Inc. and affiliates.

// DateTimeInput styles (rn-library.md section 4; proposal B §2.2). Each segment is the field family's control box
// (`useFieldStyles`); DateTimeInput adds the unbordered segment row. Core: the closed segments stay side by side when
// at least 400 px is available and wrap into full-width rows below that, whatever the screen width.
import {createStyles} from '../styles/createStyles';

/** Core: below this width (dp) of the segment row the two segments stack. */
export const DATE_TIME_WRAP_WIDTH = 400;

export const useDateTimeInputStyles = createStyles(a => ({
  /** Side by side the two boxes share one height (stretch), so a taller segment never misaligns their bottoms. */
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: a.tokens.space.s2,
    alignSelf: 'stretch',
  },
  column: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: a.tokens.space.s2,
    alignSelf: 'stretch',
  },
  dateCell: {flexGrow: 3, flexShrink: 1, flexBasis: 0, minWidth: 0},
  timeCell: {flexGrow: 2, flexShrink: 1, flexBasis: 0, minWidth: 0},
  stackedCell: {alignSelf: 'stretch'},
}));
