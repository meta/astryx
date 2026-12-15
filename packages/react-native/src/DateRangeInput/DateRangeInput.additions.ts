// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DateRangeInput (rn-library.md section 4; authored by A §1.2: upstream has no components/DateRangeInput.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DateRangeInput',
  /** Core: base props go to the range trigger, the element that is focused and announced. No InputHandle: it is a button, not a text field (DECISIONS A6). */
  baseTarget: 'trigger',
  types: {
    /** core `DateRange` = `{start: ISODateString, end: ISODateString}`; no range (core `null`) is `{start: '', end: ''}`. */
    DateRange: {start: {type: {kind: 'string'}}, end: {type: {kind: 'string'}}},
    /** core `DateRangePreset`: its shape is not in the vendored doc; a label and the range it selects. */
    DateRangePreset: {
      label: {type: {kind: 'string'}},
      value: {type: {kind: 'named', name: 'DateRange'}},
    },
  },
  divergesFromUpstream: {
    presentation:
      "RN extension; core's DateRangeInput has no presentation: DateInput's vocabulary, so a range can use Android's MaterialDatePicker range picker and an iOS start/end sheet of two system pickers",
    calendar:
      'presentation only: a calendar other than gregory or iso8601 keeps the Astryx surface (the native pickers are Gregorian), and the Astryx surfaces draw Gregorian months; core also reads and writes typed dates in the calendar',
  },
  libraryProps: {
    presentation: {
      type: {
        kind: 'enum',
        values: [
          'popover',
          'bottom-sheet',
          'native',
          'adaptive-bottom-sheet',
          'adaptive-native',
        ],
      },
      optional: true,
      doc: "Which surface picks the range, in DateInput's vocabulary (an RN extension: core's DateRangeInput has none). Unset: 'adaptive-bottom-sheet' (the Astryx range calendar: a bottom sheet on touch, a popover on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateRangeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': the native range picker on touch when the platform host is present — Android's Material date range picker; on iOS a native sheet with Start and End rows of system date pickers (iOS has no range picker) — else the Astryx bottom sheet; 'native' always the native picker (falls back to the bottom sheet with a development warning when no host is present); 'bottom-sheet' and 'popover' that Astryx surface on every pointer. presets, minRangeSpan, maxRangeSpan and a non-Gregorian calendar keep the Astryx calendar (the native pickers cannot express them).",
    },
  },
  docOverrides: {
    calendar:
      "The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'.",
  },
  typeOverrides: {
    /** `ISODateString` is a template-literal string type no portable record can declare. */
    min: 'string',
    max: 'string',
    /** core's `0 … 6 | 'sun' … 'sat'` mixes kinds; the numeric arm (0 = Sunday) is kept. */
    weekStartsOn: '0 | 1 | 2 | 3 | 4 | 5 | 6',
  },
};
