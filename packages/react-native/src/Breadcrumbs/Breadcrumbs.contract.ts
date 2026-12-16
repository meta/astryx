// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Breadcrumbs/Breadcrumbs.doc.mjs) with this library's additions (./Breadcrumbs.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Breadcrumbs core contract: shared by iOS and Android. */
export interface BreadcrumbsCoreProps extends AstryxSharedBaseProps {
  /** BreadcrumbItem elements to render inside the breadcrumb trail. */
  children: React.ReactNode;
  /** Separator rendered between breadcrumb items. The built-in slash mirrors automatically in RTL. */
  separator?: React.ReactNode;
  /** Visual variant: supporting is smaller with secondary text styling. */
  variant?: 'default' | 'supporting';
  /** Accessible label for the nav landmark (aria-label). */
  label?: string;
}

export const BREADCRUMBS_CONTRACT: ContractData = {
  name: 'Breadcrumbs',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    separator: {kind: 'content', required: false, default: '/'},
    variant: {
      kind: 'enum',
      required: false,
      values: ['default', 'supporting'],
      default: 'default',
    },
    label: {kind: 'string', required: false, default: 'Breadcrumb'},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
