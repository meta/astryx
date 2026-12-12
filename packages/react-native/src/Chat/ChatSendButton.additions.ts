// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatSendButton (rn-library.md section 4; authored by A §1.2: upstream has no components/ChatSendButton.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatSendButton',
  /** The circular press target; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Glyph for the send state by shared icon name (core: ReactNode, default arrowUp). */
    sendIcon: 'icon',
    /** Glyph for the stop state by shared icon name (core: ReactNode, default stop). */
    stopIcon: 'icon',
  },
  sameMeaning: {
    accessibilityHint: "the spoken hint, as React Native's accessibilityHint",
  },
  divergesFromUpstream: {
    accessibilityHint:
      'A send that waits for something (a compose sheet with no recipient yet) says why it is dimmed; the web shows that reason as visible text beside the button',
  },
  libraryProps: {
    accessibilityHint: {
      type: {kind: 'string'},
      optional: true,
      doc: 'What screen readers add after the send button\'s name, e.g. why it is disabled ("Add someone to send"). The send state only.',
    },
  },
};
