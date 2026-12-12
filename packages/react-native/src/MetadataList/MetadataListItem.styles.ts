// Copyright (c) Meta Platforms, Inc. and affiliates.

// MetadataListItem styles (rn-library.md section 4; proposal B §2.2). Core MetadataListItem: the label is body text in
// `font-weight-medium` and textSecondary (its icon in textSecondary too, through SurroundingText), the value body text in
// textPrimary. A start label takes a third of the row unless MetadataList's `label.width` sets dp; `space.s4` (core
// `gridSingle`'s column gap) separates it from the value, `space.s0_5` sits between a top label and its value, and
// `space.s2` between the icon and the label words.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useMetadataListItemStyles = createStyles(a => ({
  start: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: a.tokens.space.s4,
  },
  top: {flexDirection: 'column', rowGap: a.tokens.space.s0_5},
  labelColumn: {flexBasis: '33%', flexGrow: 0, flexShrink: 0},
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: a.tokens.space.s2,
  },
  labelWords: {
    ...textStyle(a, 'body'),
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium),
    color: a.tokens.color.textSecondary,
    flexShrink: 1,
  },
  icon: {color: a.tokens.color.textSecondary},
  value: {flexGrow: 1, flexShrink: 1, minWidth: 0},
  valueWords: {...textStyle(a, 'body'), color: a.tokens.color.textPrimary},
}));
