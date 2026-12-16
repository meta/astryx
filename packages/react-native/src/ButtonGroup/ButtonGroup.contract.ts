// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ButtonGroup/ButtonGroup.doc.mjs) with this library's additions (./ButtonGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   xstyle (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ButtonGroup core contract: shared by iOS and Android. */
export interface ButtonGroupCoreProps extends AstryxSharedBaseProps {
  /** Button or IconButton children. */
  children: React.ReactNode;
  /** Accessible label for the group (aria-label). */
  label: string;
  /** Layout direction of the button group. */
  orientation?: 'horizontal' | 'vertical';
  /** Default size for buttons in the group. Individual buttons can override. */
  size?: 'sm' | 'md' | 'lg';
  /** Whether all buttons in the group are disabled. */
  isDisabled?: boolean;
  /** Resting shadow depth for the whole group. The connected buttons share one surface, so the shadow lifts them as a unit. Use for a group that floats above content. */
  elevation?: 'none' | 'low' | 'med' | 'high';
}

export const BUTTON_GROUP_CONTRACT: ContractData = {
  name: 'ButtonGroup',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref', 'xstyle', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
