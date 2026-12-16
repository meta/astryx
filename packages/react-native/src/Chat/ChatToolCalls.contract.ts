// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatToolCalls.doc.mjs) with this library's additions (./ChatToolCalls.additions.ts).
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

export interface ChatToolCallItem {
  /** Tool or function name. */
  name: string;
  /** Call state; 'complete' when omitted. */
  status?: 'pending' | 'running' | 'complete' | 'error';
  /** What the tool acted on: a path, a command, a query. */
  target?: string;
  /** Pre-formatted duration words ("120ms"). */
  duration?: string;
  /** Lines added. */
  additions?: number;
  /** Lines removed. */
  deletions?: number;
  /** Shown for an error call. */
  errorMessage?: string;
  /** Inspectable output (a CodeBlock), behind a disclosure. */
  resultDetail?: React.ReactNode;
  /** Stable identity while streaming. */
  key?: string;
}

/** ChatToolCalls core contract: shared by iOS and Android. */
export interface ChatToolCallsCoreProps extends AstryxSharedBaseProps {
  /** Array of tool call data. Each item has name, status, target, duration, node, additions, deletions, stats, errorMessage, resultDetail, key, and data. status is one of 'pending', 'running', 'complete', or 'error' (defaults to 'complete'). */
  calls: ReadonlyArray<ChatToolCallItem>;
  /** Custom summary label shown for an expanded group. The translated call count is used when omitted. */
  label?: string;
  /** Controlled expanded state for the group. */
  isExpanded?: boolean;
  /** Default expanded state when uncontrolled. */
  defaultIsExpanded?: boolean;
  /** Callback fired when the expanded state changes. */
  onExpandedChange?: (isExpanded: boolean) => void;
}

export const CHAT_TOOL_CALLS_CONTRACT: ContractData = {
  name: 'ChatToolCalls',
  baseTarget: 'root',
  core: {
    calls: {kind: 'array', required: true},
    label: {kind: 'string', required: false},
    isExpanded: {kind: 'boolean', required: false},
    defaultIsExpanded: {kind: 'boolean', required: false, default: false},
    onExpandedChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
