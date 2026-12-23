// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DateTimeInput (rn-library.md section 4; authored by A §1.2: upstream has no components/DateTimeInput.ts).
// Mirrors upstream TextInput.ts for the field family: base props on the control (the date field), InputHandle (A6).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DateTimeInput',
  baseTarget: 'control',
  handle: 'InputHandle',
  webOnly: {
    onEntryErrorChange:
      "typed-entry rejection report: the field's typed text has no rejection kinds here yet",
    entryErrorBehavior:
      'when a typed-entry rejection shows: the field has no rejection message of its own yet',
    timeOptionInterval:
      'cadence of the preset-time list on the fine-pointer time field; core’s touch surfaces ignore it',
  },
  divergesFromUpstream: {
    presentation:
      "library default (drawn defaults): Astryx draws unless a theme (`native.presentation`, iOS Default) or the provider's `nativePresentation` opts in to native, so an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native'",
    nativePicker:
      "core's legacy alias: unset has no value of its own (presentation decides: the library default, a theme's or the provider's opt-in), so the contract drops core's documented 'touch' default",
    calendar:
      'presentation only: a calendar other than gregory or iso8601 keeps the Astryx surface (the native picker is Gregorian), and the Astryx surfaces draw Gregorian months; core also reads and writes typed dates in the calendar',
    pickerStyle:
      'RN, iOS only: which UIDatePicker the native presentation opens from the Astryx field (one date-and-time control, inline or wheels, in a native sheet); core has no prop for it',
  },
  libraryProps: {
    pickerStyle: {
      type: {kind: 'enum', values: ['compact', 'inline', 'wheels']},
      optional: true,
      doc: "iOS only (ignored on Android): which UIDatePicker the native presentation (presentation 'native', or 'adaptive-native' with the platform host) opens. The Astryx field opens it in a native sheet with Cancel and Done: 'compact' (default) the inline calendar for a date or a date and time and the wheels for a time; 'inline' the inline calendar, or a time list for a time; 'wheels' the wheels. The field never shows the system's compact pill.",
    },
  },
  // Drawn defaults: the Astryx picker unless a theme or the provider opts in to native (the menu-style mechanism).
  libraryDefaults: {presentation: 'adaptive-bottom-sheet', nativePicker: null},
  docOverrides: {
    calendar:
      "The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'.",
    presentation:
      "Which surfaces draw the date and time pickers. Unset: the library default 'adaptive-bottom-sheet' (Astryx's coordinated bottom sheet on touch, popovers on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateTimeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': one OS date-and-time picker on touch where the platform host is present, else the bottom sheet; popovers on a fine pointer \u2014 hasSeconds or a timeIncrement the picker cannot step by keep the Astryx fields; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer. Constraints are enforced on commit.",
    nativePicker:
      "Deprecated: use presentation ('touch' = 'adaptive-native', 'always' = 'native', 'never' = 'adaptive-bottom-sheet'). Unset: presentation's default (the library's 'adaptive-bottom-sheet', or native where a theme or the provider opts in). Presentation wins when both are set.",
  },
  typeOverrides: {
    /** `ISODateTimeString` is a template-literal string type no portable record can declare. */
    value: 'string',
    /** `ISODateTimeString | undefined`: clearing reports `''` here (undefined is not a portable callback argument). */
    onChange: '(value: string) => void',
    min: 'string',
    max: 'string',
    /** core's `0 … 6 | 'sun' … 'sat'` mixes kinds; the numeric arm (0 = Sunday) is kept. */
    weekStartsOn: '0 | 1 | 2 | 3 | 4 | 5 | 6',
  },
};
