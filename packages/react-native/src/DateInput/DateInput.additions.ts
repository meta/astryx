// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DateInput (rn-library.md section 4; authored by A §1.2: upstream has no components/DateInput.ts).
// Mirrors upstream TextInput.ts for the field family: base props on the control, InputHandle (DECISIONS A6).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DateInput',
  baseTarget: 'control',
  handle: 'InputHandle',
  webOnly: {
    onEntryErrorChange:
      "typed-entry rejection report: the field's typed text has no rejection kinds here yet",
    entryErrorBehavior:
      'when a typed-entry rejection shows: the field has no rejection message of its own yet',
    nativePicker:
      "core's legacy native-picker switch: React Native DateInput draws only the Astryx picker",
    calendar:
      'a calendar system for typed dates and the native picker: React Native DateInput draws only the Astryx picker, whose months are Gregorian',
  },
  divergesFromUpstream: {
    presentation:
      "no native surface: React Native DateInput draws only the Astryx picker, so 'native' and 'adaptive-native' are not offered, and an omitted presentation is 'adaptive-bottom-sheet', not core's 'adaptive-native'; a theme's or the provider's native presentation does not reach it",
  },
  // Drawn only: the Astryx picker whatever a theme or the provider prefers.
  libraryDefaults: {presentation: 'adaptive-bottom-sheet'},
  docOverrides: {
    presentation:
      "Which Astryx surface draws the date picker. 'adaptive-bottom-sheet' (default): the bottom-sheet calendar on touch, the popover once a mouse or trackpad is used on the field; 'popover' and 'bottom-sheet' force that surface on every pointer. React Native DateInput never shows the OS picker: a theme's `native.presentation` or the provider's `nativePresentation` does not change it.",
  },
  typeOverrides: {
    /** `ISODateString` is a template-literal string type no portable record can declare. */
    value: 'string',
    /** `ISODateString | undefined`: clearing reports `''` here (undefined is not a portable callback argument). */
    onChange: '(value: string) => void',
    min: 'string',
    max: 'string',
    /** core's `0 … 6 | 'sun' … 'sat'` mixes kinds; the numeric arm (0 = Sunday) is kept. */
    weekStartsOn: '0 | 1 | 2 | 3 | 4 | 5 | 6',
    /** core's named formats plus a formatter function mix kinds (and the function returns a value); the named arm is kept. */
    format: "'date' | 'date_long' | 'date_weekday' | 'system_date'",
    /** core's union less the native surfaces (`divergesFromUpstream`). */
    presentation: "'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet'",
  },
};
