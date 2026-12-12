// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TreeList/TreeList.doc.mjs) with this library's additions (./TreeList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   animatedLayout (type "AnimatedLayout" has no portable definition yet)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface TreeListItemData {
  id: string;
  label: string;
  description?: string;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
  children?: ReadonlyArray<TreeListItemData>;
  isExpanded?: boolean;
  isSelected?: boolean;
  isDisabled?: boolean;
}

/** TreeList core contract: shared by iOS and Android. */
export interface TreeListCoreProps extends AstryxSharedBaseProps {
  /** Recursive tree item data with id, label, optional children and isExpanded, plus optional xstyle, className, and style applied to that item row. */
  items: ReadonlyArray<TreeListItemData>;
  /** Spacing density for items. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Visual treatment of the hierarchy guide lines. lineGuides shows connector lines; noGuides hides them, keeping indentation. Orthogonal to density. */
  variant?: 'lineGuides' | 'noGuides';
  /** Header content, associated with the tree via aria-labelledby. */
  header?: React.ReactNode;
}

export const TREE_LIST_CONTRACT: ContractData = {
  name: 'TreeList',
  baseTarget: 'root',
  core: {
    items: {kind: 'array', required: true},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['lineGuides', 'noGuides'],
      default: 'lineGuides',
    },
    header: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['animatedLayout', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
