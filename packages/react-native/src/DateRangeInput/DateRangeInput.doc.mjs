// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DateRangeInput",
  displayName: "Date Range Input",
  import: "@astryxdesign/react-native",
  group: "DateInput",
  category: "Form Controls",
  keywords: [
    "daterangepicker",
    "daterange",
    "range",
    "calendar",
    "filter",
    "analytics",
    "period",
    "schedule",
  ],
  usage: {
    description: "DateRangeInput lets users select a start and end date: on touch Android’s Material range picker, or an iOS sheet with Starts and Ends date pills, when the platform package is present; otherwise Astryx’s range calendar in a bottom sheet, or a popover with a mouse or trackpad.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- `presentation` is added here (core’s DateRangeInput has none), with DateInput’s values. The default draws the Astryx range calendar (`adaptive-bottom-sheet`); where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks, the platform package’s native range picker shows on touch: Android’s Material range picker; on iOS (no system range picker) a native sheet with Starts and Ends rows of compact date pickers. presets, span limits and a non-Gregorian calendar keep the Astryx range calendar.\n- The Astryx picker is a bottom sheet with the presets above the calendar (a popover on a fine pointer or with presentation=\"popover\"); core’s popover with a preset sidebar and hover preview is a pointer surface.\n- No range (core: null) is `{start: ’’, end: ’’}`, and clearing reports it; the DateRangePreset shape is not in the vendored core doc and is declared here as `{label, value}`.\n- dateConstraints and changeAction are web-only; weekStartsOn takes the numbers 0–6 only.\n- Range words use Intl.DateTimeFormat#formatRange where the engine has it, else the two dates joined by an en dash.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not open the picker.\n- The calendar’s range endpoint words (“start date”, “end date”) are English until the strings catalog has them.\n\nNative additions: native range picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the range trigger, the element that is focused and announced.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "The trigger stays focusable and is announced as disabled; opening is blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and describes the trigger (activation stays blocked).",
    },
    {
      name: "value",
      type: "DateRange",
      description: "Import the `DateRange` type from `@astryxdesign/react-native`; it is `{start: string, end: string}`, each a YYYY-MM-DD date.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: DateRange) => void",
      description: "Clearing calls it with {start: '', end: ''}.",
      required: true,
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "min",
      type: "string",
      description: "A YYYY-MM-DD date string, such as `\"2026-01-28\"`.",
    },
    {
      name: "max",
      type: "string",
      description: "A YYYY-MM-DD date string, as `min`.",
    },
    {
      name: "maxRangeSpan",
      type: "number",
      description: "maxRangeSpan.",
    },
    {
      name: "minRangeSpan",
      type: "number",
      description: "Pressing the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer.",
    },
    {
      name: "presets",
      type: "ReadonlyArray<DateRangePreset>",
      description: "A preset is disabled when either endpoint violates min or max, or when its span violates minRangeSpan or maxRangeSpan.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "true",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select date range'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
      default: "'attached'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "numberOfMonths.",
      default: "2",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "A number from 0 (Sunday) to 6 (Saturday).",
      default: "0",
    },
    {
      name: "calendar",
      type: "'gregory' | 'iso8601' | 'buddhist' | 'roc' | 'japanese' | 'persian' | 'indian' | 'hebrew' | 'chinese' | 'dangi' | 'coptic' | 'ethiopic' | 'ethioaa' | 'islamic-civil' | 'islamic-tbla' | 'islamic-umalqura'",
      description: "The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'.",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description: "Which surface picks the range, in DateInput's vocabulary (an RN extension: core's DateRangeInput has none). Unset: 'adaptive-bottom-sheet' (the Astryx range calendar: a bottom sheet on touch, a popover on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateRangeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': the native range picker on touch when the platform host is present — Android's Material date range picker; on iOS a native sheet with Start and End rows of system date pickers (iOS has no range picker) — else the Astryx bottom sheet; 'native' always the native picker (falls back to the bottom sheet with a development warning when no host is present); 'bottom-sheet' and 'popover' that Astryx surface on every pointer. presets, minRangeSpan, maxRangeSpan and a non-Gregorian calendar keep the Astryx calendar (the native pickers cannot express them).",
    },
  ],
  examples: [
    {
      label: "Presentation",
      code: `
import {DateRangeInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <DateRangeInput
    label="Default (Astryx)"
    value={{start: "2026-03-09", end: "2026-03-13"}}
    onChange={setValue}
  />
  <DateRangeInput
    presentation="adaptive-native"
    label="Native range picker"
    value={{start: "2026-03-09", end: "2026-03-13"}}
    onChange={setValue}
  />
  <DateRangeInput
    presentation="popover"
    label="Astryx popover"
    value={{start: "2026-03-09", end: "2026-03-13"}}
    onChange={setValue}
  />
</VStack>
`,
    },
  ],
};
