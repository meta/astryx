// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/NavIcon/NavIcon.doc.mjs) with this library's additions (./NavIcon.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** NavIcon core contract: shared by iOS and Android. */
export interface NavIconCoreProps extends AstryxSharedBaseProps {
  /** The icon element to render inside the circular background. Should be an Icon or similar icon component. */
  icon: React.ReactNode;
}

export const NAV_ICON_CONTRACT: ContractData = {
  name: 'NavIcon',
  baseTarget: 'root',
  core: {icon: {kind: 'content', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
