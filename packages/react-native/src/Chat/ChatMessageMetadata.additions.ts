// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatMessageMetadata (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatMessageMetadata.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatMessageMetadata',
  /** The metadata row; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Words or a B08 Timestamp. */
    timestamp: 'content',
    /** Model info, reaction buttons: caller-owned content between time and status. */
    footer: 'content',
  },
};
