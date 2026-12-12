// Copyright (c) Meta Platforms, Inc. and affiliates.

// TimeInput styles (rn-library.md section 4; proposal B §2.2). The control box, words, label block and status are the
// field family's shared table (`useFieldStyles` in Field/Field.styles.ts). TimeInput adds the leading clock glyph
// (core anatomy: "a leading clock icon that identifies the field") and its grouped placement.
import {createStyles} from '../styles/createStyles';

/** Core: the clock glyph at the start of the field. */
export const TIME_ICON = 'clock' as const;

export const useTimeInputStyles = createStyles(() => ({
  grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},
}));
