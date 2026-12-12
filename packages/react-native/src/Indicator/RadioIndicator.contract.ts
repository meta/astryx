// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Indicator/Indicator.doc.mjs) with this library's additions (./RadioIndicator.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** RadioIndicator core contract: shared by iOS and Android. */
export interface RadioIndicatorCoreProps extends AstryxSharedBaseProps {
  /** Which state to draw. Radio belongs to the singleSelection family, which has no partial state. */
  state: 'unchecked' | 'checked';
  /** Control size: 20px or 24px. */
  size?: 'sm' | 'md';
  /** Whether the owning control is disabled. Purely visual; the owner keeps the real disabled semantics. */
  isDisabled?: boolean;
  /** Rendered inside the chrome INSTEAD of the state mark. */
  children?: React.ReactNode;
}

export const RADIO_INDICATOR_CONTRACT: ContractData = {
  name: 'RadioIndicator',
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
