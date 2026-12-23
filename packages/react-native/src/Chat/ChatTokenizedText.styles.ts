// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatTokenizedText styles (rn-library.md section 4; proposal B §2.2). Body words in the primary text colour unless a
// surrounding owner (a bubble) sets its own; the inline chips are B03 Badge and own their values.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useChatTokenizedTextStyles = createStyles(a => ({
  words: {...textStyle(a, 'body'), color: a.tokens.color.textPrimary},
}));
