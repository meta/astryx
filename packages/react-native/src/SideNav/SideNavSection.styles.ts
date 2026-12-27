// Copyright (c) Meta Platforms, Inc. and affiliates.

// SideNavSection styles (rn-library.md section 4). A titled group of items: core's `space.s1` block padding around the
// group, a header padded `space.s2` inline and `space.s1` block, the title in supporting type semibold `textSecondary`,
// and items `space.s0_5` apart.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useSideNavSectionStyles = createStyles(a => {
  const sp = a.tokens.space;
  return {
    root: {alignSelf: 'stretch', gap: sp.s0_5, paddingVertical: sp.s1},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      paddingHorizontal: sp.s2,
      paddingVertical: sp.s1,
    },
    titles: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    title: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.semibold,
      color: a.tokens.color.textSecondary,
    },
    subtitle: {
      ...textStyle(a, 'supporting'),
      color: a.tokens.color.textSecondary,
    },
    /** In the collapsed rail a hairline stands for the hidden title. */
    railRule: {
      height: a.tokens.size.borderWidth,
      backgroundColor: a.border(),
      marginHorizontal: sp.s2,
      marginBottom: sp.s1,
    },
  };
});
