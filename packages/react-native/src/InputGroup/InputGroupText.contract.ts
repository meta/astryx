// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/InputGroup/InputGroupText.doc.mjs) with this library's additions (./InputGroupText.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** InputGroupText core contract: shared by iOS and Android. */
export interface InputGroupTextCoreProps extends AstryxSharedBaseProps {
  /** Text or icon content. */
  children: React.ReactNode;
}

export const INPUT_GROUP_TEXT_CONTRACT: ContractData = {
  name: 'InputGroupText',
  baseTarget: 'root',
  core: {children: {kind: 'content', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
