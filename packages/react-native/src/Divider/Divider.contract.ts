// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Divider/Divider.doc.mjs) with this library's additions (./Divider.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Divider core contract: shared by iOS and Android. */
export interface DividerCoreProps extends AstryxSharedBaseProps {
  /** Orientation of the divider. */
  orientation?: 'horizontal' | 'vertical';
  /** Optional label centered on the divider. Numeric zero is preserved; null, booleans, and empty strings render no label. */
  label?: string;
  /** Visual weight of the divider line. */
  variant?: 'subtle' | 'strong';
  /** Extend the divider to container edges with negative margins. */
  isFullBleed?: boolean;
}

export const DIVIDER_CONTRACT: ContractData = {
  name: 'Divider',
  baseTarget: 'root',
  core: {
    orientation: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    label: {kind: 'string', required: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['subtle', 'strong'],
      default: 'subtle',
    },
    isFullBleed: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
