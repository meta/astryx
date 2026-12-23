// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TimeInput (rn-library.md section 4; authored by A §1.2: upstream has no components/TimeInput.ts).
// Mirrors upstream TextInput.ts for the field family: base props on the control, InputHandle (DECISIONS A6).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TimeInput',
  baseTarget: 'control',
  handle: 'InputHandle',
  webOnly: {
    onEntryErrorChange:
      "typed-entry rejection report: the field's typed text has no rejection kinds here yet",
    entryErrorBehavior:
      'when a typed-entry rejection shows: the field has no rejection message of its own yet',
  },
  divergesFromUpstream: {
    presentation:
      "library default (drawn defaults): Astryx draws unless a theme (`native.presentation`, iOS Default) or the provider's `nativePresentation` opts in to native, so an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native'",
    nativePicker:
      "core's legacy alias: unset has no value of its own (presentation decides: the library default, a theme's or the provider's opt-in), so the contract drops core's documented 'touch' default",
    pickerStyle:
      'RN, iOS only: which UIDatePicker the native presentation opens from the Astryx field (the wheels or a time list, in a native sheet); core has no prop for it and `presentation` is not overloaded',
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
    presentation:
      "Which surface selects the time. Unset: the library default 'adaptive-bottom-sheet', unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{TimeInput: 'adaptive-native'}`) opts in to native. Every Astryx value ('adaptive-bottom-sheet', 'bottom-sheet', 'popover', 'text-input') draws the typed field: Astryx's touch time wheels are not built (a known gap). 'adaptive-native': the OS time picker on touch where the platform host is present, else the typed field \u2014 hasSeconds, an increment the picker cannot step by, or min/max on Android keep the typed field; 'native' always the OS picker (the typed field with a development warning where no host is present). Native mode forwards min/max and enforces them on commit.",
    nativePicker:
      "Deprecated: use presentation ('touch' = 'adaptive-native', 'always' = 'native', 'never' = 'text-input'). Unset: presentation's default (the library's 'adaptive-bottom-sheet', or native where a theme or the provider opts in). Presentation wins when both are set.",
  },
  typeOverrides: {
    /** `ISOTimeString` is a template-literal string type no portable record can declare. */
    value: 'string',
    /** `ISOTimeString | undefined`: clearing reports `''` here (undefined is not a portable callback argument). */
    onChange: '(value: string) => void',
    min: 'string',
    max: 'string',
  },
};
