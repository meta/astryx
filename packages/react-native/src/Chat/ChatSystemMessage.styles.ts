// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatSystemMessage styles (rn-library.md section 4; proposal B §2.2). Supporting secondary words (core: `font-weight-normal`),
// centred and wrapping; core's space s1 above and below the notice, s1_5 between icon and words, s2 beside the lines; the divider lines are B03 Divider's own (subtle).
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** The icon slot's size (core: wrap in Icon size="sm"). */
export const CHAT_SYSTEM_ICON_SLOT = 'sm' as const;

export const useChatSystemMessageStyles = createStyles(a => ({
  root: {alignSelf: 'stretch', paddingVertical: a.tokens.space.s1},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: a.tokens.space.s1_5,
  },
  content: {flexShrink: 1, alignItems: 'center'},
  words: {
    ...textStyle(a, 'supporting'),
    ...fontWeights(a).body.normal,
    color: a.tokens.color.textSecondary,
    textAlign: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s2,
  },
  line: {flex: 1},
}));
