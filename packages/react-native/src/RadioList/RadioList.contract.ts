// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/RadioList/RadioList.doc.mjs) with this library's additions (./RadioList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   htmlName (HTML attribute)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** RadioList core contract: shared by iOS and Android. */
export interface RadioListCoreProps extends AstryxSharedBaseProps {
  /** Label text for the radio group (always rendered for accessibility). */
  label: string;
  /** The currently selected value. */
  value: string;
  /** Callback fired when the selected value changes. */
  onChange: (value: string) => void;
  /** RadioListItem elements. */
  children: React.ReactNode;
  /** Whether to visually hide the label. */
  isLabelHidden?: boolean;
  /** Description text displayed below the label. */
  description?: string;
  /** Layout direction of the radio items. */
  orientation?: 'vertical' | 'horizontal';
  /** Whether all radio items are disabled. */
  isDisabled?: boolean;
  /** Explains why the group is disabled. Applies to the whole-group disabled state (isDisabled), not per item. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the radios focusable via aria-disabled (selection stays blocked). Use this instead of wrapping a disabled RadioList in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Whether the radio group is required. */
  isRequired?: boolean;
  /** Whether the field is optional (mutually exclusive with isRequired). */
  isOptional?: boolean;
  /** Status indicator ({ type, message }). */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Size of the radio controls. */
  size?: 'sm' | 'md';
  /** Tooltip text for an info icon next to the label. */
  labelTooltip?: string;
}

export const RADIO_LIST_CONTRACT: ContractData = {
  name: 'RadioList',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: true},
    children: {kind: 'content', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['vertical', 'horizontal'],
      default: 'vertical',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    status: {kind: 'record', required: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    labelTooltip: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'htmlName',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
