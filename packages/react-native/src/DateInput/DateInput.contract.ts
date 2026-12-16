// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DateInput/DateInput.doc.mjs) with this library's additions (./DateInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   dateConstraints (array item: callback returns a value; only void callbacks are portable today)
//   onEntryErrorChange (typed-entry rejection report: the field's typed text has no rejection kinds here yet)
//   entryErrorBehavior (when a typed-entry rejection shows: the field has no rejection message of its own yet)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   presentation (library default (drawn defaults): Astryx draws unless a theme (`native.presentation`, iOS Default) or the provider's `nativePresentation` opts in to native, so an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native')
//   nativePicker (core's legacy alias: unset has no value of its own (presentation decides: the library default, a theme's or the provider's opt-in), so the contract drops core's documented 'touch' default)
//   calendar (presentation only: a calendar other than gregory or iso8601 keeps the Astryx surface (the native picker is Gregorian), and the Astryx surfaces draw Gregorian months; core also reads and writes typed dates in the calendar)
//   pickerStyle (RN, iOS only: UIDatePicker style for the native presentation (compact pill, inline calendar or wheels in a native sheet); core has no prop for it and `presentation` is not overloaded)
// library additions (core does not document them; offered on iOS and Android): pickerStyle
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
//   weekStartsOn (doc type replaced by `0 | 1 | 2 | 3 | 4 | 5 | 6`, DECISIONS A5)
//   format (doc type replaced by `'date' | 'date_long' | 'date_weekday' | 'system_date'`, DECISIONS A5)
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
  /** The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'. */
  calendar?:
    | 'gregory'
    | 'iso8601'
    | 'buddhist'
    | 'roc'
    | 'japanese'
    | 'persian'
    | 'indian'
    | 'hebrew'
    | 'chinese'
    | 'dangi'
    | 'coptic'
    | 'ethiopic'
    | 'ethioaa'
    | 'islamic-civil'
    | 'islamic-tbla'
    | 'islamic-umalqura';
  /** Which surface draws the date picker. Unset: the library default 'adaptive-bottom-sheet' (Astryx's bottom-sheet calendar on touch, the popover on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': the OS picker on touch where the platform host is present (iOS UIDatePicker, Android's Material date picker), else the bottom sheet; the popover on a fine pointer; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer. A native picker never shows weekStartsOn, numberOfMonths or a non-Gregorian calendar; those keep the Astryx surface. */
  presentation?:
    | 'popover'
    | 'bottom-sheet'
    | 'native'
    | 'adaptive-bottom-sheet'
    | 'adaptive-native';
  /** Deprecated: use presentation ('touch' = 'adaptive-native', 'always' = 'native', 'never' = 'adaptive-bottom-sheet'). Unset: presentation's default (the library's 'adaptive-bottom-sheet', or native where a theme or the provider opts in). Presentation wins when both are set. */
  nativePicker?: 'touch' | 'always' | 'never';
  /** iOS only (ignored on Android): how the native picker (presentation 'native', or 'adaptive-native' with the platform host) draws. 'compact' (default) is UIDatePicker's system pill in the field row; 'inline' (a calendar, or a time list) and 'wheels' show a pill that opens that picker in a native sheet with Cancel and Done. An empty value always shows a placeholder pill that opens the full picker in the sheet (UIDatePicker cannot be empty). */
  pickerStyle?: 'compact' | 'inline' | 'wheels';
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
    calendar: {
      kind: 'enum',
      required: false,
      values: [
        'gregory',
        'iso8601',
        'buddhist',
        'roc',
        'japanese',
        'persian',
        'indian',
        'hebrew',
        'chinese',
        'dangi',
        'coptic',
        'ethiopic',
        'ethioaa',
        'islamic-civil',
        'islamic-tbla',
        'islamic-umalqura',
      ],
    },
    presentation: {
      kind: 'enum',
      required: false,
      values: [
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
    'dateConstraints',
    'onEntryErrorChange',
    'entryErrorBehavior',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [
    'presentation',
    'nativePicker',
    'calendar',
    'pickerStyle',
  ],
  typeOverrides: ['value', 'onChange', 'min', 'max', 'weekStartsOn', 'format'],
};
