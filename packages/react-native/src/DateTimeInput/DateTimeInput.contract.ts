// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DateTimeInput/DateTimeInput.doc.mjs) with this library's additions (./DateTimeInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   dateConstraints (array item: callback returns a value; only void callbacks are portable today)
//   timeOptionInterval (cadence of the preset-time list on the fine-pointer time field; core’s touch surfaces ignore it)
//   onEntryErrorChange (typed-entry rejection report: the field's typed text has no rejection kinds here yet)
//   entryErrorBehavior (when a typed-entry rejection shows: the field has no rejection message of its own yet)
//   width (CSS length)
//   containerXstyle (web styling input)
//   controlXstyle (web styling input)
// diverges from upstream:
//   presentation (library default (drawn defaults): Astryx draws unless a theme (`native.presentation`, iOS Default) or the provider's `nativePresentation` opts in to native, so an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native')
//   nativePicker (core's legacy alias: unset has no value of its own (presentation decides: the library default, a theme's or the provider's opt-in), so the contract drops core's documented 'touch' default)
//   calendar (presentation only: a calendar other than gregory or iso8601 keeps the Astryx surface (the native picker is Gregorian), and the Astryx surfaces draw Gregorian months; core also reads and writes typed dates in the calendar)
//   pickerStyle (RN, iOS only: UIDatePicker style for the native presentation (one compact date-and-time control, or inline / wheels in a native sheet); core has no prop for it)
// library additions (core does not document them; offered on iOS and Android): pickerStyle
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
//   weekStartsOn (doc type replaced by `0 | 1 | 2 | 3 | 4 | 5 | 6`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DateTimeInput core contract: shared by iOS and Android. */
export interface DateTimeInputCoreProps extends AstryxSharedBaseProps {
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
  /** Disable the input and picker. The fields stay focusable and expose `aria-disabled`; typing and opening are blocked. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and describes the fields (activation stays blocked). Use this instead of wrapping a disabled DateTimeInput in Tooltip. */
  disabledMessage?: string;
  /** Selected datetime in ISO 8601 format (YYYY-MM-DDTHH:MM or YYYY-MM-DDTHH:MM:SS). */
  value?: string;
  /** Callback invoked when the selected datetime changes. */
  onChange: (value: string) => void;
  /** Whether the input is in a loading state. Disables interaction and shows a spinner. */
  isLoading?: boolean;
  /** Minimum selectable datetime. Constrains both date and time selection. */
  min?: string;
  /** Maximum selectable datetime. Constrains both date and time selection. */
  max?: string;
  /** Include seconds in the time portion. Keeps Astryx's time field even when nativePicker selects native surfaces, because iOS has no seconds wheel. */
  hasSeconds?: boolean;
  /** Hour display format. '12h' shows the locale's day period; '24h' uses 24-hour notation. When unset, follows the InternationalizationProvider locale's hour cycle (en-US 12-hour, en-GB 24-hour); a person's own preference rides on the locale tag (e.g. 'en-US-u-hc-h23'). */
  hourFormat?: '12h' | '24h';
  /** Minute step for arrow keys in Astryx's typed time field. A non-default value keeps the Astryx time field in nativePicker modes because iOS treats native step as validation, not picker cadence. Ignored by the Astryx touch sheet, which uses wheels. */
  timeIncrement?: 1 | 5 | 10 | 15 | 30;
  /** Shows a clear button when a datetime value is set. */
  hasClear?: boolean;
  /** Placeholder text shown in the date portion when no date is selected. A caller placeholder replaces the calendar format hint. */
  placeholder?: string;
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
  /** Placeholder text shown in the time portion when no time is selected. On touch, this appears in the closed time segment before a time is chosen. */
  timePlaceholder?: string;
  /** Accessible label for the time portion. Defaults to "{label} time" so it is tied to the field label and localizable. */
  timeLabel?: string;
  /** Size of the input control. */
  size?: 'sm' | 'md' | 'lg';
  /** Status indicator object for error, warning, or success states with a message. For a date the field rejects, typed or picked in the native control, and for unreadable or unfinished text that Enter or blur keeps, the field shows its own error message instead; with onEntryErrorChange, an error status with a message shows in place of that message. A warning or success never replaces a rejection. A typed time the time segment rejects shows once it is complete, or at Enter or blur, and stays in the field; its own error message shows unless the date segment shows its message or an error status with a message shows in its place. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Tooltip text displayed via an info icon at the end of the label. */
  labelTooltip?: string;
  /** Number of months displayed simultaneously in Astryx's pointer calendar popover. Ignored by native date controls and the mobile touch sheet, whose Date panel always shows one swipe-paged month at a time. */
  numberOfMonths?: 1 | 2;
  /** First day of week in Astryx calendars. A number (0 = Sunday to 6 = Saturday) or a three-letter day name. Ignored by native date controls. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Which surfaces draw the date and time pickers. Unset: the library default 'adaptive-bottom-sheet' (Astryx's coordinated bottom sheet on touch, popovers on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateTimeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': one OS date-and-time picker on touch where the platform host is present, else the bottom sheet; popovers on a fine pointer — hasSeconds or a timeIncrement the picker cannot step by keep the Astryx fields; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer. Constraints are enforced on commit. */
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

export const DATE_TIME_INPUT_CONTRACT: ContractData = {
  name: 'DateTimeInput',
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
    onChange: {kind: 'fn', required: true},
    isLoading: {kind: 'boolean', required: false, default: false},
    min: {kind: 'string', required: false},
    max: {kind: 'string', required: false},
    hasSeconds: {kind: 'boolean', required: false, default: false},
    hourFormat: {kind: 'enum', required: false, values: ['12h', '24h']},
    timeIncrement: {
      kind: 'numberEnum',
      required: false,
      values: [1, 5, 10, 15, 30],
      default: 1,
    },
    hasClear: {kind: 'boolean', required: false, default: false},
    placeholder: {kind: 'string', required: false, default: 'Select a date'},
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
    timePlaceholder: {
      kind: 'string',
      required: false,
      default: 'Select a time',
    },
    timeLabel: {kind: 'string', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    status: {kind: 'record', required: false},
    labelTooltip: {kind: 'string', required: false},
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
    'timeOptionInterval',
    'onEntryErrorChange',
    'entryErrorBehavior',
    'width',
    'containerXstyle',
    'controlXstyle',
  ],
  divergesFromUpstream: [
    'presentation',
    'nativePicker',
    'calendar',
    'pickerStyle',
  ],
  typeOverrides: ['value', 'onChange', 'min', 'max', 'weekStartsOn'],
};
