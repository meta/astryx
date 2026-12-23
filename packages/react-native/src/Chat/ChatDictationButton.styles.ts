// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatDictationButton styles (rn-library.md section 4; proposal B §2.2). The unavailable microphone is the Chat folder's
// ghost CircleButton (internal/CircleButton.styles.ts) in its disabled colours; no listening bars are drawn because no
// speech runtime is bound.
import {createStyles} from '../styles/createStyles';

/** core's idle glyph. */
export const CHAT_DICTATION_ICON = 'microphone' as const;

export const useChatDictationButtonStyles = createStyles(() => ({
  // Hugs only where its parent stretches (Stack/internal/selfAlign): the parent's alignment places it otherwise.
  frame: {},
}));
