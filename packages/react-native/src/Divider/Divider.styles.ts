// Copyright (c) Meta Platforms, Inc. and affiliates.

// Divider styles (rn-library.md section 4; proposal B §2.2). The line is the theme's border width in the border
// colour (`a.border()`, emphasized under Increase Contrast) or, for `strong`, the emphasized border colour. The label
// is held off the lines by its own `space.s3` padding on the divider's axis (core `labelStyles.label` /
// `verticalLabel`); the row itself has no gap.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useDividerStyles = createStyles(a => ({
  root: {
    horizontal: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
    },
    vertical: {
      flexDirection: 'column',
      alignItems: 'center',
      alignSelf: 'stretch',
    },
  },
  line: {
    horizontal: {flexGrow: 1, height: a.tokens.size.borderWidth},
    vertical: {flexGrow: 1, width: a.tokens.size.borderWidth},
  },
  variant: {
    subtle: {backgroundColor: a.border()},
    strong: {backgroundColor: a.tokens.color.borderEmphasized},
  },
  label: {
    ...textStyle(a, 'supporting'),
    color: a.tokens.color.textSecondary,
    flexShrink: 1,
    paddingHorizontal: a.tokens.space.s3,
  },
  labelVertical: {paddingHorizontal: 0, paddingVertical: a.tokens.space.s3},
}));
