// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteGroup styles (rn-library.md section 4; proposal B §2.2). Core `styles.group`: `space.s1` block padding,
// `space.s0_5` between the heading and the rows; `styles.heading`: supporting text in `color.textSecondary`, padded
// `space.s3` inline (lined up with the rows' text) and `space.s1` block.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useCommandPaletteGroupStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {alignSelf: 'stretch', paddingVertical: space.s1, gap: space.s0_5},
    heading: {
      ...textStyle(a, 'supporting'),
      color: color.textSecondary,
      paddingHorizontal: space.s3,
      paddingVertical: space.s1,
    },
  };
});
