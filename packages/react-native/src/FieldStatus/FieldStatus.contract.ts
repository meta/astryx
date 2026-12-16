// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/FieldStatus/FieldStatus.doc.mjs) with this library's additions (./FieldStatus.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** FieldStatus core contract: shared by iOS and Android. */
export interface FieldStatusCoreProps extends AstryxSharedBaseProps {
  /** Status type. */
  type: 'error' | 'warning' | 'success';
  /** Status message text. */
  message: string;
  /** Visual variant: attached overlaps the input, detached floats below. */
  variant?: 'attached' | 'detached';
}

export const FIELD_STATUS_CONTRACT: ContractData = {
  name: 'FieldStatus',
  baseTarget: 'root',
  core: {
    type: {
      kind: 'enum',
      required: true,
      values: ['error', 'warning', 'success'],
    },
    message: {kind: 'string', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached'],
      default: 'attached',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
