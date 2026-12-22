// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatToolCalls styles (rn-library.md section 4; proposal B §2.2). Rows of status glyph · name · target · duration ·
// diff counts in supporting secondary type (core ChatToolCalls): the name and the group summary in `font-weight-medium`,
// the target in the regular weight; a row has `space.s0_5` above and below; pending is `textDisabled`; additions in the success colour, deletions and errors in the error colour (words always carry the state too).
// Rows stack with s1; a group's rows sit under its summary with an inline indent of s4 (chosen without vendored CSS).
// The status glyph sits in a fixed slot (the `sm` icon square, a spinner centred in it), so every row's name starts at
// one column, and a call's error message, Details control and detail body start at that column too (visual audit VA-20).
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** Status glyphs from the shared icon set; running draws a Spinner instead. */
export const CHAT_TOOL_STATUS_ICONS = {
  pending: 'clock',
  complete: 'success',
  error: 'error',
} as const;
/** Glyph and spinner slot size beside supporting text. */
export const CHAT_TOOL_ICON_SLOT = 'sm' as const;

export const useChatToolCallsStyles = createStyles(a => {
  const {space, color} = a.tokens;
  const words = {...textStyle(a, 'supporting'), color: color.textSecondary};
  const slot = a.scaled(ICON_SIZE_DP[CHAT_TOOL_ICON_SLOT]);
  const rowGap = space.s1_5;
  return {
    root: {gap: space.s1, alignSelf: 'stretch'},
    rows: {gap: space.s1, paddingStart: space.s4},
    call: {gap: space.s1},
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: rowGap,
      rowGap: space.s0_5,
      paddingVertical: space.s0_5,
    },
    /** The status glyph's fixed slot. */
    glyph: {width: slot, alignItems: 'center'},
    /** A call's lines under its row start at the name's column (the glyph slot and the row gap). */
    labelColumn: {paddingStart: slot + rowGap},
    name: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.medium,
      color: color.textSecondary,
    },
    target: {...words, flexShrink: 1},
    words,
    summary: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.medium,
      color: color.textSecondary,
    },
    added: {...words, color: color.textSuccess},
    removed: {...words, color: color.textError},
    errorMessage: {...words, color: color.textError},
    status: {
      pending: {color: color.textDisabled},
      complete: {color: color.iconSuccess},
      error: {color: color.iconError},
    },
    detail: {paddingStart: slot + rowGap},
  };
});

/** Visible diff-count prefixes (the counts are spoken with words, chatLinesAdded/chatLinesRemoved). */
export const CHAT_TOOL_ADDED_PREFIX = '+';
export const CHAT_TOOL_REMOVED_PREFIX = '−';
