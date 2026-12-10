// Copyright (c) Meta Platforms, Inc. and affiliates.

// DateRangeInput styles (rn-library.md section 4; proposal B §2.2). The control box, label block and status are the
// field family's shared table (`useFieldStyles` in Field/Field.styles.ts); the calendar is Calendar's table.
// DateRangeInput adds the range trigger inside the box and the preset buttons above the calendar. Core:
// DateRangeInput.tsx `styles` — presets are ghost buttons in `radius.element` (selected = the accent-muted fill with
// accent words, disabled = disabled words on no fill) in a list divided from the calendar by a borderEmphasized rule;
// here the list wraps in a row above the calendar inside the BottomSheet, each preset grown to the touch floor.
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import {selectionFill} from '../internal/selection';

/** Core: the calendar glyph of the range trigger, leading (core's toggle button comes before the field). */
export const RANGE_TOGGLE_ICON = 'calendar' as const;

export const useDateRangeInputStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  return {
    /** The leading calendar glyph and the words; core's glyph button sits before the trigger at the control box's gap. */
    trigger: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
    },
    words: {
      ...textStyle(a, 'body'),
      color: c.textPrimary,
      flexGrow: 1,
      flexShrink: 1,
    },
    placeholder: {color: c.textSecondary},
    wordsDisabled: {color: c.textDisabled},
    icon: {color: c.iconSecondary},
    iconDisabled: {color: c.iconDisabled},
    grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},
    sheet: {gap: sp.s3},
    /** Core presetSidebar: `space.s1` between presets, a borderEmphasized rule toward the calendar (block end when stacked). */
    presets: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: sp.s1,
      paddingBottom: sp.s3,
      borderBottomWidth: a.tokens.size.borderWidth,
      borderBottomColor: c.borderEmphasized,
    },
    preset: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: 'center',
      paddingVertical: sp.s1,
      paddingHorizontal: sp.s2,
      borderRadius: a.tokens.radius.element,
      overflow: 'hidden',
    },
    presetSelected: {backgroundColor: selectionFill(a)},
    presetDisabled: {backgroundColor: 'transparent'},
    presetWords: {...textStyle(a, 'label'), color: c.textPrimary},
    presetWordsSelected: {color: c.accent},
    presetWordsDisabled: {color: c.textDisabled},
  };
});
