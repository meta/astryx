// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatMessage (rn-library.md section 4; authored by A §1.2: upstream has no components/ChatMessage.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatMessage',
  /** The message row (avatar column + body column); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Bubbles, tool calls, images: free-form parts of the message body. */
    children: 'content',
    /** Usually B08 Avatar, beside the body on the sender side. */
    avatar: 'content',
    /** Sender name above the body (when the first child is raw content, not a bubble). */
    name: 'content',
    /** Metadata below the body (when the last child is raw content). */
    metadata: 'content',
  },
  sameMeaning: {
    children: "the component's content (the message body), as on the web",
    name: 'the sender name the message shows, as on the web (not a form field name)',
  },
};
