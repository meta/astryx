// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Indicator/Indicator.doc.mjs) with this library's additions (./CheckboxIndicator.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CheckboxIndicator core contract: shared by iOS and Android. */
export interface CheckboxIndicatorCoreProps extends AstryxSharedBaseProps {
  /** Which state to draw. An indicator draws in EVERY state: the unchecked box is an empty box, not nothing. */
  state: 'unchecked' | 'checked' | 'indeterminate';
  /** Control size: 20px or 24px. */
  size?: 'sm' | 'md';
  /** Whether the owning control is disabled. Purely visual; the owner keeps the real disabled semantics. */
  isDisabled?: boolean;
  /** Rendered inside the chrome INSTEAD of the state mark when the shallow `isRenderable(children)` check accepts the value. The helper excludes `null`, `undefined`, booleans, and the empty string; React elements and containers take the replacement path even when their descendants render nothing. CheckboxInput passes its loading Spinner through as `children={isBusy && <Spinner/>}`, so replacements should use the same helper rather than a nullish check. */
  children?: React.ReactNode;
}

export const CHECKBOX_INDICATOR_CONTRACT: ContractData = {
  name: 'CheckboxIndicator',
  baseTarget: 'root',
  core: {
    state: {
      kind: 'enum',
      required: true,
      values: ['unchecked', 'checked', 'indeterminate'],
    },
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
