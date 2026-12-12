// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Typeahead/TypeaheadItem.doc.mjs) with this library's additions (./TypeaheadItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// library types, imported:
//   SearchableItem (src/internal/searchSource)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {SearchableItem} from '../internal/searchSource';

/** TypeaheadItem core contract: shared by iOS and Android. */
export interface TypeaheadItemCoreProps extends AstryxSharedBaseProps {
  /** The search result item to render. */
  item: SearchableItem;
  /** Icon or avatar to display before the label. */
  icon?: React.ReactNode;
  /** Description text displayed below the label. */
  description?: string;
  /** Whether this item is visually disabled. */
  isDisabled?: boolean;
  /** This prop has no effect. Set `item.auxiliaryData.group` on search-source items to group results in Typeahead or BaseTypeahead. */
  group?: string;
}

export const TYPEAHEAD_ITEM_CONTRACT: ContractData = {
  name: 'TypeaheadItem',
  baseTarget: 'root',
  core: {
    item: {kind: 'named', required: true},
    icon: {kind: 'content', required: false},
    description: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    group: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
