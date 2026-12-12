// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/StatusDot/StatusDot.doc.mjs) with this library's additions (./StatusDot.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream:
//   icon (icon slot declared ahead of upstream (web-only in core), DECISIONS A1)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** StatusDot core contract: shared by iOS and Android. */
export interface StatusDotCoreProps extends AstryxSharedBaseProps {
  /** Semantic color variant. */
  variant: 'success' | 'warning' | 'error' | 'accent' | 'neutral';
  /** Accessible label surfaced via aria-label. */
  label: string;
  /** Enables a pulse animation; respects prefers-reduced-motion: reduce. */
  isPulsing?: boolean;
  /** Tooltip text shown on hover to explain the status meaning. */
  tooltip?: string;
  /** Optional icon rendered centered inside the dot, painted in currentColor (the variant's ink). Gives the status a non-color mark, so use a different icon per status. Booleans and empty strings are ignored, so `cond && <Icon />` is safe. Same contract as AvatarStatusDot. */
  icon?: IconName;
}

export const STATUS_DOT_CONTRACT: ContractData = {
  name: 'StatusDot',
  baseTarget: 'root',
  core: {
    variant: {
      kind: 'enum',
      required: true,
      values: ['success', 'warning', 'error', 'accent', 'neutral'],
    },
    label: {kind: 'string', required: true},
    isPulsing: {kind: 'boolean', required: false, default: false},
    tooltip: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: ['icon'],
  typeOverrides: [],
};
