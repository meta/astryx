// Copyright (c) Meta Platforms, Inc. and affiliates.

// DateInput styles (rn-library.md section 4; proposal B §2.2). The control box, words, label block and status are the
// field family's shared table (`useFieldStyles` in Field/Field.styles.ts); the calendar is Calendar's table.
// DateInput adds the calendar button glyph and its grouped placement.
import {createStyles} from '../styles/createStyles';

/** Core: the calendar icon button that opens the picker. */
export const DATE_TOGGLE_ICON = 'calendar' as const;

export const useDateInputStyles = createStyles(() => ({
  grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},
  /** The popover form's calendar toggle: centred in the field row like the bare toggle (Popover's wrapper hugs the top). */
  popoverToggle: {alignSelf: 'center'},
}));
