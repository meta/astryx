// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Link/LinkProvider.doc.mjs) with this library's additions (./LinkProvider.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   component (doc type replaced by `(href: string) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** LinkProvider core contract: shared by iOS and Android. */
export interface LinkProviderCoreProps extends AstryxSharedBaseProps {
  /** Link component to use for all link elements in the subtree (e.g. Next.js Link). It receives accepted `href` and `to` values under the shared navigation rule described on the Link `href` prop. Supported structured destinations, including their `protocol`, are checked without changing object identity. If either supplied destination is rejected, Astryx renders inert content without invoking this component; it does not pass undefined or fall back to the other destination. */
  component: (href: string) => void;
  /** The subtree. Astryx links in it that render through `useLinkComponent`, such as Link and Button with `href`, use `component`, unless a link sets its own `as` or a nearer LinkProvider sets another component. A disabled Link does not use it. */
  children: React.ReactNode;
}

export const LINK_PROVIDER_CONTRACT: ContractData = {
  name: 'LinkProvider',
  baseTarget: 'root',
  core: {
    component: {kind: 'fn', required: true},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['component'],
};
