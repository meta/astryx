// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DateRangeInput",
  displayName: "Date Range Input",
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
    description: "DateRangeInput lets users select a start and end date: on touch Android’s Material range picker, or an iOS sheet with Starts and Ends date pills, when the platform package is present; otherwise Astryx’s range calendar in a bottom sheet, or a popover with a mouse or trackpad. Use it for filtering data by time period, report generation, analytics dashboards, and booking flows.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- `presentation` is added here (core’s DateRangeInput has none), with DateInput’s values. The default draws the Astryx range calendar (`adaptive-bottom-sheet`); where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks, the platform package’s native range picker shows on touch: Android’s Material range picker; on iOS (no system range picker) a native sheet with Starts and Ends rows of compact date pickers. presets, span limits and a non-Gregorian calendar keep the Astryx range calendar.\n- The Astryx picker is a bottom sheet with the presets above the calendar (a popover on a fine pointer or with presentation=\"popover\"); core’s popover with a preset sidebar and hover preview is a pointer surface.\n- No range (core: null) is `{start: ’’, end: ’’}`, and clearing reports it; the DateRangePreset shape is not in the vendored core doc and is declared here as `{label, value}`.\n- dateConstraints and changeAction are web-only; weekStartsOn takes the numbers 0–6 only.\n- Range words use Intl.DateTimeFormat#formatRange where the engine has it, else the two dates joined by an en dash.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not open the picker.\n- The calendar’s range endpoint words (“start date”, “end date”) are English until the strings catalog has them.\n\nNative additions: native range picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the range trigger, the element that is focused and announced.",
      },
      {
        guidance: true,
        description: "Use presets for common ranges like \"Last 7 days\" to speed up selection.",
      },
      {
        guidance: true,
        description: "Use min/max to constrain selectable dates to valid ranges.",
      },
      {
        guidance: true,
        description: "Keep hasClear enabled (default) so users can reset the filter.",
      },
      {
        guidance: true,
        description: "Provide clear labels and descriptions so users understand what the range controls.",
      },
      {
        guidance: false,
        description: "Use DateRangeInput when only a single date is needed; use DateInput instead.",
      },
      {
        guidance: false,
        description: "Hide the label without surrounding context that makes the purpose obvious.",
      },
      {
        guidance: false,
        description: "Wrap a disabled DateRangeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text displayed below the label.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Show an \"(optional)\" indicator.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Mark the field as required.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disable the trigger and picker. The trigger stays focusable and exposes `aria-disabled`; opening is blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and describes the trigger (activation stays blocked). Use this instead of wrapping a disabled DateRangeInput in Tooltip.",
    },
    {
      name: "value",
      type: "DateRange",
      description: "Selected date range or null. Import the `DateRange` type from `@astryxdesign/core/DateRangeInput`; it is `{start: ISODateString, end: ISODateString}`. Do NOT redeclare your own DateRange type; use the exported one so TypeScript structurally matches.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: DateRange) => void",
      description: "Callback when the range changes. Called with null on clear.",
      required: true,
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether the input is in a loading state. Disables interaction and shows a spinner.",
      default: "false",
    },
    {
      name: "min",
      type: "string",
      description: "Minimum selectable date. `ISODateString` is a template literal type (`\\`${number}${number}${number}${number}-${number}${number}-${number}${number}\\``). Pass a string literal like `\"2026-01-28\"`, not a runtime string variable. Import it from `@astryxdesign/core/Calendar` or use `as ISODateString` if computing the value dynamically.",
    },
    {
      name: "max",
      type: "string",
      description: "Maximum selectable date. Same template literal type as `min`: use a YYYY-MM-DD string literal or cast with `as ISODateString`.",
    },
    {
      name: "maxRangeSpan",
      type: "number",
      description: "Maximum days a selected range may span, counting both endpoints (`7` = a 7-day window, start + 6). Once a start is picked, days beyond this distance are disabled so the range cannot stretch past the cap. Rolling window relative to the start; for fixed calendar bounds use `min`/`max`. Constrains selection only; it never rewrites a `value` already wider than the cap (flag that with `status`).",
    },
    {
      name: "minRangeSpan",
      type: "number",
      description: "Minimum days a selected range must span, counting both endpoints (`2` forbids a single-day range). Once a start is picked, days closer than this are disabled. Pressing the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer. Defaults to 1 (same-day start and end allowed).",
    },
    {
      name: "presets",
      type: "ReadonlyArray<DateRangePreset>",
      description: "Preset ranges shown as quick-select options beside the calendar, or above it when the two do not fit side by side. A preset is disabled when either endpoint violates min, max, or dateConstraints, or when its span violates minRangeSpan or maxRangeSpan.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear button when a range is selected.",
      default: "true",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text when no range is selected.",
      default: "'Select date range'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the trigger.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator for error, warning, or success states.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon.",
      default: "'attached'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text via info icon at label end.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "Number of months in the calendar.",
      default: "2",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "First day of week in the calendar. A number (0 = Sunday to 6 = Saturday) or a three-letter day name.",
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
