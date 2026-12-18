// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DateTimeInput",
  displayName: "Date Time Input",
  import: "@astryxdesign/react-native",
  group: "DateInput",
  category: "Form Controls",
  keywords: [
    "datetimepicker",
    "datetime",
    "datepicker",
    "timepicker",
    "calendar",
    "schedule",
    "event",
    "deadline",
    "timestamp",
  ],
  usage: {
    description: "DateTimeInput combines date and time selection in one field: on touch one native date-and-time picker on iOS, or Material’s date then time dialogs on Android, when the platform package is present; otherwise Astryx’s calendar in a bottom sheet (a popover with a mouse or trackpad) and a typed time. With presentation=\"adaptive-native\" (a theme or provider asking for native presentation; the default is 'adaptive-bottom-sheet') and the platform package, touch shows one native date-and-time picker (iOS) or Material’s date then time dialogs (Android); without it, or with seconds or a timeIncrement the picker cannot step by, the date opens the Astryx bottom-sheet calendar (the popover with a mouse or trackpad) and the time is typed. Core’s touch time wheels are not built. The closed segments stay side by side when at least 400 dp is available and wrap into full-width rows below that, independent of the window width.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The default draws the Astryx segments (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`); the OS picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks. It comes from the platform package: on iOS one UIDatePicker in date-and-time mode (the system draws its two pills), on Android Material’s date then time dialogs from the field. Without it, with hasSeconds, or a timeIncrement the picker cannot step by (Android: anything but 1), the typed segments draw: the date opens the Astryx bottom-sheet calendar (a popover on a fine pointer) and the time is typed (core’s touch sheet has time wheels).\n- timeOptionInterval (the fine-pointer preset-time list), dateConstraints and changeAction are web-only.\n- onChange fires only when both the date and the time are set; a lone part waits inside the field (and clearing either part reports `’’`). Core reports undefined on clear.\n- weekStartsOn takes the numbers 0–6 only. The closed date shows core’s `date` format (DateTimeInput has no format prop).\n- A status border and icon are drawn on both segments; the message sits below the row instead of sliding under it.\n- disabledMessage shows on a long press of a segment and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not focus a segment.\n- The time segment’s default name is the field’s label followed by “time”, and the calendar button’s is “Choose date,” followed by the label, in English until the strings catalog has the words.\n- Not offered here: `onEntryErrorChange` (web only).\n\nNative additions: native OS picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the date input, the element that is focused and announced.",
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
      description: "The fields stay focusable and are announced as disabled; typing and opening are blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and describes the fields (activation stays blocked).",
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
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
      description: "min.",
    },
    {
      name: "max",
      type: "string",
      description: "max.",
    },
    {
      name: "hasSeconds",
      type: "boolean",
      description: "hasSeconds.",
      default: "false",
    },
    {
      name: "hourFormat",
      type: "'12h' | '24h'",
      description: "hourFormat.",
    },
    {
      name: "timeIncrement",
      type: "1 | 5 | 10 | 15 | 30",
      description: "timeIncrement.",
      default: "1",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select a date'",
    },
    {
      name: "calendar",
      type: "'gregory' | 'iso8601' | 'buddhist' | 'roc' | 'japanese' | 'persian' | 'indian' | 'hebrew' | 'chinese' | 'dangi' | 'coptic' | 'ethiopic' | 'ethioaa' | 'islamic-civil' | 'islamic-tbla' | 'islamic-umalqura'",
      description: "The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'.",
    },
    {
      name: "timePlaceholder",
      type: "string",
      description: "timePlaceholder.",
      default: "'Select a time'",
    },
    {
      name: "timeLabel",
      type: "string",
      description: "timeLabel.",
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
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "numberOfMonths.",
      default: "1",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "A number from 0 (Sunday) to 6 (Saturday).",
      default: "0",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description: "Unset: the library default 'adaptive-bottom-sheet' (Astryx's coordinated bottom sheet on touch, popovers on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateTimeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': one OS date-and-time picker on touch where the platform host is present, else the bottom sheet; popovers on a fine pointer — hasSeconds or a timeIncrement the picker cannot step by keep the Astryx fields; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer.",
      default: "'adaptive-bottom-sheet'",
    },
    {
      name: "pickerStyle",
      type: "'compact' | 'inline' | 'wheels'",
      description: "iOS only (ignored on Android): how the native picker (presentation 'native', or 'adaptive-native' with the platform host) draws. 'compact' (default) is UIDatePicker's system pill in the field row; 'inline' (a calendar, or a time list) and 'wheels' show a pill that opens that picker in a native sheet with Cancel and Done. An empty value always shows a placeholder pill that opens the full picker in the sheet (UIDatePicker cannot be empty).",
    },
  ],
  examples: [
    {
      label: "Presentation",
      code: `
import {DateTimeInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <DateTimeInput
    label="Default (Astryx)"
    value="2026-03-21T08:00"
    onChange={setValue}
  />
  <DateTimeInput
    presentation="adaptive-native"
    label="OS picker"
    value="2026-03-21T08:00"
    onChange={setValue}
  />
  <DateTimeInput
    presentation="adaptive-native"
    pickerStyle="inline"
    label="Inline calendar in a sheet"
    value="2026-03-21T08:00"
    onChange={setValue}
  />
</VStack>
`,
    },
  ],
};
