// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatSystemMessage.doc.mjs) with this library's additions (./ChatSystemMessage.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatSystemMessage core contract: shared by iOS and Android. */
export interface ChatSystemMessageCoreProps extends AstryxSharedBaseProps {
  /** System message content: factual text or React content such as a date, join/leave notice, or status change. Long default content wraps within the available width. */
  children: React.ReactNode;
  /** Visual variant. 'default' renders centered text. 'divider' adds horizontal lines on each side via Divider: use for date separators and section breaks. */
  variant?: 'default' | 'divider';
  /** Optional caller-provided icon content. Rendered before the message in the default variant; the divider variant currently does not render it. Wrap in Icon for consistent sizing. */
  icon?: React.ReactNode;
}

export const CHAT_SYSTEM_MESSAGE_CONTRACT: ContractData = {
  name: 'ChatSystemMessage',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['default', 'divider'],
      default: 'default',
    },
    icon: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
