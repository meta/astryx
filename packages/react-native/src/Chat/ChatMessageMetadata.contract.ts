// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatMessageMetadata.doc.mjs) with this library's additions (./ChatMessageMetadata.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatMessageMetadata core contract: shared by iOS and Android. */
export interface ChatMessageMetadataCoreProps extends AstryxSharedBaseProps {
  /** Timestamp content: a string or Timestamp component. */
  timestamp?: React.ReactNode;
  /** Footer content: model info, reaction buttons, copy button. */
  footer?: React.ReactNode;
  /** Message delivery status. Shows icon + label. */
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'error';
}

export const CHAT_MESSAGE_METADATA_CONTRACT: ContractData = {
  name: 'ChatMessageMetadata',
  baseTarget: 'root',
  core: {
    timestamp: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    status: {
      kind: 'enum',
      required: false,
      values: ['sending', 'sent', 'delivered', 'read', 'error'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
