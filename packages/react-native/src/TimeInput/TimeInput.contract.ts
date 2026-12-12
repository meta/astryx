// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TimeInput/TimeInput.doc.mjs) with this library's additions (./TimeInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   onEntryErrorChange (typed-entry rejection report: the field's typed text has no rejection kinds here yet)
//   entryErrorBehavior (when a typed-entry rejection shows: the field has no rejection message of its own yet)
//   width (CSS length)
//   containerXstyle (web styling input)
//   controlXstyle (web styling input)
// diverges from upstream:
//   presentation (library default (drawn defaults): Astryx draws unless a theme (`native.presentation`, iOS Default) or the provider's `nativePresentation` opts in to native, so an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native')
//   nativePicker (core's legacy alias: unset has no value of its own (presentation decides: the library default, a theme's or the provider's opt-in), so the contract drops core's documented 'touch' default)
//   pickerStyle (RN, iOS only: UIDatePicker style for the native presentation (compact pill, or wheels / inline in a native sheet); core has no prop for it and `presentation` is not overloaded)
// library additions (core does not document them; offered on iOS and Android): pickerStyle
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TimeInput core contract: shared by iOS and Android. */
export interface TimeInputCoreProps extends AstryxSharedBaseProps {
  /** Label text for the input (required for accessibility). */
  label: string;
  /** Visually hides the label while keeping it accessible to screen readers. */
  isLabelHidden?: boolean;
  /** Description text displayed between the label and input. */
  description?: string;
  /** Shows an "(optional)" indicator next to the label. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Marks the field as required and sets aria-required. Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** Disables the input and suppresses interactions. The input stays focusable and exposes `aria-disabled`. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and describes the input (activation stays blocked). Use this instead of wrapping a disabled TimeInput in Tooltip. */
  disabledMessage?: string;
  /** Controlled time value in ISO format (HH:MM or HH:MM:SS). */
  value?: string;
  /** Callback fired when the time changes. Receives undefined when the input is cleared. */
  onChange?: (value: string) => void;
  /** Puts the input into a loading state, displaying a spinner. */
  isLoading?: boolean;
  /** Minimum selectable time in ISO format. Values outside the range are rejected. */
  min?: string;
  /** Maximum selectable time in ISO format. Values outside the range are rejected. */
  max?: string;
  /** Includes seconds in the time display and parsing. */
  hasSeconds?: boolean;
  /** Shows a clear button when a value is set and the input is not disabled. */
  hasClear?: boolean;
  /** Controls the display format. '12h' shows the locale's day period (e.g. '2:30 PM', '오후 2:30'); '24h' uses 24-hour notation (e.g. '14:30'). When unset, follows the InternationalizationProvider locale's hour cycle: en-US reads 12-hour, en-GB and de-DE read 24-hour. To honor a person's own preference, pass it on the locale tag (e.g. 'en-US-u-hc-h23') rather than per field. */
  hourFormat?: '12h' | '24h';
  /** Number of minutes to add or subtract when the user presses the up or down arrow key. Steps are whole minutes; a fractional value leaves the time unchanged. */
  increment?: number;
  /** Which surface selects the time. Unset: the library default 'adaptive-bottom-sheet', unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{TimeInput: 'adaptive-native'}`) opts in to native. Every Astryx value ('adaptive-bottom-sheet', 'bottom-sheet', 'popover', 'text-input') draws the typed field: Astryx's touch time wheels are not built (a known gap). 'adaptive-native': the OS time picker on touch where the platform host is present, else the typed field — hasSeconds, an increment the picker cannot step by, or min/max on Android keep the typed field; 'native' always the OS picker (the typed field with a development warning where no host is present). Native mode forwards min/max and enforces them on commit. */
  presentation?:
    | 'text-input'
    | 'popover'
    | 'bottom-sheet'
    | 'native'
    | 'adaptive-bottom-sheet'
    | 'adaptive-native';
  /** Deprecated: use presentation ('touch' = 'adaptive-native', 'always' = 'native', 'never' = 'text-input'). Unset: presentation's default (the library's 'adaptive-bottom-sheet', or native where a theme or the provider opts in). Presentation wins when both are set. */
  nativePicker?: 'touch' | 'always' | 'never';
  /** Placeholder text shown when no time is selected. When the input is focused and empty, a format hint overrides this text. */
  placeholder?: string;
  /** Controls the height of the input element. */
  size?: 'sm' | 'md' | 'lg';
  /** Status indicator that colors the border and displays an icon. When a message is provided it is rendered below the input. A typed time the field rejects, and a native edit outside min or max, show the field's own error message instead; an error status with a message shows in its place, and the rejection is still announced. A warning or success never replaces a rejection. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Tooltip text rendered as an info icon at the end of the label row. */
  labelTooltip?: string;
  /** iOS only (ignored on Android): how the native picker (presentation 'native', or 'adaptive-native' with the platform host) draws. 'compact' (default) is UIDatePicker's system pill in the field row; 'inline' (a calendar, or a time list) and 'wheels' show a pill that opens that picker in a native sheet with Cancel and Done. An empty value always shows a placeholder pill that opens the full picker in the sheet (UIDatePicker cannot be empty). */
  pickerStyle?: 'compact' | 'inline' | 'wheels';
}

export const TIME_INPUT_CONTRACT: ContractData = {
  name: 'TimeInput',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    value: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    min: {kind: 'string', required: false},
    max: {kind: 'string', required: false},
    hasSeconds: {kind: 'boolean', required: false, default: false},
    hasClear: {kind: 'boolean', required: false, default: false},
    hourFormat: {kind: 'enum', required: false, values: ['12h', '24h']},
    increment: {kind: 'number', required: false, default: 1},
    presentation: {
      kind: 'enum',
      required: false,
      values: [
        'text-input',
        'popover',
        'bottom-sheet',
        'native',
        'adaptive-bottom-sheet',
        'adaptive-native',
      ],
      default: 'adaptive-bottom-sheet',
    },
    nativePicker: {
      kind: 'enum',
      required: false,
      values: ['touch', 'always', 'never'],
    },
    placeholder: {kind: 'string', required: false, default: 'Select a time'},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    labelTooltip: {kind: 'string', required: false},
    pickerStyle: {
      kind: 'enum',
      required: false,
      values: ['compact', 'inline', 'wheels'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'onEntryErrorChange',
    'entryErrorBehavior',
    'width',
    'containerXstyle',
    'controlXstyle',
  ],
  divergesFromUpstream: ['presentation', 'nativePicker', 'pickerStyle'],
  typeOverrides: ['value', 'onChange', 'min', 'max'],
};
