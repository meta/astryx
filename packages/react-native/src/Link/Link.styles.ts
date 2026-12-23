// Copyright (c) Meta Platforms, Inc. and affiliates.

// Link styles (rn-library.md section 4; proposal B §2.2). Words reuse Text's tables (src/Text/Text.styles.ts:
// type scale, size and weight overrides, colours), so a Link and a Text with the same props read the same. The
// link adds its underline, the trailing external icon gap, the press feedback radius and the focus ring.
import {createStyles} from '../styles/createStyles';

export const useLinkStyles = createStyles(a => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s0_5,
    maxWidth: '100%',
    borderRadius: a.tokens.radius.inner,
  },
  display: {inline: {alignSelf: 'flex-start'}, block: {alignSelf: 'stretch'}},
  words: {flexShrink: 1},
  underline: {textDecorationLine: 'underline'},
  disabled: {color: a.tokens.color.textDisabled},
  focusRing: {
    outlineStyle: 'solid',
    outlineWidth: a.tokens.focus.outlineWidth,
    outlineOffset: a.tokens.focus.outlineOffset,
    outlineColor: a.tokens.focus.outlineColor,
  },
}));
