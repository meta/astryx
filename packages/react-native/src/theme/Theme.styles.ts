// Copyright (c) Meta Platforms, Inc. and affiliates.

// Theme draws nothing itself; this table styles the preview its examples render inside it (a card with a
// heading, supporting words and an accent chip), so the preview shows which theme reached the subtree.
import {createStyles} from '../styles/createStyles';
import {textStyle} from './typography';

export const useThemeStyles = createStyles(a => ({
  card: {
    backgroundColor: a.tokens.color.backgroundCard,
    borderColor: a.border(),
    borderWidth: a.tokens.size.borderWidth,
    borderRadius: a.tokens.radius.container,
    padding: a.tokens.space.s4,
    gap: a.tokens.space.s3,
  },
  title: textStyle(a, {heading: 4}),
  body: {...textStyle(a, 'body'), color: a.tokens.color.textSecondary},
  chip: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    backgroundColor: a.tokens.color.accent,
    borderRadius: a.tokens.radius.element,
    paddingHorizontal: a.tokens.space.s3,
    minHeight: a.scaled(a.tokens.size.elementMd),
  },
  chipLabel: {...textStyle(a, 'label'), color: a.tokens.color.onAccent},
}));
