// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatSystemMessage (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatSystemMessage.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatSystemMessage',
  /** The centred notice row; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The notice: words (wrapped in themed text) or caller content. */
    children: 'content',
    /** Caller icon content (usually B03 Icon) before the words in the default variant. */
    icon: 'content',
  },
  sameMeaning: {
    children: "the component's content (the notice), as on the web",
  },
};
