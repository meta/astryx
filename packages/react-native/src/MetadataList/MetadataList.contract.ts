// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MetadataList/MetadataList.doc.mjs) with this library's additions (./MetadataList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
// diverges from upstream: none
// type overrides:
//   columns (doc type replaced by `'multi' | 'single'`, DECISIONS A5)
//   label (doc type replaced by `{position?: 'start' | 'top'; width?: number}`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** MetadataList core contract: shared by iOS and Android. */
export interface MetadataListCoreProps extends AstryxSharedBaseProps {
  /** Metadata items (MetadataListItem components). */
  children: React.ReactNode;
  /** Column layout mode. */
  columns?: 'multi' | 'single';
  /** Label display configuration. position controls label placement, width sets a custom label column width. Defaults to { position: 'top' } for multi-column layouts. Position is ignored in horizontal mode, which always uses { position: 'top' }. */
  label?: {position?: 'start' | 'top'; width?: number};
  /** Maximum items to show before collapsing with a show more/less toggle. */
  maxNumOfItems?: number;
  /** Layout orientation. Horizontal mode flows items in a row with flex-wrap. */
  orientation?: 'vertical' | 'horizontal';
  /** Optional title or heading above the list. */
  title?: React.ReactNode;
}

export const METADATA_LIST_CONTRACT: ContractData = {
  name: 'MetadataList',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    columns: {
      kind: 'enum',
      required: false,
      values: ['multi', 'single'],
      default: 'single',
    },
    label: {kind: 'record', required: false},
    maxNumOfItems: {kind: 'number', required: false},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['vertical', 'horizontal'],
      default: 'vertical',
    },
    title: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style'],
  divergesFromUpstream: [],
  typeOverrides: ['columns', 'label'],
};
