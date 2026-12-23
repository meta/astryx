// Copyright (c) Meta Platforms, Inc. and affiliates.

// Core has no Timeline and no thread
// line; the nearest concept is Stepper's "Connector" (the track drawn between indicators), whose name this follows. It
// is a layout primitive for an avatar column: the line above the avatar, the avatar, the line below it. The `above` and
// `below` names are the ledger's; the insets take core's space steps (Stack `gap`).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ThreadConnector core contract: shared by iOS and Android. */
export interface ThreadConnectorCoreProps extends AstryxSharedBaseProps {
  /** The node the line joins (an Avatar). Optional: without it the connector is just its line pieces. */
  children?: React.ReactNode;
  /** Draws the line from the column's top edge down to the child: this row continues the one above. */
  above?: boolean;
  /** Draws the line from under the child to the column's bottom edge, growing with the row: the next row continues it. */
  below?: boolean;
  /** Space above the child, a core space step (the row's top inset); the `above` line fills it. */
  insetTop?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Space under the last piece, a core space step (the row's bottom inset when nothing continues below). */
  insetBottom?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Content under the line (a stack of replier avatars), pinned to the column's bottom. */
  footer?: React.ReactNode;
}

const SPACE_STEPS = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10] as const;

export const THREAD_CONNECTOR_CONTRACT: ContractData = {
  name: 'ThreadConnector',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    above: {kind: 'boolean', required: false, default: false},
    below: {kind: 'boolean', required: false, default: false},
    insetTop: {
      kind: 'numberEnum',
      required: false,
      values: [...SPACE_STEPS],
      default: 0,
    },
    insetBottom: {
      kind: 'numberEnum',
      required: false,
      values: [...SPACE_STEPS],
      default: 0,
    },
    footer: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
