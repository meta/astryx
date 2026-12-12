// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatSendButton styles (rn-library.md section 4; proposal B §2.2). The circle's fills and sizes are the Chat folder's
// CircleButton table (internal/CircleButton.styles.ts): send is primary (accent), stop is secondary (neutral), a
// disabled send is the muted fill with the disabled glyph. This file names the default glyphs.
import {createStyles} from '../styles/createStyles';

/** core defaults: arrowUp from the icon registry for send, stop for stop. */
export const CHAT_SEND_ICON = 'arrowUp' as const;
export const CHAT_STOP_ICON = 'stop' as const;

export const useChatSendButtonStyles = createStyles(a => ({
  /** Room between the send button and the send-action slot beside it (ChatComposer's footer). */
  spacing: {marginStart: a.tokens.space.s1},
}));
