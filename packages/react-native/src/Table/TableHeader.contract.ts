// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/TableHeader.doc.mjs) with this library's additions (./TableHeader.additions.ts).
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

/** TableHeader core contract: shared by iOS and Android. */
export interface TableHeaderCoreProps extends AstryxSharedBaseProps {
  /** The <thead> rows. */
  children: React.ReactNode;
}

export const TABLE_HEADER_CONTRACT: ContractData = {
  name: 'TableHeader',
  baseTarget: 'root',
  core: {children: {kind: 'content', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
