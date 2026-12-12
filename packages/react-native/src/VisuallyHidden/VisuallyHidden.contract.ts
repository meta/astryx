// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/VisuallyHidden/VisuallyHidden.doc.mjs) with this library's additions (./VisuallyHidden.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web element choice)
// diverges from upstream:
//   isHeading (Core's VisuallyHidden picks a heading element with the web-only `as` (h1–h6); native has no element choice, so this boolean gives the hidden words the platform heading trait)
// library additions (core does not document them; offered on iOS and Android): isHeading
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** VisuallyHidden core contract: shared by iOS and Android. */
export interface VisuallyHiddenCoreProps extends AstryxSharedBaseProps {
  /** Content exposed to assistive technology while hidden from sight. */
  children?: React.ReactNode;
  /** The words are a heading (a screen's or a region's name): screen readers announce them as a heading and the headings rotor lands on them. The platform heading trait on the hidden Text itself; a Heading nested inside is dropped from the iOS accessibility tree. */
  isHeading?: boolean;
}

export const VISUALLY_HIDDEN_CONTRACT: ContractData = {
  name: 'VisuallyHidden',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    isHeading: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as'],
  divergesFromUpstream: ['isHeading'],
  typeOverrides: [],
};
