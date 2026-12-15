// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MobileNav/MobileNav.doc.mjs) with this library's additions (./MobileNavToggle.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** MobileNavToggle core contract: shared by iOS and Android. */
export interface MobileNavToggleCoreProps extends AstryxSharedBaseProps {
  /** Custom content to render instead of the default hamburger icon. */
  children?: React.ReactNode;
  /** Accessible label for the toggle button. */
  label?: string;
}

export const MOBILE_NAV_TOGGLE_CONTRACT: ContractData = {
  name: 'MobileNavToggle',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    label: {kind: 'string', required: false, default: 'Open navigation'},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
