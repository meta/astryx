// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Blockquote/Blockquote.doc.mjs) with this library's additions (./Blockquote.additions.ts).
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

/** Blockquote core contract: shared by iOS and Android. */
export interface BlockquoteCoreProps extends AstryxSharedBaseProps {
  /** Content of the blockquote. */
  children: React.ReactNode;
  /** Optional attribution for the quote. Rendered in a <cite> element after the quoted content. */
  cite?: React.ReactNode;
}

export const BLOCKQUOTE_CONTRACT: ContractData = {
  name: 'Blockquote',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    cite: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
