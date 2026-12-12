// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatMessage.doc.mjs) with this library's additions (./ChatMessage.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatMessage core contract: shared by iOS and Android. */
export interface ChatMessageCoreProps extends AstryxSharedBaseProps {
  /** Who sent this message: controls alignment and layout. */
  sender: 'user' | 'assistant' | 'system';
  /** Free-form content: bubbles, asset lists, tool calls, images. Custom (non-bubble) children render flush with the message edge; wrap them in a ghost ChatMessageBubble to align them with the bubble text column. */
  children: React.ReactNode;
  /** Avatar element rendered beside the message. Typically Avatar. `null`, booleans, and empty strings create no slot; any other content that renders nothing collapses its slot. */
  avatar?: React.ReactNode;
  /** Sender name rendered above the message body; it labels the message. `null`, booleans, and empty strings create no slot, and any other content that renders nothing collapses its slot; either way the message is labelled by the translated sender fallback. Use when the first child is raw content (not a bubble). If the first child is a bubble, put the name on the bubble's `name` prop instead. */
  name?: React.ReactNode;
  /** Metadata rendered below the message body. `null`, booleans, and empty strings create no slot; any other content that renders nothing collapses its slot. Use when the last child is raw content (not a bubble). If the last child is a bubble, put metadata on the bubble's `metadata` prop instead. */
  metadata?: React.ReactNode;
  /** Visual density. Inherited from list context if not set. */
  density?: 'compact' | 'balanced' | 'spacious';
}

export const CHAT_MESSAGE_CONTRACT: ContractData = {
  name: 'ChatMessage',
  baseTarget: 'root',
  core: {
    sender: {
      kind: 'enum',
      required: true,
      values: ['user', 'assistant', 'system'],
    },
    children: {kind: 'content', required: true},
    avatar: {kind: 'content', required: false},
    name: {kind: 'content', required: false},
    metadata: {kind: 'content', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
