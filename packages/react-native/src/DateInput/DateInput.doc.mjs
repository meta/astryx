// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DateInput",
  displayName: "Date Input",
  import: "@astryxdesign/react-native",
  group: "DateInput",
  category: "Form Controls",
  keywords: [
    "dateinput",
    "datepicker",
    "datefield",
    "calendar",
    "dateselect",
    "dateentry",
    "datechooser",
  ],
  usage: {
    description: "DateInput lets the user type or pick a date: on touch the native date picker when the platform package is present (iOS’s date pill, Android’s Material date dialog), otherwise Astryx’s calendar in a bottom sheet, or a popover with a mouse or trackpad. Use it for scheduling, deadlines, booking dates, or any form field that needs a specific calendar date.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The default draws the Astryx field and calendar (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`). The OS picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks; it comes from the native controls, which every app links with the platform (iOS UIDatePicker’s compact pill, Android’s Material date picker), and without the native platform (Jest, the web, an app without the native code) `native` and `adaptive-native` open the Astryx bottom-sheet calendar, the popover on a fine pointer.\n- iOS native: the system pill shows the system’s date style, not `format`; an empty field shows a pill drawn like it that opens the full picker in the native sheet (UIDatePicker cannot be empty); `pickerStyle` (a library prop) picks compact, inline or wheels. Android native: Material 3 colours, not the Astryx accent.\n- `calendar` (core main) decides the presentation only: a non-Gregorian calendar never uses the native picker, but the Astryx calendar still draws Gregorian months. Inside an InputGroup the field is always the Astryx field.\n- dateConstraints and changeAction are web-only (a predicate and a promise-returning action are not portable callbacks); format keeps its named values (the formatter function arm is not offered).\n- Clearing reports `’’` (core: undefined); weekStartsOn takes the numbers 0–6 only.\n- Typed dates read the locale’s numeric order, month names in the locale or English, and ISO; other spellings revert on blur. An entry outside min/max reverts instead of showing a message.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.\n- The calendar button is named “Choose date,” followed by the field’s label, in English until the strings catalog has the words; the month actions use Intl.RelativeTimeFormat and are English where the engine lacks it.\n\nNative additions: native OS picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the date input, the element that is focused and announced.",
      },
      {
        guidance: true,
        description: "Provide clear labels and descriptions so users understand what date is expected.",
      },
      {
        guidance: true,
        description: "Use min and max to restrict selectable dates to a valid range (core’s dateConstraints is not offered here).",
      },
      {
        guidance: true,
        description: "Set min and max on a Buddhist or Minguo calendar field, so a Gregorian year typed by mistake shows an error instead of a date centuries away.",
      },
      {
        guidance: true,
        description: "Use hasClear when the date is optional so the user can reset it.",
      },
      {
        guidance: true,
        description: "Show a loading state with isLoading while a server-side save runs (core’s changeAction, which does this for you, is not offered here).",
      },
      {
        guidance: true,
        description: "In the Astryx field the calendar opens from the field’s calendar button, in a bottom sheet (the native picker is the system’s own control); the field itself is adjustable, so a screen reader’s increment and decrement move a day.",
      },
      {
        guidance: true,
        description: "Use DateInput inside InputGroup when adding a short static prefix or suffix, such as a due-date hint.",
      },
      {
        guidance: false,
        description: "Use a DateInput for free-form text that does not represent a calendar date.",
      },
      {
        guidance: false,
        description: "Hide the label without surrounding context that makes the field purpose obvious.",
      },
      {
        guidance: false,
        description: "Rely on the calendar alone; the text input lets users type dates directly, which is faster for known dates.",
      },
      {
        guidance: false,
        description: "Wrap a disabled DateInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.",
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
      description: "Disable the input and calendar. The field stays focusable and exposes `aria-disabled`; typing and opening are blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip (activation stays blocked). Use this instead of wrapping a disabled DateInput in Tooltip.",
    },
    {
      name: "value",
      type: "string",
      description: "Selected date in YYYY-MM-DD format.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback invoked when the selected date changes.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether the input is in a loading state. The field stays focusable and exposes `aria-busy` with a spinner; typing, picking, and clearing are blocked until loading ends.",
      default: "false",
    },
    {
      name: "min",
      type: "string",
      description: "Minimum selectable date (YYYY-MM-DD).",
    },
    {
      name: "max",
      type: "string",
      description: "Maximum selectable date (YYYY-MM-DD).",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown in the text input. A caller placeholder replaces the calendar format hint.",
      default: "'Select a date'",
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
      description: "Status indicator object for error, warning, or success states with a message. For a date the field rejects, typed or picked in the native control, and for unreadable or unfinished text that Enter or blur keeps, the field shows its own error message instead; with onEntryErrorChange, an error status with a message shows in place of that message. A warning or success never replaces a rejection.",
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
      description: "Tooltip text displayed via an info icon at the end of the label.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear (×) button when a date value is set. Pressing it clears the value and returns focus to the input.",
      default: "false",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "Number of months displayed simultaneously in the calendar popover.",
      default: "1",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "First day of week in Astryx calendar surfaces. A number (0 = Sunday to 6 = Saturday) or a three-letter day name; native pickers remain browser/OS-owned.",
      default: "0",
    },
    {
      name: "format",
      type: "'date' | 'date_long' | 'date_weekday' | 'system_date'",
      description: "How the committed date value is displayed. Named values are reused from Timestamp's format vocabulary: 'date' shows 'Mar 21, 2026', 'date_long' shows 'March 21, 2026', 'date_weekday' shows 'Wed, Mar 21, 2026', 'system_date' shows '2026-03-21'. 'date', 'date_long', and 'date_weekday' write the date in the field's calendar; 'system_date' stays the Gregorian ISO date. A function receives the ISO value and returns a custom string; the field cannot re-commit text it cannot read back. Applies only to the committed value, never to text being typed.",
      default: "'date_long'",
    },
    {
      name: "calendar",
      type: "'gregory' | 'iso8601' | 'buddhist' | 'roc' | 'japanese' | 'persian' | 'indian' | 'hebrew' | 'chinese' | 'dangi' | 'coptic' | 'ethiopic' | 'ethioaa' | 'islamic-civil' | 'islamic-tbla' | 'islamic-umalqura'",
      description: "The calendar system of the field (values stay Gregorian ISO dates). Here it decides the presentation only: a calendar other than gregory or iso8601 never uses the native picker (the system picker is Gregorian) — 'native' and 'adaptive-native' show the popover when a mouse or trackpad is used and the bottom sheet on touch, and an explicit 'native' warns in development. The Astryx surfaces still draw Gregorian months (gap). Default: 'gregory'.",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description: "Which surface draws the date picker. Unset: the library default 'adaptive-bottom-sheet' (Astryx's bottom-sheet calendar on touch, the popover on a fine pointer), unless a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider's `nativePresentation` (`'all'`, `{DateInput: 'adaptive-native'}`) opts in to native. 'adaptive-native': the OS picker on touch where the platform host is present (iOS UIDatePicker, Android's Material date picker), else the bottom sheet; the popover on a fine pointer; 'native' always the OS picker (the Astryx surface with a development warning where no host is present); 'popover' and 'bottom-sheet' force that Astryx surface on every pointer. A native picker never shows weekStartsOn, numberOfMonths or a non-Gregorian calendar; those keep the Astryx surface.",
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
      label: "Due date",
      code: `
import {DateInput} from '@astryxdesign/react-native';

<DateInput label="Due date" value="2026-03-21" />
`,
    },
    {
      label: "Presentation",
      code: `
import {DateInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <DateInput
    label="Default (Astryx)"
    value="2026-03-21"
    onChange={setValue}
  />
  <DateInput
    presentation="adaptive-native"
    label="OS picker"
    value="2026-03-21"
    onChange={setValue}
  />
  <DateInput
    presentation="adaptive-native"
    pickerStyle="inline"
    label="Inline calendar in a sheet"
    value="2026-03-21"
    onChange={setValue}
  />
  <DateInput
    presentation="adaptive-native"
    pickerStyle="wheels"
    label="Wheels in a sheet"
    value="2026-03-21"
    onChange={setValue}
  />
  <DateInput
    presentation="popover"
    label="Astryx popover"
    value="2026-03-21"
    onChange={setValue}
  />
</VStack>
`,
    },
    {
      label: "Display formats",
      code: `
import {DateInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <DateInput
    presentation="bottom-sheet"
    value="2026-03-21"
    onChange={setValue}
    label="date"
    format="date"
  />
  <DateInput
    presentation="bottom-sheet"
    value="2026-03-21"
    onChange={setValue}
    label="date_long"
    format="date_long"
  />
  <DateInput
    presentation="bottom-sheet"
    value="2026-03-21"
    onChange={setValue}
    label="date_weekday"
    format="date_weekday"
  />
  <DateInput
    presentation="bottom-sheet"
    value="2026-03-21"
    onChange={setValue}
    label="system_date"
    format="system_date"
  />
</VStack>
`,
    },
    {
      label: "Bounded booking window",
      code: `
import {DateInput} from '@astryxdesign/react-native';

<DateInput
  label="Check-in"
  value="2026-03-21"
  min="2026-03-10"
  max="2026-04-20"
  hasClear
  description="Between March 10 and April 20"
  labelTooltip="Check-in opens at 3 PM"
  status={{"type":"warning","message":"Weekend rates apply"}}
  statusVariant="detached"
/>
`,
    },
    {
      label: "Two months, Monday first",
      code: `
import {Calendar, DateInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <DateInput
    label="Start date"
    value="2026-03-30"
    numberOfMonths={2}
    weekStartsOn={1}
    presentation="bottom-sheet"
    onChange={setValue}
  />
  <Calendar
    value="2026-03-30"
    onChange={setValue}
    numberOfMonths={2}
    weekStartsOn={1}
  />
</VStack>
`,
    },
    {
      label: "In an InputGroup",
      code: `
import {DateInput, InputGroup, InputGroupText} from '@astryxdesign/react-native';

<InputGroup
  label="Deadline"
>
  <InputGroupText>Due</InputGroupText>
  <DateInput
    label="Date"
    value="2026-03-21"
    onChange={setValue}
  />
</InputGroup>
`,
    },
  ],
};
