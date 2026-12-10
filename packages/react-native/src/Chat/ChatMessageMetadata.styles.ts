// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatMessageMetadata styles (rn-library.md section 4; proposal B §2.2). Supporting-size secondary words in a wrapping
// row, gap s1 (core `meta`: `font-weight-normal`, status row gap s1); status glyph xsm. The read state is the accent colour and the error state the error colour (a word
// and a glyph always carry the state too, never colour alone).
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** core's middle-dot separator between metadata items (decorative; hidden from screen readers). */
export const CHAT_METADATA_SEPARATOR = '·';

/** Delivery glyphs from the shared icon set (core: icon + label). */
export const CHAT_STATUS_ICONS = {
  sending: 'clock',
  sent: 'check',
  delivered: 'checkDouble',
  read: 'checkDouble',
  error: 'error',
} as const;

export const useChatMessageMetadataStyles = createStyles(a => {
  const c = a.tokens.color;
  const words = {
    ...textStyle(a, 'supporting'),
    ...fontWeights(a).body.normal,
    color: c.textSecondary,
  };
  return {
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: a.tokens.space.s1,
    },
    reversed: {flexDirection: 'row-reverse'},
    words,
    separator: words,
    /** A separator and the item after it, which wrap together. */
    pair: {flexDirection: 'row', alignItems: 'center', gap: a.tokens.space.s1},
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s1,
    },
    status: {
      sending: {color: c.textSecondary},
      sent: {color: c.textSecondary},
      delivered: {color: c.textSecondary},
      read: {color: c.textAccent},
      error: {color: c.textError},
    },
  };
});
