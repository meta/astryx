// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Spinner/Spinner.doc.mjs) with this library's additions (./Spinner.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   aria-label (HTML attribute)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Spinner core contract: shared by iOS and Android. */
export interface SpinnerCoreProps extends AstryxSharedBaseProps {
  /** Spinner size: ring diameter (10px, 14px, 18px, 28px). */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Color shade for light or dark backgrounds. */
  shade?: 'default' | 'onMedia' | 'subtle' | 'inherit';
  /** Visible content below the spinner. A string label names the indicator through aria-labelledby. */
  label?: string;
}

export const SPINNER_CONTRACT: ContractData = {
  name: 'Spinner',
  baseTarget: 'root',
  core: {
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg', 'xl'],
      default: 'md',
    },
    shade: {
      kind: 'enum',
      required: false,
      values: ['default', 'onMedia', 'subtle', 'inherit'],
      default: 'default',
    },
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['aria-label', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
