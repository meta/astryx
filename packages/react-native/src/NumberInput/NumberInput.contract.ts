// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/NumberInput/NumberInput.doc.mjs) with this library's additions (./NumberInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   onKeyDown (callback argument: DOM event)
//   onEntryErrorChange (typed-entry rejection report: the field's typed text has no rejection kinds here yet)
//   entryErrorBehavior (when a typed-entry rejection shows: the field has no rejection message of its own yet)
//   formatValue (callback returns a value; only void callbacks are portable today)
//   isWheelEnabled (pointer-wheel stepping; touch platforms have no scroll wheel over a field)
//   hasClear (clearing reports null through onChange, which the portable `(value: number) => void` cannot carry)
//   htmlName (HTML attribute)
//   autoComplete (HTML autocomplete attribute)
//   onFocus (callback argument: DOM event)
//   onBlur (callback argument: DOM event)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   startIcon (icon slot declared ahead of upstream, DECISIONS A1)
//   labelIcon (icon slot declared ahead of upstream, DECISIONS A1)
//   hasNumberSteppers (a quantity stepper beside the field: core shows its steppers only on fine pointers; on a phone − and + buttons are the way to go from 1 to 2 without the keyboard, so they are drawn here at the field's end)
//   width (Core's width is a CSS length; here a number of dp for the whole field (a 72 or 96 dp quantity field))
// type overrides:
//   width (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** NumberInput core contract: shared by iOS and Android. */
export interface NumberInputCoreProps extends AstryxSharedBaseProps {
  /** Label text for the input (always rendered for accessibility). */
  label: string;
  /** Current value of the input. */
  value: number;
  /** Callback fired when a valid text edit commits on blur or Enter, or when a step or clear control changes the value. */
  onChange: (value: number) => void;
  /** Size variant. */
  size?: 'sm' | 'md' | 'lg';
  /** Visually hide the label (still accessible to screen readers). */
  isLabelHidden?: boolean;
  /** Description text displayed between the label and input. */
  description?: string;
  /** Whether the field is optional (mutually exclusive with isRequired). */
  isOptional?: boolean;
  /** Whether the field is required (mutually exclusive with isOptional). */
  isRequired?: boolean;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Makes the input read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only input is not dimmed and keeps its form value. Stepping is off in every form while read-only: arrow keys, the wheel, and the number steppers. isDisabled takes precedence when both are set. */
  isReadOnly?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (the field becomes read-only). Use this instead of wrapping a disabled NumberInput in Tooltip. */
  disabledMessage?: string;
  /** Placeholder text. */
  placeholder?: string;
  /** Tooltip text to display in an info icon at the end of the label. */
  labelTooltip?: string;
  /** Icon to display at the start of the input. See `astryx docs icons` for valid semantic names. */
  startIcon?: IconName;
  /** Icon to display before the label text. See `astryx docs icons` for valid semantic names. */
  labelIcon?: IconName;
  /** Validation status with optional message. Typing never shows a rejection: a typed number is complete only at commit. When Enter or blur meets text that is not a number, a fraction in an integer-only field, or any number while min is above max, the text stays in the field and the field shows its own error message in place of status. An error status with a message shows instead of that message, and the rejection is still announced and marks the field invalid. A warning or success status, or an error status without a message, never replaces it. A number outside an ordinary range clamps instead. */
  status?: {type: 'error' | 'warning' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Minimum value allowed. A smaller entry commits at this value on blur or Enter. */
  min?: number;
  /** Maximum value allowed. A larger entry commits at this value on blur or Enter. */
  max?: number;
  /** Step increment for the input. */
  step?: number;
  /** Shows increment and decrement buttons at the end of the input on fine pointers. Hidden on coarse pointers (such as touch screens); text entry and keyboard stepping remain available. Holding a button with a mouse or a pen repeats the step and commits once, when the hold ends. */
  hasNumberSteppers?: boolean;
  /** Units text to display at the end of the input (e.g., "%" or "GB"). */
  units?: string;
  /** Only allow integer values (no floating point). */
  isIntegerOnly?: boolean;
  /** Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned. */
  width?: number;
  /** Whether to focus the input on mount. */
  hasAutoFocus?: boolean;
  /** Callback fired when the user presses the Enter key. */
  onEnter?: () => void;
}

export const NUMBER_INPUT_CONTRACT: ContractData = {
  name: 'NumberInput',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'number', required: true},
    onChange: {kind: 'fn', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    isLabelHidden: {kind: 'boolean', required: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false},
    isRequired: {kind: 'boolean', required: false},
    isDisabled: {kind: 'boolean', required: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    placeholder: {kind: 'string', required: false},
    labelTooltip: {kind: 'string', required: false},
    startIcon: {kind: 'icon', required: false},
    labelIcon: {kind: 'icon', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    min: {kind: 'number', required: false},
    max: {kind: 'number', required: false},
    step: {kind: 'number', required: false, default: 1},
    hasNumberSteppers: {kind: 'boolean', required: false, default: false},
    units: {kind: 'string', required: false},
    isIntegerOnly: {kind: 'boolean', required: false},
    width: {kind: 'number', required: false},
    hasAutoFocus: {kind: 'boolean', required: false},
    onEnter: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'onKeyDown',
    'onEntryErrorChange',
    'entryErrorBehavior',
    'formatValue',
    'isWheelEnabled',
    'hasClear',
    'htmlName',
    'autoComplete',
    'onFocus',
    'onBlur',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [
    'startIcon',
    'labelIcon',
    'hasNumberSteppers',
    'width',
  ],
  typeOverrides: ['width'],
};
