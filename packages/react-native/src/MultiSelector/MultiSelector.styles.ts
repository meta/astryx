// Copyright (c) Meta Platforms, Inc. and affiliates.

// MultiSelector styles (rn-library.md section 4; proposal B §2.2). The control, variants and option panel are the
// selector family's (Selector.styles.ts over B07's field table); the badges are B03's Badge. MultiSelector adds the
// "+N" overflow words after the badges: core `triggerOverflow`, label-size words at `font.weight.medium` in
// `color.textSecondary`.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useMultiSelectorStyles = createStyles(a => ({
  anchor: {alignSelf: 'stretch'},
  more: {
    ...textStyle(a, 'label'),
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium),
    color: a.tokens.color.textSecondary,
  },
}));
