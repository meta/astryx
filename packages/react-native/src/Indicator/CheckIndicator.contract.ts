// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Indicator/Indicator.doc.mjs) with this library's additions (./CheckIndicator.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CheckIndicator core contract: shared by iOS and Android. */
export interface CheckIndicatorCoreProps extends AstryxSharedBaseProps {
  /** Which state to draw. The default renders nothing when unchecked; a replacement may draw in both states. */
  state: 'unchecked' | 'checked';
  /** Control size, matching the other indicators. */
  size?: 'sm' | 'md';
  /** Whether the owning row is disabled. Purely visual; the owner keeps the real disabled semantics. */
  isDisabled?: boolean;
  /** Rendered INSTEAD of the mark, in every state: a host showing a pending Spinner passes it through whether or not the row is chosen. */
  children?: React.ReactNode;
}

export const CHECK_INDICATOR_CONTRACT: ContractData = {
  name: 'CheckIndicator',
  baseTarget: 'root',
  core: {
    state: {kind: 'enum', required: true, values: ['unchecked', 'checked']},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    isDisabled: {kind: 'boolean', required: false, default: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
