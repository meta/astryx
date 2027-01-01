// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DateInput/DateInput.doc.mjs) with this library's additions (./DateInput.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   dateConstraints (array item: callback returns a value; only void callbacks are portable today)
//   onEntryErrorChange (typed-entry rejection report: the field's typed text has no rejection kinds here yet)
//   entryErrorBehavior (when a typed-entry rejection shows: the field has no rejection message of its own yet)
//   calendar (a calendar system for typed dates and the native picker: React Native DateInput draws only the Astryx picker, whose months are Gregorian)
//   nativePicker (core's legacy native-picker switch: React Native DateInput draws only the Astryx picker)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   presentation (no native surface: React Native DateInput draws only the Astryx picker, so 'native' and 'adaptive-native' are not offered, and an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native'; a theme's or the provider's native presentation does not reach it)
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
//   weekStartsOn (doc type replaced by `0 | 1 | 2 | 3 | 4 | 5 | 6`, DECISIONS A5)
//   format (doc type replaced by `'date' | 'date_long' | 'date_weekday' | 'system_date'`, DECISIONS A5)
//   presentation (doc type replaced by `'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet'`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DateInput core contract: shared by iOS and Android. */
export interface DateInputCoreProps extends AstryxSharedBaseProps {
  /** Label text. */
  label: string;
  /** Visually hide the label. */
  isLabelHidden?: boolean;
  /** Helper text displayed below the label. */
  description?: string;
  /** Show an "(optional)" indicator next to the label. */
  isOptional?: boolean;
  /** Mark the field as required. */
  isRequired?: boolean;
  /** Disable the input and calendar. The field stays focusable and exposes `aria-disabled`; typing and opening are blocked. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus (activation stays blocked). Use this instead of wrapping a disabled DateInput in Tooltip. */
  disabledMessage?: string;
  /** Selected date in YYYY-MM-DD format. */
  value?: string;
  /** Callback invoked when the selected date changes. */
  onChange?: (value: string) => void;
  /** Whether the input is in a loading state. The field stays focusable and exposes `aria-busy` with a spinner; typing, picking, and clearing are blocked until loading ends. */
  isLoading?: boolean;
  /** Minimum selectable date (YYYY-MM-DD). */
  min?: string;
  /** Maximum selectable date (YYYY-MM-DD). */
  max?: string;
  /** Placeholder text shown in the text input. A caller placeholder replaces the calendar format hint. */
  placeholder?: string;
  /** Size of the input control. */
  size?: 'sm' | 'md' | 'lg';
  /** Status indicator object for error, warning, or success states with a message. For a date the field rejects, typed or picked in the native control, and for unreadable or unfinished text that Enter or blur keeps, the field shows its own error message instead; with onEntryErrorChange, an error status with a message shows in place of that message. A warning or success never replaces a rejection. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Tooltip text displayed via an info icon at the end of the label. */
  labelTooltip?: string;
  /** Shows a clear (×) button when a date value is set. Clicking it clears the value and returns focus to the input. */
  hasClear?: boolean;
  /** Number of months displayed simultaneously in the calendar popover. */
  numberOfMonths?: 1 | 2;
  /** First day of week in Astryx calendar surfaces. A number (0 = Sunday to 6 = Saturday) or a three-letter day name; native pickers remain browser/OS-owned. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** How the committed date value is displayed. Named values are reused from Timestamp's format vocabulary: 'date' shows 'Mar 21, 2026', 'date_long' shows 'March 21, 2026', 'date_weekday' shows 'Wed, Mar 21, 2026', 'system_date' shows '2026-03-21'. 'date', 'date_long', and 'date_weekday' write the date in the field's calendar; 'system_date' stays the Gregorian ISO date. A function receives the ISO value and returns a custom string; the field cannot re-commit text it cannot read back. Applies only to the committed value, never to text being typed. */
  format?: 'date' | 'date_long' | 'date_weekday' | 'system_date';
  /** Which Astryx surface draws the date picker. 'adaptive-bottom-sheet' (default): the bottom-sheet calendar on touch, the popover once a mouse or trackpad is used on the field; 'popover' and 'bottom-sheet' force that surface on every pointer. React Native DateInput never shows the OS picker: a theme's `native.presentation` or the provider's `nativePresentation` does not change it. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet';
}

export const DATE_INPUT_CONTRACT: ContractData = {
  name: 'DateInput',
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
    placeholder: {kind: 'string', required: false, default: 'Select a date'},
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
    hasClear: {kind: 'boolean', required: false, default: false},
    numberOfMonths: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2],
      default: 1,
    },
    weekStartsOn: {
      kind: 'numberEnum',
      required: false,
      values: [0, 1, 2, 3, 4, 5, 6],
      default: 0,
    },
    format: {
      kind: 'enum',
      required: false,
      values: ['date', 'date_long', 'date_weekday', 'system_date'],
      default: 'date_long',
    },
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive-bottom-sheet'],
      default: 'adaptive-bottom-sheet',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'dateConstraints',
    'onEntryErrorChange',
    'entryErrorBehavior',
    'calendar',
    'nativePicker',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: ['presentation'],
  typeOverrides: [
    'value',
    'onChange',
    'min',
    'max',
    'weekStartsOn',
    'format',
    'presentation',
  ],
};
