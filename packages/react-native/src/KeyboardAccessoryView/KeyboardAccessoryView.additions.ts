// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for KeyboardAccessoryView (rn-library.md section 4). LIBRARY ADDITION (the keyboard accessory design
// note): core has no keyboard-docked container, so the contract beside it is hand-written.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'KeyboardAccessoryView',
  doc: null,
  contractFrom: 'packages/core/src/Chat/ChatLayout.doc.mjs',
  /** The frame; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {children: 'content'},
};
