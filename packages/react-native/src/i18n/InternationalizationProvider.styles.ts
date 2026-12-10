// Copyright (c) Meta Platforms, Inc. and affiliates.

// InternationalizationProvider draws nothing itself; this table styles the preview its examples render
// (the locale, direction and a few catalog strings as rows).
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useInternationalizationProviderStyles = createStyles(a => ({
  list: {
    gap: a.tokens.space.s1,
    padding: a.tokens.space.s3,
    borderRadius: a.tokens.radius.inner,
    backgroundColor: a.tokens.color.backgroundMuted,
  },
  row: {flexDirection: 'row', gap: a.tokens.space.s2},
  key: {
    ...textStyle(a, 'supporting'),
    color: a.tokens.color.textSecondary,
    flexShrink: 0,
  },
  value: {...textStyle(a, 'body'), flexShrink: 1},
}));
