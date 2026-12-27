// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatComposerDrawer styles (rn-library.md section 4; proposal B §2.2). A panel at the top of the composer body: inline
// and block padding s2 (core's `space.s1` between items, which wrap), a hairline `a.border()` divider under it facing the
// input (core draws the drawer as a `backgroundSurface` tab above the body instead; structural). The collapsed summary
// is a neutral B03 Badge with the count and label words in core's body-size secondary type.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const CHAT_DRAWER_BADGE_VARIANT = 'neutral' as const;

export const useChatComposerDrawerStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    root: {
      gap: space.s2,
      paddingHorizontal: space.s2,
      paddingVertical: space.s2,
      borderBottomWidth: size.borderWidth,
      borderBottomColor: a.border(),
    },
    items: {flexDirection: 'row', flexWrap: 'wrap', gap: space.s1},
    label: {...textStyle(a, 'body'), color: color.textSecondary},
  };
});
