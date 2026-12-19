// Copyright (c) Meta Platforms, Inc. and affiliates.

// PickerTrigger styles: the Astryx field a native dialog opens from (Android's Material pickers). The control box is the
// field family's (Field.styles.ts); this adds the press target's glyph and words, as DateRangeInput's trigger.
import {createStyles} from '../../styles/createStyles';
import {textStyle} from '../../theme/typography';

export const usePickerTriggerStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    trigger: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s2,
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
  };
});
