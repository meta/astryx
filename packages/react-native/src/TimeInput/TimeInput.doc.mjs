// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TimeInput",
  displayName: "Time Input",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "timeinput",
    "timepicker",
    "time",
    "clock",
    "hour",
    "minute",
    "ampm",
    "timeselect",
    "timefield",
    "schedule",
  ],
  usage: {
    description: "TimeInput uses the native time picker on touch by default when the platform package is present (iOS UIDatePicker, Android’s Material time picker), and Astryx's typed field otherwise. It converts values to a standard format and supports stepping by `increment` minutes through a screen reader’s increment and decrement actions. Use it in forms, scheduling flows, or any interface where users need to select a specific time.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The default draws the Astryx field (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`); the OS time picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks. It comes from the platform package (iOS UIDatePicker, Android’s Material time picker); without it, and with hasSeconds, an increment the picker cannot step by (iOS: a divisor of 60 up to 30; Android: 1) or, on Android, a min/max (Material’s time picker takes no bounds), the typed field draws. Core’s touch time wheels are not built: every Astryx surface (`bottom-sheet`, `popover`, `adaptive-bottom-sheet`, `text-input`) is the typed field.\n- iOS native: the compact time pill (or wheels / a time list in the native sheet through `pickerStyle`); an empty field shows a placeholder pill that opens the wheels. Android: MaterialTimePicker takes no bounds, so a TimeInput with min/max keeps the typed field (as for an increment).\n- changeAction is web-only (a promise-returning action is not a portable callback); clearing reports `’’` (core: undefined).\n- No format hint replaces the placeholder while the field is focused and empty (core shows one).\n- An entry outside min/max reverts on blur instead of showing a message.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.\n- The hour cycle and day-period words come from Intl; where the engine resolves no hour cycle it is read from how the locale writes 13:00, and AM/PM are English where formatToParts is missing.\n\nNative additions: native OS picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the time input, the element that is focused and announced.",
      },
      {
        guidance: true,
        description: "Leave hourFormat unset so the field follows the InternationalizationProvider locale's hour cycle (12-hour in en-US, 24-hour in en-GB or de-DE). Set it only when the field itself needs a fixed format, and carry a person's own 12/24-hour preference on the provider locale (e.g. 'en-US-u-hc-h23') rather than on each field.",
      },
      {
        guidance: true,
        description: "Set min and max constraints when the context has a valid range, like business hours or event windows, so users cannot submit an out-of-bounds time.",
      },
      {
        guidance: true,
        description: "Provide a description or placeholder that hints at the expected format or purpose, like \"Business hours: 9 AM – 5 PM\".",
      },
      {
        guidance: true,
        description: "Use the status prop to surface validation errors inline: show a message like \"Time must be during business hours\" so users know exactly what to fix.",
      },
      {
        guidance: true,
        description: "Enable hasClear when the field is optional, so users can remove a previously selected time.",
      },
      {
        guidance: true,
        description: "Place TimeInput inside InputGroup when the time needs a single-line prefix or suffix addon, like a start/end label or timezone marker.",
      },
      {
        guidance: false,
        description: "Don't use TimeInput for combined date-and-time selection; pair it with a separate DateInput instead.",
      },
      {
        guidance: false,
        description: "Don't hide the label; even when space is tight, keep the label visible or provide a description so the purpose is clear.",
      },
      {
        guidance: false,
        description: "Wrap a disabled TimeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the input (required for accessibility).",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible to screen readers.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed between the label and input.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Shows an \"(optional)\" indicator next to the label. Mutually exclusive with isRequired.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Marks the field as required and announces it as required. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input and suppresses interactions. The input stays focusable and is announced as disabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and describes the input (activation stays blocked). Use this instead of wrapping a disabled TimeInput in Tooltip.",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled time value in ISO format (HH:MM or HH:MM:SS).",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the time changes. Receives undefined when the input is cleared.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Puts the input into a loading state, displaying a spinner.",
      default: "false",
    },
    {
      name: "min",
      type: "string",
      description: "Minimum selectable time in ISO format. Values outside the range are rejected.",
    },
    {
      name: "max",
      type: "string",
      description: "Maximum selectable time in ISO format. Values outside the range are rejected.",
    },
    {
      name: "hasSeconds",
      type: "boolean",
      description: "Includes seconds in the time display and parsing.",
      default: "false",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear button when a value is set and the input is not disabled.",
      default: "false",
    },
    {
      name: "hourFormat",
      type: "'12h' | '24h'",
      description: "Controls the display format. '12h' shows the locale's day period (e.g. '2:30 PM', '오후 2:30'); '24h' uses 24-hour notation (e.g. '14:30'). When unset, follows the InternationalizationProvider locale's hour cycle: en-US reads 12-hour, en-GB and de-DE read 24-hour. To honor a person's own preference, pass it on the locale tag (e.g. 'en-US-u-hc-h23') rather than per field.",
    },
    {
      name: "increment",
      type: "number",
      description: "Number of minutes to add or subtract when the user presses the up or down arrow key. Steps are whole minutes; a fractional value leaves the time unchanged.",
      default: "1",
    },
    {
      name: "presentation",
      type: "'text-input' | 'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description: "Which surface selects the time. Unset: the library default 'adaptive-bottom-sheet', unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{TimeInput: 'adaptive-native'}`) opts in to native. Every Astryx value ('adaptive-bottom-sheet', 'bottom-sheet', 'popover', 'text-input') draws the typed field: Astryx's touch time wheels are not built (a known gap). 'adaptive-native': the OS time picker on touch where the platform host is present, else the typed field — hasSeconds, an increment the picker cannot step by, or min/max on Android keep the typed field; 'native' always the OS picker (the typed field with a development warning where no host is present). Native mode forwards min/max and enforces them on commit.",
      default: "'adaptive-bottom-sheet'",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when no time is selected. When the input is focused and empty, a format hint overrides this text.",
      default: "'Select a time'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Controls the height of the input element.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator that colors the border and displays an icon. When a message is provided it is rendered below the input. A typed time the field rejects, and a native edit outside min or max, show the field's own error message instead; an error status with a message shows in its place, and the rejection is still announced. A warning or success never replaces a rejection.",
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
      description: "Tooltip text rendered as an info icon at the end of the label row.",
    },
    {
      name: "pickerStyle",
      type: "'compact' | 'inline' | 'wheels'",
      description: "iOS only (ignored on Android): how the native picker (presentation 'native', or 'adaptive-native' with the platform host) draws. 'compact' (default) is UIDatePicker's system pill in the field row; 'inline' (a calendar, or a time list) and 'wheels' show a pill that opens that picker in a native sheet with Cancel and Done. An empty value always shows a placeholder pill that opens the full picker in the sheet (UIDatePicker cannot be empty).",
    },
  ],
  examples: [
    {
      label: "Start time",
      code: `
import {TimeInput} from '@astryxdesign/react-native';

<TimeInput label="Start time" value="14:30" />
`,
    },
    {
      label: "Presentation",
      code: `
import {TimeInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TimeInput
    label="Default (Astryx)"
    value="08:00"
    onChange={setValue}
  />
  <TimeInput
    presentation="adaptive-native"
    label="OS picker"
    value="08:00"
    onChange={setValue}
  />
  <TimeInput
    presentation="adaptive-native"
    pickerStyle="wheels"
    label="Wheels"
    value="08:00"
    onChange={setValue}
  />
  <TimeInput
    presentation="text-input"
    label="Typed field"
    value="08:00"
    onChange={setValue}
  />
</VStack>
`,
    },
    {
      label: "12-hour and 24-hour",
      code: `
import {TimeInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TimeInput
    label="12h"
    hourFormat="12h"
    value="09:05"
    onChange={setValue}
  />
  <TimeInput
    label="24h"
    hourFormat="24h"
    value="09:05"
    onChange={setValue}
  />
</VStack>
`,
    },
    {
      label: "Office hours, 15-minute steps",
      code: `
import {TimeInput} from '@astryxdesign/react-native';

<TimeInput
  label="Meeting"
  value="10:00"
  min="09:00"
  max="17:00"
  increment={15}
  hasClear
  description="Office hours only"
  labelTooltip="Meetings start on the quarter hour"
  status={{"type":"success","message":"Room is free"}}
  statusVariant="tooltip"
/>
`,
    },
    {
      label: "Sizes",
      code: `
import {TimeInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TimeInput
    presentation="text-input"
    size="sm"
    label="Small"
    value="08:00"
    onChange={setValue}
  />
  <TimeInput
    presentation="text-input"
    size="md"
    label="Medium"
    value="08:00"
    onChange={setValue}
  />
  <TimeInput
    presentation="text-input"
    size="lg"
    label="Large"
    value="08:00"
    onChange={setValue}
  />
</VStack>
`,
    },
  ],
};
