// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatMessageActions (rn-library.md section 4). LIBRARY ADDITION: core Chat has no message-actions component (ChatMessageMetadata's `footer` is the slot it would fill); the
// contract beside it is hand-written from core ChatMessageMetadata's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatMessageActions',
  doc: null,
  contractFrom: 'packages/core/src/Chat/ChatMessageMetadata.doc.mjs',
  /** The row; `id`/`isHidden` land on it, and each preset derives `<id>-copy`, `-regenerate`, `-share`, `-good`, `-bad`. */
  baseTarget: 'root',
  slots: {children: 'content'},
};
