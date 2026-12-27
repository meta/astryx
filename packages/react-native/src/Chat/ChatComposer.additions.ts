// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatComposer (rn-library.md section 4; authored by A §1.2: upstream has no components/ChatComposer.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatComposer',
  /** The composer body (the raised container); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    drawer: 'content',
    headerActions: 'content',
    headerContext: 'content',
    input: 'content',
    footerActions: 'content',
    sendActions: 'content',
    sendButton: 'content',
  },
  divergesFromUpstream: {
    leadingAccessory:
      "Messages' + sits outside the field, beside it; core has no slot outside the body. ChatComposerCapsule (the one-row Messages shape) takes it too",
  },
  libraryProps: {
    leadingAccessory: {
      type: {kind: 'content'},
      optional: true,
      doc: 'Content outside the composer body, on its leading side (Messages\' + button): on the footer row\'s line here, centred on the one row in ChatComposerCapsule, and staying at the bottom as the body grows. Use a circular IconButton (`surface="glass"`), named and with a hint; its touch target stays at least 44 pt.',
    },
  },
};
