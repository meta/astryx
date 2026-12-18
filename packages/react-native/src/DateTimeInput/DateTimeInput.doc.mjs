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
    description: "DateTimeInput combines date and time selection in one field: on touch one native date-and-time picker on iOS, or Material’s date then time dialogs on Android, when the platform package is present; otherwise Astryx’s calendar in a bottom sheet (a popover with a mouse or trackpad) and a typed time. With presentation=\"adaptive-native\" (a theme or provider asking for native presentation; the default is 'adaptive-bottom-sheet') and the platform package, touch shows one native date-and-time picker (iOS) or Material’s date then time dialogs (Android); without it, or with seconds or a timeIncrement the picker cannot step by, the date opens the Astryx bottom-sheet calendar (the popover with a mouse or trackpad) and the time is typed. Core’s touch time wheels are not built. The closed segments stay side by side when at least 400 dp is available and wrap into full-width rows below that, independent of the window width. Use it for scheduling, event creation, deadline setting, or any form field that needs a specific datetime.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The default draws the Astryx segments (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`); the OS picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks. It comes from the platform package: on iOS one UIDatePicker in date-and-time mode (the system draws its two pills), on Android Material’s date then time dialogs from the field. Without it, with hasSeconds, or a timeIncrement the picker cannot step by (Android: anything but 1), the typed segments draw: the date opens the Astryx bottom-sheet calendar (a popover on a fine pointer) and the time is typed (core’s touch sheet has time wheels).\n- timeOptionInterval (the fine-pointer preset-time list), dateConstraints and changeAction are web-only.\n- onChange fires only when both the date and the time are set; a lone part waits inside the field (and clearing either part reports `’’`). Core reports undefined on clear.\n- weekStartsOn takes the numbers 0–6 only. The closed date shows core’s `date` format (DateTimeInput has no format prop).\n- A status border and icon are drawn on both segments; the message sits below the row instead of sliding under it.\n- disabledMessage shows on a long press of a segment and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not focus a segment.\n- The time segment’s default name is the field’s label followed by “time”, and the calendar button’s is “Choose date,” followed by the label, in English until the strings catalog has the words.\n\nNative additions: native OS picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the date input, the element that is focused and announced.",
      },
      {
        guidance: true,
        description: "Provide clear labels and descriptions so users understand what datetime is expected.",
      },
      {
        guidance: true,
        description: "Use min and max to restrict selectable datetimes to valid ranges.",
      },
      {
        guidance: true,
        description: "Set min and max on a Buddhist or Minguo calendar field, so a Gregorian year typed by mistake shows an error instead of a date centuries away.",
      },
      {
        guidance: true,
        description: "Use hasClear when the datetime is optional so the user can reset it.",
      },
      {
        guidance: true,
        description: "Leave hourFormat unset so the field follows the InternationalizationProvider locale's hour cycle (12-hour in en-US, 24-hour in en-GB or de-DE). Set it only when the field itself needs a fixed format, and carry a person's own 12/24-hour preference on the provider locale (e.g. 'en-US-u-hc-h23') rather than on each field.",
      },
      {
        guidance: false,
        description: "Use DateTimeInput when only a date is needed; use DateInput instead.",
      },
      {
        guidance: false,
        description: "Use DateTimeInput when only a time is needed; use TimeInput instead.",
      },
      {
        guidance: false,
        description: "Hide the label without surrounding context that makes the field purpose obvious.",
      },
      {
        guidance: false,
        description: "Wrap a disabled DateTimeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.",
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
      description: "Show an \"(optional)\" indicator next to the label.",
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
      description: "Disable the input and picker. The fields stay focusable and expose `aria-disabled`; typing and opening are blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and describes the fields (activation stays blocked). Use this instead of wrapping a disabled DateTimeInput in Tooltip.",
    },
    {
      name: "value",
      type: "string",
      description: "Selected datetime in ISO 8601 format (YYYY-MM-DDTHH:MM or YYYY-MM-DDTHH:MM:SS).",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback invoked when the selected datetime changes.",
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
      description: "Minimum selectable datetime. Constrains both date and time selection.",
    },
    {
      name: "max",
      type: "string",
      description: "Maximum selectable datetime. Constrains both date and time selection.",
    },
    {
      name: "hasSeconds",
      type: "boolean",
      description: "Include seconds in the time portion. Keeps Astryx's time field even when nativePicker selects native surfaces, because iOS has no seconds wheel.",
      default: "false",
    },
    {
      name: "hourFormat",
      type: "'12h' | '24h'",
      description: "Hour display format. '12h' shows the locale's day period; '24h' uses 24-hour notation. When unset, follows the InternationalizationProvider locale's hour cycle (en-US 12-hour, en-GB 24-hour); a person's own preference rides on the locale tag (e.g. 'en-US-u-hc-h23').",
    },
    {
      name: "timeIncrement",
      type: "1 | 5 | 10 | 15 | 30",
      description: "Minute step for arrow keys in Astryx's typed time field. A non-default value keeps the Astryx time field in nativePicker modes because iOS treats native step as validation, not picker cadence. Ignored by the Astryx touch sheet, which uses wheels.",
      default: "1",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear button when a datetime value is set.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown in the date portion when no date is selected. A caller placeholder replaces the calendar format hint.",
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
      description: "Placeholder text shown in the time portion when no time is selected. On touch, this appears in the closed time segment before a time is chosen.",
      default: "'Select a time'",
    },
    {
      name: "timeLabel",
      type: "string",
      description: "Accessible label for the time portion. Defaults to \"{label} time\" so it is tied to the field label and localizable.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the input control.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator object for error, warning, or success states with a message. For a date the field rejects, typed or picked in the native control, and for unreadable or unfinished text that Enter or blur keeps, the field shows its own error message instead; with onEntryErrorChange, an error status with a message shows in place of that message. A warning or success never replaces a rejection. A typed time the time segment rejects shows once it is complete, or at Enter or blur, and stays in the field; its own error message shows unless the date segment shows its message or an error status with a message shows in its place.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text displayed via an info icon at the end of the label.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "Number of months displayed simultaneously in Astryx's pointer calendar popover. Ignored by native date controls and the mobile touch sheet, whose Date panel always shows one swipe-paged month at a time.",
      default: "1",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "First day of week in Astryx calendars. A number (0 = Sunday to 6 = Saturday) or a three-letter day name. Ignored by native date controls.",
      default: "0",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description: "Which surfaces draw the date and time pickers. Unset: the library default 'adaptive-bottom-sheet' (Astryx's coordinated bottom sheet on touch, popovers on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateTimeInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': one OS date-and-time picker on touch where the platform host is present, else the bottom sheet; popovers on a fine pointer — hasSeconds or a timeIncrement the picker cannot step by keep the Astryx fields; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer. Constraints are enforced on commit.",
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
