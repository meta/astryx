// Copyright (c) Meta Platforms, Inc. and affiliates.

// BaseTypeahead styles (rn-library.md section 4; proposal B §2.2). Core: a bare input with no wrapper, border or token;
// the caller draws the chrome. The input takes body text in `color.textPrimary` (`color.textDisabled` when disabled)
// with the field family's placeholder colour, and stretches its row. The results panel is the selector family's.
import {createStyles} from '../styles/createStyles';
import {singleLineInputText, textStyle} from '../theme/typography';

export const useBaseTypeaheadStyles = createStyles(a => ({
  // iOS: no line height on the one-line input (theme/typography singleLineInputText): it would set the typed line low.
  input: {
    ...singleLineInputText(textStyle(a, 'body')),
    color: a.tokens.color.textPrimary,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    margin: 0,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  inputDisabled: {color: a.tokens.color.textDisabled},
  placeholder: {color: a.tokens.color.textSecondary},
}));
