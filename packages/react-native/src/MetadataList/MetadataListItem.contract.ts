// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MetadataList/MetadataListItem.doc.mjs) with this library's additions (./MetadataListItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   ref (web element reference)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** MetadataListItem core contract: shared by iOS and Android. */
export interface MetadataListItemCoreProps extends AstryxSharedBaseProps {
  /** Content value for this metadata item. */
  children: React.ReactNode;
  /** Label text for this metadata item. */
  label: string;
  /** Icon rendered before the label text. */
  icon?: React.ReactNode;
}

export const METADATA_LIST_ITEM_CONTRACT: ContractData = {
  name: 'MetadataListItem',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    icon: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
