// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "Type a date or pick it from a calendar.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Drawn only: React Native DateInput never shows the OS picker. Core’s `native` and `adaptive-native` surfaces and its legacy `nativePicker` are not offered, and a theme’s `native.presentation` or the provider’s `nativePresentation` does not change it (naming DateInput there logs one development warning). The default is the bottom-sheet calendar on touch and the popover once a mouse or trackpad is used on the field.\n- `calendar` is not offered: the Astryx calendar draws Gregorian months.\n- dateConstraints and changeAction are web-only (a predicate and a promise-returning action are not portable callbacks); format keeps its named values (the formatter function arm is not offered).\n- Clearing reports `’’` (core: undefined); weekStartsOn takes the numbers 0–6 only.\n- On touch the Astryx field is one press target (the calendar glyph and the date, role button) that opens the calendar from a tap anywhere on it, with no virtual keyboard; a date is typed once a mouse or trackpad is used on the field (core’s field takes typed text where it opens the popover, on every pointer, and none where it opens the bottom sheet). Typed dates read the locale’s numeric order, month names in the locale or English, and ISO; other spellings revert on blur. An entry outside min/max reverts instead of showing a message.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not open or focus the field (React Native has no label-for relation); a tap anywhere on the box does.\n- The typed field’s calendar button is named “Choose date,” followed by the field’s label, in English until the strings catalog has the words; the month actions use Intl.RelativeTimeFormat and are English where the engine lacks it.\n- Not offered here: `onEntryErrorChange` (web only).\n\nNative additions: native OS picker.",
    bestPractices: [
      {
        guidance: true,
        description: "Base props go to the date input, the element that is focused and announced.",
      },
      {
        guidance: true,
        description: "Use min and max to restrict selectable dates to a valid range (core’s dateConstraints is not offered here).",
      },
      {
        guidance: true,
        description: "Show a loading state with isLoading while a server-side save runs (core’s changeAction, which does this for you, is not offered here).",
      },
      {
        guidance: true,
        description: "In the Astryx field the calendar opens from the field’s calendar button, in a bottom sheet (the native picker is the system’s own control); the field itself is adjustable, so a screen reader’s increment and decrement move a day.",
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
      description: "The field stays focusable and is announced as disabled; typing and opening are blocked.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip (activation stays blocked).",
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
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "The field stays focusable and is announced as busy, with a spinner; typing, picking, and clearing are blocked until loading ends.",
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
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select a date'",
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
      name: "hasClear",
      type: "boolean",
      description: "Pressing it clears the value and returns focus to the input.",
      default: "false",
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
      description: "A number from 0 (Sunday) to 6 (Saturday); the native pickers follow the platform's own first day.",
      default: "0",
    },
    {
      name: "format",
      type: "'date' | 'date_long' | 'date_weekday' | 'system_date'",
      description: "format.",
      default: "'date_long'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet'",
      description: "Which Astryx surface draws the date picker. 'adaptive-bottom-sheet' (default): the bottom-sheet calendar on touch, the popover once a mouse or trackpad is used on the field; 'popover' and 'bottom-sheet' force that surface on every pointer. React Native DateInput never shows the OS picker: a theme's `native.presentation` or the provider's `nativePresentation` does not change it.",
      default: "'adaptive-bottom-sheet'",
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
    presentation="bottom-sheet"
    label="Bottom sheet"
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
