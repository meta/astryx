// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatComposerCapsule (rn-library.md section 4). LIBRARY ADDITION: core ChatComposer is a layout shell of named slots with one arrangement; this is the
// one-row Messages arrangement of the same slots, so the contract beside it is hand-written from core ChatComposer's.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatComposerCapsule',
  doc: null,
  contractFrom: 'packages/core/src/Chat/ChatComposer.doc.mjs',
  /** The field (the capsule body); `id`/`isHidden` land on it, as on ChatComposer's body. */
  baseTarget: 'root',
  slots: {
    drawer: 'content',
    headerActions: 'content',
    headerContext: 'content',
    input: 'content',
    footerActions: 'content',
    sendActions: 'content',
    sendButton: 'content',
    leadingAccessory: 'content',
  },
};
