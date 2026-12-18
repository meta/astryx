// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxList",
  displayName: "Checkbox List",
  import: "@astryxdesign/react-native",
  group: "Checkbox",
  category: "Form Controls",
  keywords: [
    "checkboxlist",
    "checkbox",
    "checkboxgroup",
    "multichoice",
    "multiselect",
    "checklist",
  ],
  usage: {
    description: "CheckboxList shows a small group of checkboxes so users can turn several options on or off at once. Place it in settings pages, filter panels, or forms where every choice should be visible without scrolling. For a single standalone checkbox (like \"I agree to the terms\"), use CheckboxInput instead. If only one option can be picked, use RadioList. If the list is long enough to need searching or scrolling, use MultiSelector instead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- changeAction (optimistic async change with a pending spinner on the toggled item) is web-only: it returns a promise; set isLoading on the item while your own change is pending.\n- disabledMessage shows on a long press of an item and is each item’s accessibility hint; core shows it on hover and keyboard focus.\n- isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state to tell screen readers.\n- The group has no group role: React Native 0.88 has none for a checkbox group, so the label and description are read as text before the items.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep the list short: three to seven options is the sweet spot. Beyond that, switch to MultiSelector which adds search and scrolling.",
      },
      {
        guidance: true,
        description: "Turn on dividers (hasDividers) when items have helper text underneath; without them the labels and descriptions blur together.",
      },
      {
        guidance: true,
        description: "Write a group label that says what the choices represent: \"Export formats\" tells users more than \"Options\".",
      },
      {
        guidance: false,
        description: "Show a CheckboxList when the user can only pick one thing; that is what RadioList is for.",
      },
      {
        guidance: false,
        description: "Put buttons or links inside the trailing slot (endContent); the whole row is already tappable, so a nested button creates two competing press targets.",
      },
      {
        guidance: false,
        description: "Wrap a disabled CheckboxList in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the checkbox group (always rendered for accessibility).",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "CheckboxListItem elements.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "The currently selected values (collection mode).",
    },
    {
      name: "onChange",
      type: "(values: ReadonlyArray<string>) => void",
      description: "Callback fired when the selected values change.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether to visually hide the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed below the label.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Spacing density for list items.",
      default: "'balanced'",
    },
    {
      name: "hasDividers",
      type: "boolean",
      description: "Whether to show dividers between items.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether all checkbox items are disabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the group is disabled. Applies to the whole-group disabled state (isDisabled), not per item. With isDisabled, shows a tooltip and keeps the checkboxes focusable (toggling stays blocked). Use this instead of wrapping a disabled CheckboxList in Tooltip.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Whether all checkbox items are read-only. Displays the current state at full opacity but prevents interaction. Unlike isDisabled, read-only checkboxes are not visually dimmed.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator ({ type, message }).",
    },
  ],
  examples: [
    {
      label: "Notification channels",
      code: `
import {CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="Notify me by"
  value={["email"]}
  onChange={setValue}
>
  <CheckboxListItem
    value="email"
    label="Email"
    description="A summary every morning"
  />
  <CheckboxListItem value="push" label="Push notifications" />
  <CheckboxListItem
    value="sms"
    label="Text messages"
    description="Carrier rates may apply"
  />
</CheckboxList>
`,
    },
    {
      label: "Select all (standalone items)",
      code: `
import {CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="Status"
>
  <CheckboxListItem
    label="All statuses"
    isChecked="indeterminate"
    onCheck={handleCheck}
  />
  <CheckboxListItem label="Open" isChecked onCheck={handleCheck} />
  <CheckboxListItem
    label="In review"
    isChecked={false}
    onCheck={handleCheck}
  />
  <CheckboxListItem
    label="Closed"
    isChecked={false}
    onCheck={handleCheck}
  />
</CheckboxList>
`,
    },
  ],
};
