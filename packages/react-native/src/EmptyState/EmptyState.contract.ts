// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/EmptyState/EmptyState.doc.mjs) with this library's additions (./EmptyState.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** EmptyState core contract: shared by iOS and Android. */
export interface EmptyStateCoreProps extends AstryxSharedBaseProps {
  /** Primary message rendered as the configured heading level inside the empty state. */
  title: string;
  /** Optional secondary text providing additional context below the title. */
  description?: string;
  /** Optional icon or illustration displayed above the title; rendered as decorative (aria-hidden="true"). */
  icon?: IconName;
  /** Optional action buttons displayed below the description, laid out horizontally by default and stacked vertically when isCompact is true. */
  actions?: React.ReactNode;
  /** Controls only the rendered HTML heading tag (h1-h6) so the title fits the document outline. This is a semantic change for accessibility and does not change the visual size of the title, which stays fixed regardless of level. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Enables the compact variant with reduced spacing for constrained content areas. */
  isCompact?: boolean;
}

export const EMPTY_STATE_CONTRACT: ContractData = {
  name: 'EmptyState',
  baseTarget: 'container',
  core: {
    title: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
    actions: {kind: 'content', required: false},
    headingLevel: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2, 3, 4, 5, 6],
      default: 3,
    },
    isCompact: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
