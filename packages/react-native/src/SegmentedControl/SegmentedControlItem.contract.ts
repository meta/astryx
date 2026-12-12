// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SegmentedControl/SegmentedControlItem.doc.mjs) with this library's additions (./SegmentedControlItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   icon (icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** SegmentedControlItem core contract: shared by iOS and Android. */
export interface SegmentedControlItemCoreProps extends AstryxSharedBaseProps {
  /** Unique value for this segment, matched against the parent value. */
  value: string;
  /** Accessible label for this segment. Rendered as visible text unless isLabelHidden is true. */
  label: string;
  /** Whether the label is visually hidden. When true, only the icon is displayed and label is used as aria-label. */
  isLabelHidden?: boolean;
  /** Icon element displayed before the label. */
  icon?: IconName;
  /** Whether this individual item is disabled. A disabled selected item keeps the control's Tab stop. */
  isDisabled?: boolean;
}

export const SEGMENTED_CONTROL_ITEM_CONTRACT: ContractData = {
  name: 'SegmentedControlItem',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    icon: {kind: 'icon', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['icon'],
  typeOverrides: [],
};
