// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CheckboxInput/CheckboxInput.doc.mjs) with this library's additions (./CheckboxInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   changeAction (callback returns a value; only void callbacks are portable today)
//   htmlName (HTML attribute)
//   onFocus (callback argument: DOM event)
//   onBlur (callback argument: DOM event)
//   width (CSS length)
// diverges from upstream:
//   labelIcon (icon slot declared ahead of upstream, DECISIONS A1)
// type overrides:
//   value (doc type replaced by `CheckboxValue`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   CheckboxValue (src/CheckboxInput/internal/checkboxValue)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {CheckboxValue} from '../CheckboxInput/internal/checkboxValue';

/** CheckboxInput core contract: shared by iOS and Android. */
export interface CheckboxInputCoreProps extends AstryxSharedBaseProps {
  /** Label text for the checkbox (always rendered for accessibility). */
  label: string;
  /** Whether to visually hide the label (still accessible to screen readers). */
  isLabelHidden?: boolean;
  /** Description text displayed below the label. */
  description?: string;
  /** Whether the checkbox is checked, unchecked, or indeterminate. */
  value: CheckboxValue;
  /** Callback fired when the checkbox state changes. */
  onChange?: (checked: boolean) => void;
  /** Whether the checkbox is in a loading state. Shows spinner and prevents interaction. */
  isLoading?: boolean;
  /** Whether the checkbox is disabled. */
  isDisabled?: boolean;
  /** Explains why the checkbox is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the checkbox focusable via aria-disabled (toggling stays blocked). Use this instead of wrapping a disabled CheckboxInput in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Whether the checkbox is read-only. Displays the current state at full opacity but prevents interaction. Unlike `isDisabled`, read-only checkboxes are not visually dimmed. */
  isReadOnly?: boolean;
  /** Whether the field is optional. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Whether the checkbox is required. Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** The size of the checkbox. sm for compact layouts, md for default. Under a coarse pointer a labelled checkbox’s target grows toward 44 px through an invisible hit area. It never shrinks below the row and stops at half the gap to a closer neighbour; nothing changes size. */
  size?: 'sm' | 'md';
  /** Semantic icon name or custom content displayed before the label text. See `astryx docs icons` for valid semantic names. */
  labelIcon?: IconName;
  /** Status indicator. Displays a colored message box below the checkbox and sets aria-invalid for errors. */
  status?: {type: 'error' | 'warning' | 'success'; message: string};
}

export const CHECKBOX_INPUT_CONTRACT: ContractData = {
  name: 'CheckboxInput',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    value: {kind: 'named', required: true},
    onChange: {kind: 'fn', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    labelIcon: {kind: 'icon', required: false},
    status: {kind: 'record', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref', 'changeAction', 'htmlName', 'onFocus', 'onBlur', 'width'],
  divergesFromUpstream: ['labelIcon'],
  typeOverrides: ['value'],
};
