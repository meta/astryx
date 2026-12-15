// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DateRangeInput/DateRangeInput.doc.mjs) with this library's additions (./DateRangeInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   dateConstraints (array item: callback returns a value; only void callbacks are portable today)
//   width (CSS length)
//   containerXstyle (web styling input)
//   controlXstyle (web styling input)
// diverges from upstream:
//   presentation (RN extension; core's DateRangeInput has no presentation: DateInput's vocabulary, so a range can use Android's MaterialDatePicker range picker and an iOS start/end sheet of two system pickers)
//   calendar (presentation only: a calendar other than gregory or iso8601 keeps the Astryx surface (the native pickers are Gregorian), and the Astryx surfaces draw Gregorian months; core also reads and writes typed dates in the calendar)
// library additions (core does not document them; offered on iOS and Android): presentation
// type overrides:
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
//   weekStartsOn (doc type replaced by `0 | 1 | 2 | 3 | 4 | 5 | 6`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface DateRange {
  start: string;
  end: string;
}

export interface DateRangePreset {
  label: string;
  value: DateRange;
}

/** DateRangeInput core contract: shared by iOS and Android. */
export interface DateRangeInputCoreProps extends AstryxSharedBaseProps {
  /** Label text. */
  label: string;
  /** Visually hide the label. */
  isLabelHidden?: boolean;
  /** Helper text displayed below the label. */
  description?: string;
  /** Show an "(optional)" indicator. */
  isOptional?: boolean;
  /** Mark the field as required. */
  isRequired?: boolean;
  /** Disable the trigger and picker. The trigger stays focusable and exposes `aria-disabled`; opening is blocked. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and describes the trigger (activation stays blocked). Use this instead of wrapping a disabled DateRangeInput in Tooltip. */
  disabledMessage?: string;
  /** Selected date range or null. Import the `DateRange` type from `@astryxdesign/core/DateRangeInput`; it is `{start: ISODateString, end: ISODateString}`. Do NOT redeclare your own DateRange type; use the exported one so TypeScript structurally matches. */
  value: DateRange;
  /** Callback when the range changes. Called with null on clear. */
  onChange: (value: DateRange) => void;
  /** Whether the input is in a loading state. Disables interaction and shows a spinner. */
  isLoading?: boolean;
  /** Minimum selectable date. `ISODateString` is a template literal type (`\`${number}${number}${number}${number}-${number}${number}-${number}${number}\``). Pass a string literal like `"2026-01-28"`, not a runtime string variable. Import it from `@astryxdesign/core/Calendar` or use `as ISODateString` if computing the value dynamically. */
  min?: string;
  /** Maximum selectable date. Same template literal type as `min`: use a YYYY-MM-DD string literal or cast with `as ISODateString`. */
  max?: string;
  /** Maximum days a selected range may span, counting both endpoints (`7` = a 7-day window, start + 6). Once a start is picked, days beyond this distance are disabled so the range cannot stretch past the cap. Rolling window relative to the start; for fixed calendar bounds use `min`/`max`. Constrains selection only; it never rewrites a `value` already wider than the cap (flag that with `status`). */
  maxRangeSpan?: number;
  /** Minimum days a selected range must span, counting both endpoints (`2` forbids a single-day range). Once a start is picked, days closer than this are disabled. Clicking the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer. Defaults to 1 (same-day start and end allowed). */
  minRangeSpan?: number;
  /** Preset ranges shown as quick-select options beside the calendar, or above it when the two do not fit side by side. A preset is disabled when either endpoint violates min, max, or dateConstraints, or when its span violates minRangeSpan or maxRangeSpan. */
  presets?: ReadonlyArray<DateRangePreset>;
  /** Shows a clear button when a range is selected. */
  hasClear?: boolean;
  /** Placeholder text when no range is selected. */
  placeholder?: string;
  /** Size of the trigger. */
  size?: 'sm' | 'md' | 'lg';
  /** Status indicator for error, warning, or success states. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Tooltip text via info icon at label end. */
  labelTooltip?: string;
  /** Number of months in the calendar. */
  numberOfMonths?: 1 | 2;
  /** First day of week in the calendar. A number (0 = Sunday to 6 = Saturday) or a three-letter day name. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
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
  /** Which surface picks the range, in DateInput's vocabulary (an RN extension: core's DateRangeInput has none). Unset: 'adaptive-bottom-sheet' (the Astryx range calendar: a bottom sheet on touch, a popover on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateRangeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': the native range picker on touch when the platform host is present — Android's Material date range picker; on iOS a native sheet with Start and End rows of system date pickers (iOS has no range picker) — else the Astryx bottom sheet; 'native' always the native picker (falls back to the bottom sheet with a development warning when no host is present); 'bottom-sheet' and 'popover' that Astryx surface on every pointer. presets, minRangeSpan, maxRangeSpan and a non-Gregorian calendar keep the Astryx calendar (the native pickers cannot express them). */
  presentation?:
    | 'popover'
    | 'bottom-sheet'
    | 'native'
    | 'adaptive-bottom-sheet'
    | 'adaptive-native';
}

export const DATE_RANGE_INPUT_CONTRACT: ContractData = {
  name: 'DateRangeInput',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    value: {kind: 'named', required: true},
    onChange: {kind: 'fn', required: true},
    isLoading: {kind: 'boolean', required: false, default: false},
    min: {kind: 'string', required: false},
    max: {kind: 'string', required: false},
    maxRangeSpan: {kind: 'number', required: false},
    minRangeSpan: {kind: 'number', required: false},
    presets: {kind: 'array', required: false},
    hasClear: {kind: 'boolean', required: false, default: true},
    placeholder: {
      kind: 'string',
      required: false,
      default: 'Select date range',
    },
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
    numberOfMonths: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2],
      default: 2,
    },
    weekStartsOn: {
      kind: 'numberEnum',
      required: false,
      values: [0, 1, 2, 3, 4, 5, 6],
      default: 0,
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
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'dateConstraints',
    'width',
    'containerXstyle',
    'controlXstyle',
  ],
  divergesFromUpstream: ['presentation', 'calendar'],
  typeOverrides: ['min', 'max', 'weekStartsOn'],
};
