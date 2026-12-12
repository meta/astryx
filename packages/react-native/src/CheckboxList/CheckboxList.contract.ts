// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CheckboxList/CheckboxList.doc.mjs) with this library's additions (./CheckboxList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   isOptional (new in core 0.7.17; not offered here yet)
//   isRequired (new in core 0.7.17; not offered here yet)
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

/** CheckboxList core contract: shared by iOS and Android. */
export interface CheckboxListCoreProps extends AstryxSharedBaseProps {
  /** Label text for the checkbox group (always rendered for accessibility). */
  label: string;
  /** CheckboxListItem elements. */
  children: React.ReactNode;
  /** The currently selected values (collection mode). */
  value?: ReadonlyArray<string>;
  /** Callback fired when the selected values change. */
  onChange?: (values: ReadonlyArray<string>) => void;
  /** Whether to visually hide the label. */
  isLabelHidden?: boolean;
  /** Description text displayed below the label. */
  description?: string;
  /** Spacing density for list items. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Whether to show dividers between items. */
  hasDividers?: boolean;
  /** Whether all checkbox items are disabled. */
  isDisabled?: boolean;
  /** Explains why the group is disabled. Applies to the whole-group disabled state (isDisabled), not per item. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the checkboxes focusable via aria-disabled (toggling stays blocked). Use this instead of wrapping a disabled CheckboxList in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Whether all checkbox items are read-only. Displays the current state at full opacity but prevents interaction. Unlike isDisabled, read-only checkboxes are not visually dimmed. */
  isReadOnly?: boolean;
  /** Status indicator ({ type, message }). */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
}

export const CHECKBOX_LIST_CONTRACT: ContractData = {
  name: 'CheckboxList',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    children: {kind: 'content', required: true},
    value: {kind: 'array', required: false},
    onChange: {kind: 'fn', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    hasDividers: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    status: {kind: 'record', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'isOptional',
    'isRequired',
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
